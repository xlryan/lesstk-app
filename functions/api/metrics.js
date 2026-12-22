import { automated } from '../../src/traffic.js';
import apps from '../../public/store-channels.js';
import projects, { recommendations } from '../../public/discover-channels.js';

function available(product, channel) {
  return product?.status === 'released' &&
    (channel === 'store' && product.appStoreUrl || channel === 'cn' && product.appStoreUrlCN);
}

function discoveryTarget(slug, channel) {
  if (['website','repository','app'].includes(channel)) return true;
  if (!Object.hasOwn(recommendations, slug)) return false;
  const app = recommendations[slug];
  return ['store','cn'].some(region => channel === `store:${app}:${region}` && available(apps.get(app), region));
}

const increment = `INSERT INTO daily_metrics(day,app,channel,engaged,deep,clicks)
  VALUES(date('now','+8 hours'),?,?,?,?,?)
  ON CONFLICT(day,app,channel) DO UPDATE SET
  engaged = engaged + excluded.engaged, deep = deep + excluded.deep, clicks = clicks + excluded.clicks`;

const bySource = `INSERT INTO source_metrics(day,source,app,target,engaged,deep,downloads,converted,outbound)
  VALUES(date('now','+8 hours'),?,?,?,?,?,?,?,?)
  ON CONFLICT(day,source,app,target) DO UPDATE SET
  engaged = engaged + excluded.engaged, deep = deep + excluded.deep,
  downloads = downloads + excluded.downloads, converted = converted + excluded.converted,
  outbound = outbound + excluded.outbound`;

export async function onRequest({ request, env }) {
  const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  const url = new URL(request.url);
  const h = request.headers;
  if (request.method !== 'POST') return reply(405);
  if (!['https://lesstk.app', 'https://www.lesstk.app'].includes(url.origin) ||
      h.get('origin') !== url.origin || (h.has('sec-fetch-site') && h.get('sec-fetch-site') !== 'same-origin')) return reply(403);
  const bot = request.cf?.botManagement;
  if (automated(h.get('user-agent')) || bot?.verifiedBot || (bot?.score >= 1 && bot.score < 30) ||
      /prefetch|prerender/i.test([h.get('purpose'), h.get('sec-purpose')].join(' '))) return reply(204);
  if (h.get('content-type') !== 'application/json' || !(Number(h.get('content-length')) > 0 &&
      Number(h.get('content-length')) <= 256)) return reply(400);
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(k => !['event','app','channel','source','first'].includes(k))) return reply(400);
  const { event, app, channel = '', source, first = false } = data;
  if (typeof first !== 'boolean' || (first && event !== 'click') ||
      (source !== undefined && !['direct','x','bluesky','reddit','github','search','other',
        'chatgpt','perplexity','claude','gemini','copilot','deepseek','doubao'].includes(source))) return reply(400);
  const product = apps.get(app);
  if (event === 'click') {
    if (!available(product, channel)) return reply(400);
  } else {
    const project = typeof app === 'string' && app.startsWith('discover:') && projects.has(app.slice(9));
    if (!product && !project && !['home','geo','support','privacy','discover','discover:submit'].includes(app)) return reply(400);
    if (event === 'outbound') {
      const discovery = project && discoveryTarget(app.slice(9), channel);
      if (!source || (!discovery && !['x','bluesky'].includes(channel))) return reply(400);
    } else if (!['engaged','deep'].includes(event) || channel !== '') return reply(400);
  }

  const counts = [Number(event === 'engaged'), Number(event === 'deep'), Number(event === 'click')];
  const statements = [];
  if (event !== 'outbound') {
    statements.push(env.METRICS.prepare(increment).bind(app, channel, ...counts));
  }
  // Older cached scripts still update the original totals without inventing an attribution.
  if (source) {
    statements.push(env.METRICS.prepare(bySource).bind(source, app, channel, ...counts,
      Number(first), Number(event === 'outbound')));
  }
  await env.METRICS.batch(statements);
  return reply(202);
}

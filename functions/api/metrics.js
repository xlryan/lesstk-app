import { automated } from '../../src/traffic.js';
import catalog from '../../public/apps.json' with { type: 'json' };

const apps = new Map(catalog.apps.map(app => [app.slug, app]));
const increment = `INSERT INTO daily_metrics(day,app,channel,engaged,deep,clicks)
  VALUES(date('now','+8 hours'),?,?,?,?,?)
  ON CONFLICT(day,app,channel) DO UPDATE SET
  engaged = engaged + excluded.engaged, deep = deep + excluded.deep, clicks = clicks + excluded.clicks`;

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
      Object.keys(data).some(k => !['event','app','channel'].includes(k))) return reply(400);
  const { event, app, channel = '' } = data;
  const product = apps.get(app);
  if (event === 'click') {
    if (product?.status !== 'released' || !(channel === 'store' && product.appStoreUrl ||
        channel === 'cn' && product.appStoreUrlCN)) return reply(400);
  } else if (!['engaged','deep'].includes(event) || channel !== '' ||
      (!product && !['home','support','privacy'].includes(app))) return reply(400);
  await env.METRICS.prepare(increment).bind(app, channel, Number(event === 'engaged'),
    Number(event === 'deep'), Number(event === 'click')).run();
  return reply(202);
}

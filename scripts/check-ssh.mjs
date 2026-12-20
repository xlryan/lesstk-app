import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const file = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const { brand: { domain } } = JSON.parse(read('content/site.json'));
const guides = JSON.parse(read('content/ssh-guides.json'));
const tools = ['cron', 'chmod', 'docker', 'sql', 'explain', 'json'];
const product = '/apps/ai-server/';
const sitemap = [...read('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const titles = new Set();
const pages = new Map();
assert.deepEqual(guides.map(g => g.slug).sort(), [
  'docker-logs-mac', 'homelab-monitoring', 'linux-server-monitor', 'postgres-lock-wait',
  'redis-client-mac', 'ssh-client-mac', 'ssh-without-subscription', 'termius-alternative'
]);

// These selectors cover the quoted attributes and escaped text emitted by the static templates.
const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const decode = s => s.replace(/&(amp|quot|apos|lt|gt|nbsp|#\d+|#x[\da-f]+);/gi, (_, key) =>
  key.startsWith('#') ? String.fromCodePoint(Number(key.slice(1).replace(/^x/i, '0x'))) : entities[key]);
const normalized = s => s.replace(/\s+/g, ' ').trim();
const plain = s => normalized(decode(s.replace(/<[^>]+>/g, ' ')));
const attr = (tag, key) => decode(tag.match(new RegExp('\\s' + key + '\\s*=\\s*(["\'])(.*?)\\1', 'i'))?.[2] ?? '');
const tags = (html, name) => html.match(new RegExp('<' + name + '\\b[^>]*>', 'gi')) ?? [];
const pathFor = route => 'public' + decodeURIComponent(route) + (route.endsWith('/') ? 'index.html' : '');

function page(route) {
  if (!pages.has(route)) pages.set(route, read(pathFor(route)));
  return pages.get(route);
}

function localLinks(route, html) {
  const links = new Set();
  for (const tag of [...tags(html, 'a'), ...tags(html, 'link')]) {
    const href = attr(tag, 'href');
    assert.ok(href, route + ' missing href on ' + tag);
    const target = new URL(href, domain + route);
    assert.ok(['https:', 'mailto:', 'http:', 'tel:'].includes(target.protocol), route + ' unsupported href ' + href);
    if (target.origin !== domain) continue;
    const path = pathFor(target.pathname);
    assert.ok(statSync(file(path), { throwIfNoEntry: false })?.isFile(), route + ' broken href ' + href);
    if (target.hash) {
      const id = decodeURIComponent(target.hash.slice(1));
      assert.ok(page(target.pathname).includes('id="' + id + '"'), route + ' missing fragment ' + href);
    }
    if (/^<a\s/i.test(tag)) links.add(target.pathname);
  }
  return links;
}

function inspect(route) {
  const html = page(route);
  const url = domain + route;
  assert.equal(sitemap.filter(item => item === url).length, 1, route + ' sitemap');
  const canonical = tags(html, 'link').filter(tag => attr(tag, 'rel') === 'canonical');
  assert.deepEqual(canonical.map(tag => attr(tag, 'href')), [url], route + ' canonical');
  const title = plain(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  assert.ok(title && !titles.has(title), route + ' missing or repeated title ' + title);
  titles.add(title);
  const content = html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const body = content.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? '';
  assert.equal(tags(body, 'h1').length, 1, route + ' needs one h1');
  const heading = plain(body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
  assert.ok(heading, route + ' empty h1');
  const links = localLinks(route, content);
  if (route !== product) assert.ok(links.has(product), route + ' missing link to ' + product);
  // The shared masthead may still offer early access for other apps.
  const main = body.replace(/<(nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  assert.doesNotMatch(main, /href=["'](?:\/)?#beta["']|Request TestFlight|Submitted for App Store review/i, route + ' stale CTA');
  const schemas = [...html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)]
    .filter(([, tag]) => attr(tag, 'type') === 'application/ld+json')
    .flatMap(([, , json]) => [JSON.parse(json)].flat())
    .flatMap(data => data['@graph'] ?? [data]);
  function schema(type) {
    const matches = schemas.filter(data => [data['@type']].flat().includes(type));
    assert.equal(matches.length, 1, route + ' JSON-LD ' + type);
    const data = matches[0];
    if (data.url) assert.equal(data.url, url, route + ' JSON-LD url');
    return data;
  }
  return { heading, body, visible: plain(body), links, schema };
}

const app = JSON.parse(read('public/apps.json')).apps.find(a => a.slug === 'ai-server');
assert.equal(app?.name, 'Lesstk SSH', 'public catalog brand');
assert.equal(app.status, 'released', 'public catalog status');
assert.match(app.appStoreUrl, /^https:\/\/apps\.apple\.com\/(?:[^?#]*\/)?id6841816432\/?(?:[?#]|$)/);
const detail = inspect(product);
assert.ok(detail.links.has('/ssh/'), 'product page missing SSH hub');
assert.ok(detail.visible.includes(app.name), 'product page brand');
assert.ok(tags(detail.body, 'a').some(tag => attr(tag, 'href') === app.appStoreUrl), 'product App Store link');
const video = tags(detail.body, 'video')[0] ?? '';
for (const key of ['src', 'poster']) {
  const path = attr(video, key);
  assert.ok(path.startsWith('/assets/ai-server/'), 'SSH demo missing ' + key);
  const bytes = readFileSync(file(pathFor(path)));
  assert.ok(bytes.length, 'empty demo ' + key);
  if (key === 'src') assert.equal(bytes.toString('ascii', 4, 8), 'ftyp', 'expected MP4 demo');
}

const hub = inspect('/ssh/');
for (const guide of guides) {
  const route = '/' + guide.slug + '/';
  assert.ok(hub.links.has(route), 'hub missing ' + route);
  const { heading, links, visible, schema } = inspect(route);
  assert.equal(heading, guide.title, route + ' headline');
  const article = schema('Article');
  assert.equal(article.headline, heading, route + ' Article headline');
  assert.equal(article.description, guide.description, route + ' Article description');
  assert.equal(article.mainEntityOfPage, domain + route, route + ' Article page');
  assert.deepEqual(article.citation, guide.sources.map(s => s.url), route + ' Article citations');
  const hrefs = tags(page(route), 'a').map(tag => attr(tag, 'href'));
  for (const source of guide.sources) assert.ok(hrefs.includes(source.url), route + ' missing source ' + source.url);
  assert.ok(tools.includes(guide.tool) && links.has('/tools/' + guide.tool + '/'), route + ' related tool');
  const faq = schema('FAQPage').mainEntity;
  assert.ok(guide.faq.length && faq?.length === guide.faq.length, route + ' FAQ count');
  for (const { question, answer } of guide.faq) {
    const entry = faq.find(q => q.name === question);
    assert.equal(entry?.['@type'], 'Question', route + ' ' + question);
    assert.equal(entry.acceptedAnswer?.['@type'], 'Answer', route + ' ' + question);
    assert.equal(entry.acceptedAnswer.text, answer, route + ' JSON-LD answer');
    for (const text of [question, answer]) {
      assert.ok(visible.includes(normalized(text.replaceAll('`', ''))), route + ' FAQ missing ' + text);
    }
  }
}

// Exercise the same emitted modules and example strings that visitors receive.
const handlers = { ...await import('../public/ssh-ops.mjs'), ...await import('../public/ssh-data.mjs') };
for (const tool of tools) {
  const route = '/tools/' + tool + '/';
  assert.ok(hub.links.has(route), 'hub missing ' + route);
  const { body, visible, heading, schema } = inspect(route);
  const data = schema('WebApplication');
  assert.equal(data.name, heading, route + ' WebApplication name');
  assert.ok(data.description && visible.includes(data.description), route + ' WebApplication description');
  assert.equal(data.url, domain + route, route + ' WebApplication url');
  const moduleScript = tags(page(route), 'script').find(tag => attr(tag, 'type') === 'module' && attr(tag, 'src') === '/ssh-tools.mjs');
  assert.ok(moduleScript, route + ' missing browser tool module');
  assert.ok(read('public/ssh-tools.mjs').trim(), route + ' empty browser tool module');
  const form = body.match(/<form\b[^>]*>[\s\S]*?<\/form>/i)?.[0] ?? '';
  assert.equal(attr(tags(form, 'form')[0] ?? '', 'data-tool'), tool, route + ' form binding');
  const inputs = [...form.matchAll(/(<textarea\b[^>]*>)([\s\S]*?)<\/textarea>/gi)];
  const input = inputs.find(([, tag]) => attr(tag, 'id') === 'input');
  assert.ok(input && !/\s(?:name|readonly|disabled)\b/.test(input[1]), route + ' needs editable input without a submit name');
  assert.ok(inputs.some(([, tag]) => attr(tag, 'id') === 'output' && /\sreadonly\b/.test(tag)), route + ' missing read-only output');
  const buttons = tags(form, 'button');
  assert.ok(buttons.some(tag => attr(tag, 'id') === 'sample' && attr(tag, 'type') === 'button'), route + ' missing example control');
  assert.ok(buttons.some(tag => attr(tag, 'type') === 'submit' && /\sdisabled\b/.test(tag)), route + ' submit must wait for JS');
  const example = decode(input[2]);
  assert.ok(example.trim(), route + ' missing example input');
  assert.ok(handlers[tool](example).trim(), route + ' empty example result');
  if (tool === 'json') {
    JSON.parse(handlers.json(example, 'json'));
    assert.ok(handlers.json(example, 'yaml').trim(), route + ' empty YAML result');
  }
}

console.log('Verified Lesstk SSH release, demo, hub, 8 guides, 6 tools, internal links and structured data.');

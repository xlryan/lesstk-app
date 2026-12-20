import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/metrics.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('scripts/metrics.sql','utf8'));
const env = { METRICS: { batch: statements => statements.map(s => s.run()), prepare(sql) {
  return { bind: (...args) => ({ run: () => db.prepare(sql).run(...args) }) };
} } };
const origin = 'https://lesstk.app';
const ua = 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile Safari/604.1';
const event = { event: 'engaged', app: 'home' };
async function post(data, headers = {}, botManagement) {
  const body = JSON.stringify(data);
  const request = new Request(origin + '/api/metrics', { method: 'POST', body,
    headers: { origin, 'user-agent': ua, 'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(body)), ...headers } });
  request.cf = { botManagement };
  return (await onRequest({request, env})).status;
}
for (const agent of ['', 'Googlebot/2.1', 'bingbot', 'GPTBot', 'Bytespider','HeadlessChrome/120','curl/8','facebookexternalhit']) {
  assert.equal(await post(event, {'user-agent': agent}), 204, agent);
}
assert.equal(await post(event, {}, {verifiedBot:true}), 204);
assert.equal(await post(event, {}, {score:12}), 204);
assert.equal(await post(event, {'sec-purpose':'prefetch'}), 204);
assert.equal(await post(event, {origin:'https://example.org'}), 403);
for (const invalid of [{...event, email:'bad'}, {...event, app:'bogus'}, {event:'click',app:'mood',channel:'cn'}, {event:'click',app:'pick',channel:'store'}]) {
  assert.equal(await post(invalid), 400);
}
assert.equal(db.prepare('SELECT count(*) AS n FROM daily_metrics').get().n, 0);

let now = 10000000;
const storage = new Map();
const sent = [];
function load(pathname='/', webdriver=false, userAgent=ua, search='', referrer='') {
  const handlers = {};
  const listen = (key, fn) => { handlers[key] = fn; };
  const window = { addEventListener: listen };
  window.top = window;
  const document = { querySelector: selector => selector === 'meta[name="ssh-resource"]' &&
      pathname.startsWith('/tools/'), referrer, visibilityState:'visible', addEventListener:listen, documentElement:{scrollHeight:2000} };
  let timer;
  const context = { window, document, URL, URLSearchParams, location:{hostname:'lesstk.app',pathname,search},
    navigator:{webdriver,userAgent}, Date:{now:()=>now}, performance:{now:()=>now},
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    setTimeout(fn,ms){timer={fn,ms}}, clearTimeout(){timer=null},
    innerHeight:800, scrollY:600,
    fetch:async (url,opts)=>{assert.equal(url,'/api/metrics');sent.push(JSON.parse(opts.body))},
  };
  runInNewContext(readFileSync('public/metrics.js','utf8').replace('export function','function'),context);
  return {document, handlers, timer:()=>timer};
}
assert.deepEqual(load('/',true).handlers,{});
assert.deepEqual(load('/',false,'Googlebot').handlers,{});
let p=load();
p.handlers.click({isTrusted:false});
p.handlers.scroll();
now+=2000;
p.document.visibilityState='hidden';
p.handlers.visibilitychange();
assert.equal(p.timer(),null);
now+=15000;
p.document.visibilityState='visible';
p.handlers.visibilitychange();
assert.equal(p.timer().ms,3000);
assert.equal(sent.length,0);
now+=3000;
p.timer().fn();
p.handlers.wheel({isTrusted:true});
p.handlers.scroll();
p.handlers.scroll();
assert.deepEqual(sent.map(e=>e.event),['engaged','deep']);
p=load('/apps/quaver/');
const click={isTrusted:true,target:{closest:()=>({dataset:{download:'quaver:cn'}})}};
p.handlers.click(click);
p.handlers.click(click);
assert.equal(sent.length,3);
now+=1800001;
load('/apps/mood/');
load('/apps/quaver/');
assert.deepEqual(sent.map(e=>e.event),['engaged','deep','click','engaged','deep']);
for (const data of sent) assert.equal(await post(data),202);
assert.equal(await post(event),202);
assert.deepEqual(
  Object.values(db.prepare('SELECT sum(engaged),sum(deep),sum(clicks) FROM daily_metrics').get()),[3,2,1]);
assert.equal(db.prepare("SELECT clicks FROM daily_metrics WHERE app='quaver' AND channel='cn'").get().clicks,1);
for (const app of JSON.parse(readFileSync('public/apps.json','utf8')).apps) {
  for (const file of ['public/index.html', 'public/apps/'+app.slug+'/index.html']) {
    const html = readFileSync(file,'utf8');
    assert.equal(html.includes('data-download="'+app.slug+':store"'), !!app.appStoreUrl);
    assert.equal(html.includes('data-download="'+app.slug+':cn"'), !!app.appStoreUrlCN);
  }
}
console.log('Verified metrics, visit boundaries, download channels, bot filtering and SQLite counters.');

for (const [search, referrer, expected] of [
  ['?utm_source=X','https://bsky.app/','x'], ['', 'https://t.co/example','x'],
  ['', 'https://bsky.app/profile/example','bluesky'], ['?utm_source=bsky','','bluesky'],
  ['', 'https://old.reddit.com/r/test','reddit'], ['', 'https://www.google.com/','search'],
  ['', 'https://notx.com/','other'], ['?utm_source=private-value','','other'],
  ['', 'https://lesstk.app/apps/quaver/','direct'],
]) {
  storage.clear();
  const tab = load('/',false,ua,search,referrer);
  tab.timer().fn();
  assert.equal(sent.at(-1).source, expected);
}
storage.clear();
sent.length = 0;
load('/',false,ua,'?utm_source=twitter').timer().fn();
const detail = load('/apps/quaver/',false,ua,'','https://lesstk.app/');
const social = {isTrusted:true,target:{closest:()=>({dataset:{social:'bluesky'}})}};
detail.handlers.click(social);
detail.handlers.click(social);
detail.handlers.click(click);
now+=2500;
detail.handlers.click(click);
assert.deepEqual(sent.map(e=>e.event),['engaged','outbound','click','click']);
assert.deepEqual(sent.map(e=>e.first),[false,false,true,false]);
assert.ok(sent.every(e=>e.source==='x'));
for (const data of sent) assert.equal(await post(data),202);
now+=1800001;
detail.handlers.click(social);
assert.equal(sent.at(-1).source,'direct');
storage.clear();
load('/',false,ua,'?utm_source=x').timer().fn();
assert.equal(await post(sent.at(-1)),202);
const totals = db.prepare("SELECT * FROM daily_sources WHERE source='x'").get();
assert.deepEqual([totals.engaged_visits,totals.download_clicks,totals.converted_visits,
  totals.conversion_pct,totals.bluesky_clicks,totals.x_clicks],[2,2,1,50,1,0]);
for (const data of [{...event,source:'private'}, {...event,first:true}, {...event,first:'no'},
  {...event,source:'x',event:'outbound',channel:'hack'}]) assert.equal(await post(data),400);
for (const file of ['index.html','apps/mood/index.html','privacy/index.html','support/index.html']) {
  const html = readFileSync('public/'+file,'utf8');
  for (const [id,href] of [['x','https://x.com/xiaolianme'],['bluesky','https://bsky.app/profile/lesstk.bsky.social']]) {
    assert.equal(html.split('href="'+href+'" data-social="'+id+'"').length-1, file==='index.html'?2:1);
  }
}
console.log('Verified attribution, social links, outbound clicks and unique converting visits.');

storage.clear();
sent.length = 0;
const landing = load('/tools/docker/', false, ua, '?utm_source=bluesky&extra=ignored');
landing.timer().fn();
const ssh = load('/apps/ai-server/',false,ua,'','https://lesstk.app/tools/docker/');
ssh.handlers.click({isTrusted:true,target:{closest:()=>({dataset:{download:'ai-server:store'}})}});
assert.deepEqual(sent,[
  {event:'engaged',app:'ai-server',channel:'',source:'bluesky',first:false},
  {event:'click',app:'ai-server',channel:'store',source:'bluesky',first:true}
]);
for(const data of sent) assert.equal(await post(data),202);

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/metrics.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('scripts/metrics.sql','utf8'));
const env = { METRICS: { prepare(sql) {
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
function load(pathname='/', webdriver=false, userAgent=ua) {
  const handlers = {};
  const listen = (key, fn) => { handlers[key] = fn; };
  const window = { addEventListener: listen };
  window.top = window;
  const document = { visibilityState:'visible', addEventListener:listen, documentElement:{scrollHeight:2000} };
  let timer;
  const context = { window, document, location:{hostname:'lesstk.app',pathname},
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

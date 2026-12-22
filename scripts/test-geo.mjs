import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { onRequest } from '../functions/api/geo.js';
import { agents, audit, policy, report, robots, target } from '../functions/lib/geo.mjs';
import { locales } from './messages.mjs';
import { language } from './geo-copy.mjs';

const site='https://lesstk.app';
const sample = {
  h1:['Demo'],h2:['Questions'],p:['A clear example showing enough text in the initial HTML.'],
  canonical:['/demo/'],title:['Demo'],description:['Check a page'],lang:'en',
  directives:[],types:['WebPage'],badJson:0
};
const html=()=>new Response('<p>Example</p>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
const get=(data,key)=>data.rows.find(row=>row.key===key);
const page=site+'/demo/';

test('URL normalization keeps the path but omits fragments and query information',()=>{
  for (const url of [' lesstk.app/demo/ ',page+'?query=test#more','http://LESSTK.APP/demo/']) {
    assert.equal(target(url).href,page);
  }
  for (const value of [null,[],{},'','localhost','127.0.0.1','[::1]','test.local','ftp://example.com/',
      'https://example.com:1234/','https://user:password@example.com/','/local','x'.repeat(2049)]) {
    assert.throws(()=>target(value),/invalid/);
  }
});

test('crawler policies use the matching agent groups, path specificity and allow on ties',()=>{
  const rules=robots(`User-agent: *
Disallow: /no/
Disallow: /文/
User-agent: OAI-SearchBot
User-agent: PerplexityBot
Disallow: /public/*/a$ # note
Allow: /public/111/a
User-agent: oai-searchbot
Disallow: /archive/
Allow: /archive/
User-agent: Bingbot
Disallow:
User-agent: Googlebot
Disallow: /`);
  const allowed=(bot,path)=>policy(rules,bot,path).allowed;
  assert.equal(allowed(agents[0],'/no/'),true);
  assert.equal(allowed(agents[2],'/no/'),false);
  assert.equal(allowed(agents[0],'/public/2/a'),false);
  assert.equal(allowed(agents[0],'/public/2/abc'),true);
  assert.equal(allowed(agents[1],'/public/111/a'),true);
  assert.equal(allowed(agents[0],'/archive/'),true);
  assert.equal(allowed('Other','/%E6%96%87/'),false);
  assert.equal(allowed('Bingbot','/no/'),true);
  assert.equal(allowed('Googlebot','/'),false);
});

test('audit checks robots before each domain, never forwards the inbound URL parameters or credentials',async()=>{
  const log=[];
  const send=async(url,options)=>{
    log.push(url);
    assert.equal(options.redirect,'manual');
    assert.deepEqual(Object.keys(options.headers),['User-Agent','Accept']);
    if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /\nSitemap: /index.xml');
    if (url===page) return Response.redirect('https://www.lesstk.app/demo/');
    if (url.endsWith('index.xml')) return new Response('<urlset><url><loc>https://www.lesstk.app/demo/</loc></url></urlset>');
    return html();
  };
  const result=await audit(page+'?query=omitted',null,send,()=>sample);
  assert.deepEqual(log,[site+'/robots.txt',page,'https://www.lesstk.app/robots.txt',
    'https://www.lesstk.app/demo/','https://www.lesstk.app/index.xml']);
  assert.equal(result.rows.length,16);
  assert.ok(result.rows.every(row=>row.ok===true));
});

test('a disallowed page, unavailable robots file or unrelated redirect stops the audit',async()=>{
  for (const [response,reason] of [
    [new Response('User-agent: *\nDisallow: /demo/'),/denied/],
    [new Response('User-agent: LesstkGeoBot\nDisallow: /'),/denied/],
    [new Response(null,{status:503}),{message:'rulesUnavailable',httpStatus:503}],
    [Response.redirect('https://example.org/robots.txt'),/redirect/]
  ]) {
    let attempts=0;
    await assert.rejects(audit(page,null,()=>{ attempts++; return response; }),reason);
    assert.equal(attempts,1);
  }
  for (const [response,reason] of [
    [Response.redirect('https://example.org/'),/redirect/],
    [new Response('Not a document'),/notHtml/],
    [new Response('x'.repeat(1536*1024+1),{headers:{'Content-Type':'text/html'}}),/large/]
  ]) {
    await assert.rejects(audit(page,null,url=>url.endsWith('robots.txt')?new Response('',{status:404}):response),reason);
  }
});

test('missing, unavailable and nested sitemaps have different outcomes and other domains are ignored',async()=>{
  for (const [sitemap,expected] of [[new Response(null,{status:404}),false],[new Response(null,{status:500}),null],
    [new Response('<sitemapindex></sitemapindex>'),null],[new Response('<urlset></urlset>'),false]]) {
    const result=await audit(page,null,url=>url.endsWith('robots.txt')?new Response(''):url===page?html():sitemap,()=>sample);
    assert.equal(get(result,'sitemap').ok,expected);
  }
  const log=[];
  const result=await audit(page,null,url=>{
    log.push(url);
    return url===page ? html() : new Response('Sitemap: https://example.org/elsewhere.xml');
  },()=>sample);
  assert.equal(log.length,2);
  assert.equal(get(result,'sitemap').ok,null);
});

test('evidence includes indexing restrictions and flags missing text and inconsistent metadata',()=>{
  const result=report(new URL(page),robots('User-agent: PerplexityBot\nDisallow: /demo/'),
    {...sample,directives:['googlebot: noindex'],canonical:['/other/'],badJson:1,h1:['A','B'],p:['Short.']},
    'max-snippet: 0',{ok:null,note:'unverified'});
  assert.deepEqual(result.rows.filter(r=>r.ok===false).map(r=>r.key),
    ['PerplexityBot','index','snippet','canonical','heading','paragraph','schema']);
  assert.equal(get(result,'index').evidence,'googlebot: noindex');
  assert.equal(get(result,'canonical').evidence,site+'/other/');
  assert.equal(get(result,'schema').note,'broken');
  assert.equal(get(result,'heading').note,'multiple');
});

test('GEO endpoint rejects invalid requests before initiating an audit',async()=>{
  for (const [method,origin,body,status] of [['GET',site,'',405],['POST','https://example.com','{}',403],
      ['POST',site,'bad',400],['POST',site,'{"url":"invalid"}',400],['POST',site,'x'.repeat(4097),400]]) {
    const request=new Request(site+'/api/geo',{method,body:body||undefined,headers:{
      origin,'Content-Type':'application/json','Content-Length':String(body.length)}});
    const response=await onRequest({request,env:{}});
    assert.equal(response.status,status);
    assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
});

test('every locale exposes the checker with a public schema, local navigation and no GET form fields',()=>{
  const read=path=>readFileSync('public'+path,'utf8');
  assert.ok(JSON.parse(read('/_routes.json')).include.includes('/api/geo'));
  for (const lang of Object.keys(locales)) {
    const base=lang==='en'?'':'/'+lang.toLowerCase();
    const route=base+'/geo/';
    const html=read(route+'index.html');
    const data=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(data['@type'],'WebApplication');
    assert.equal(data.url,site+route);
    assert.equal(data.inLanguage,lang);
    assert.equal(data.isAccessibleForFree,true);
    assert.ok(html.includes('<h1>'+language(lang).name));
    assert.ok(html.includes('id="geo-form"'));
    assert.doesNotMatch(html,/<input [^>]*name=|<!-- geo-|%%[12]%%/);
    assert.ok(read(base+'/index.html').includes('href="'+route+'"'));
    assert.ok(read(base+'/llms.txt').includes(']('+site+route+')'));
    assert.ok(read(base+'/privacy/index.html').includes(language(lang).privacy));
  }
});

test('one network retry can recover, aborted requests do not retry',async()=>{
  let attempts=0;
  const send=async url=>{
    attempts++;
    if (attempts===1) throw Error('Transient network error');
    return url===page ? html() : new Response('',{status:404});
  };
  const result=await audit(page,new AbortController().signal,send,()=>sample);
  assert.equal(result.url,page);
  assert.equal(attempts,4);
  attempts=0;
  await assert.rejects(audit(page,AbortSignal.abort(),send,()=>sample),/rulesUnavailable/);
  assert.equal(attempts,1);
});

test('failed checks distinguish upstream robots, page access and parser errors without relaying responses',async()=>{
  const url='http://127.0.0.1:8793';
  const body=JSON.stringify({url:page});
  for (const [rules,document,expected] of [
    [new Response('untrusted',{status:403}),null,{error:'rulesUnavailable',httpStatus:403}],
    [new Response('<html>untrusted</html>'),null,{error:'rulesHtml'}],
    [new Response('User-agent: *\nAllow: /'),new Response('untrusted',{status:403}),{error:'pageUnavailable',httpStatus:403}]
  ]) {
    const request=new Request(url+'/api/geo',{method:'POST',body,headers:{
      origin:url,'Content-Type':'application/json','Content-Length':String(body.length)}});
    const env={PUBLIC_WEB:{fetch:async href=>href.endsWith('/robots.txt')?rules:document}};
    const response=await onRequest({request,env});
    assert.equal(response.status,422);
    assert.deepEqual(await response.json(),expected);
  }
  await assert.rejects(audit(page,null,url=>url===page?html():new Response(''),()=>{ throw Error('untrusted'); }),
    {message:'parseFailed'});
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { locales } from './messages.mjs';
import { validateAll } from './validate.mjs';
import { themes } from './apple-store.mjs';
import { seo } from './seo.mjs';
import { prices } from './prices.mjs';

const {site, apps} = validateAll();
const domain = site.brand.domain;
const languages = Object.keys(locales);
const read = path => readFileSync('public'+path, 'utf8');
const urls = new Set([...read('/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]));
const text = s => s.replace(/<[^>]*>/g,'').replaceAll('&#39;',"'").replaceAll('&quot;','"')
  .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
const graphs = new Map();
const currencies = {
  US:'USD', CN:'CNY', HK:'HKD', TW:'TWD', SG:'SGD', JP:'JPY', KR:'KRW',
  DE:'EUR', FR:'EUR', ES:'EUR', GB:'GBP', CA:'CAD', AU:'AUD', MX:'MXN'
};
const paidItems = {
  'ai-server':['monthly','yearly','lifetime'], squeeze:['lifetime'], mood:['lifetime'],
  quaver:['lifetime','trial'], storycards:[]
};
function amounts(slug,row) {
  const fields = ['download',...paidItems[slug]];
  if (slug==='quaver') {
    if (!row.themes) fields.push('theme');
    else {
      assert.equal(row.theme,undefined);
      assert.deepEqual(Object.keys(row.themes).sort(),themes.map(([name])=>name).sort());
    }
  }
  return {...Object.fromEntries(fields.map(k=>[k,row[k]])),...row.themes};
}
assert.deepEqual(Object.keys(prices.apps).sort(),Object.keys(paidItems).sort());
assert.equal(new Date(prices.checkedAt).toISOString().slice(0,10),prices.checkedAt);
for (const [slug,record] of Object.entries(prices.apps)) {
  const app = apps.find(a=>a.slug===slug && a.status==='released');
  assert.ok(app?.appStoreUrl.endsWith('/id'+record.id),slug);
  assert.deepEqual(Object.keys(record.regions).sort(),[...app.storeRegions].sort(),slug);
  for (const [code,row] of Object.entries(record.regions)) {
    const key = slug+' '+code;
    assert.equal(row.currency,currencies[code],key);
    for (const [field,value] of Object.entries(amounts(slug,row))) {
      assert.ok(Number.isFinite(value) && value>=0,key+' '+field);
      if (['KRW','JPY'].includes(row.currency)) assert.ok(Number.isInteger(value),key);
    }
  }
}
let scripts = 0;

function checkPage(path) {
  const html = read(path.endsWith('/') ? path+'index.html' : path);
  const [head, body] = html.split('</head>');
  assert.equal(head.match(/<title>[^<]+<\/title>/g)?.length,1,path);
  assert.equal(head.match(/<meta name="description" content="[^"]+">/g)?.length,1,path);
  assert.equal(head.match(/rel="canonical"/g)?.length,1,path);
  assert.equal(head.match(/rel="alternate" hreflang=/g)?.length,languages.length+1,path);
  assert.equal(head.includes('content="noindex"'),path.endsWith('/404.html'),path);
  assert.doesNotMatch(html,/<!-- (?:entities|share-card|discover-body|discover-featured) -->|<!-- store-(?:notice|price):/,path);
  // The studio's copy rules do not apply to attributed third-party text.
  const studio = path.includes('/discover/') ? '' : html.replace(/<aside class="container dc dc-featured"[\s\S]*?<\/aside>/g,'');
  assert.doesNotMatch(studio,/待填|TODO/,path);
  if (path.startsWith('/zh-')) assert.doesNotMatch(studio,/您|60\s*兆像素|Quaver 适用于 Mac/i,path);

  const levels = [...body.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map(([,level,label])=>{
    assert.ok(text(label).trim(),path+' empty heading');
    return Number(level);
  });
  assert.equal(levels[0],1,path);
  assert.equal(levels.filter(n=>n===1).length,1,path);
  levels.slice(1).forEach((n,i)=>assert.ok(n<=levels[i]+1,path+' skipped heading level'));
  assert.doesNotMatch(body,/application\/ld\+json/,path);
  for (const [,json] of head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(json);
    scripts++;
    assert.equal(data['@context'],'https://schema.org',path);
    if (data['@graph']) {
      assert.ok(!graphs.has(path),path);
      graphs.set(path,data['@graph']);
    }
  }
}
for (const url of urls) checkPage(new URL(url).pathname);

for (const id of languages) {
  const base = id === 'en' ? '' : '/'+id.toLowerCase();
  const path = base+'/';
  checkPage(base+'/404.html');
  const html = read(path+'index.html');
  const dictionary = id === 'en' ? {} : JSON.parse(readFileSync('content/locales/'+id+'.json','utf8'));
  const translate = key => dictionary[key] ?? key;
  const expectedName = app => translate(app.name);
  assert.equal(text(html.match(/<title>(.*?)<\/title>/)[1]),translate(seo.title),path);
  const description = text(html.match(/<meta name="description" content="([^"]+)"/)[1]);
  assert.equal(description,translate(seo.description),path);
  // The visible list and localized search previews must describe the same catalog.
  assert.equal(Number(description.match(/\d+/)?.[0]),apps.length,path+' app count in search preview');
  assert.ok(text(html.match(/<h1[^>]*>(.*?)<\/h1>/)[1]).includes(translate(seo.scope)),path);
  assert.equal(text(html.match(/<p class="lede">(.*?)<\/p>/)[1]),translate(site.brand.lede),path);
  const chapters = [...html.matchAll(/<h2\b(?! class="app-name")[^>]*>(.*?)<\/h2>/g)].map(m=>text(m[1]));
  const hasPicks = html.includes('class="container dc dc-featured"');
  assert.deepEqual(chapters.map(s=>s.match(/^0\d/)?.[0]),['01','02','03',undefined,'04','05',...(hasPicks?[undefined]:[])],path);
  const cards = [...html.matchAll(/<div class="chapter[^"]*" id="app-([^"]+)">([\s\S]*?)<div class="app-actions">/g)];
  assert.deepEqual(cards.map(m=>m[1]),apps.map(app=>app.slug),path);
  assert.equal(html.match(/<h2 class="app-name">/g)?.length,apps.length,path);
  assert.equal(html.match(/<span class="store-alias">[^<]*AI Server[^<]*<\/span>/g)?.length,2,path);
  if (id === 'zh-Hans') {
    assert.deepEqual(chapters,['01 — 应用一览','02 — 细节','03 — 购买方式','常见问题','04 — 开发者的话','05 — 抢先体验',...(hasPicks?['也值得一试']:[])]);
    assert.equal(text(html.match(/<h1[^>]*>(.*?)<\/h1>/)[1]),'少说一点，工具做好一点。 适用于 Apple 生态的独立效率工具集');
    for (const region of [html.match(/<header class="hero"[\s\S]*?<\/header>/)[0],cards[0][2]]) {
      assert.ok(text(region).includes('Lesstk SSH（App Store 名称：AI Server）'));
    }
    for (const term of ['6000 万像素','Mac 版 Quaver','alt="iPad 版 Lesstk Mood 界面：对比标记为“锻炼”的 4 天与其他 3 天的每周情绪图表"',
      '使用底鼓、军鼓和踩镲编排鼓点循环，并配合演奏。','Mac RAW 选片软件','按指定文件大小压缩视频','离线 PDF 脱敏','SSH 客户端','Linux 监控',
      '40 张 RAW','SHA-256','15 分钟','H.264','发票整理','情绪日记','离线节拍器和调音器','儿童互动绘本','美区 App Store 分级 4+']) {
      assert.ok(html.includes(term),term);
    }
  }

  const graph = graphs.get(path);
  const org = graph.find(item=>item['@type']==='Organization');
  const faq = graph.find(item=>item['@type']==='FAQPage');
  const software = graph.filter(item=>item['@type']==='SoftwareApplication');
  const list = graph.find(item=>item['@type']==='ItemList');
  assert.equal(graph.length,apps.length+3,path);
  assert.equal(org.url,domain+path);
  assert.equal(org.description,translate(seo.intro));
  assert.equal(org.email,'hello@lesstk.app');
  assert.deepEqual(org.sameAs,site.social.map(item=>item.href));
  assert.deepEqual(software.map(item=>item.name),apps.map(expectedName),path);
  assert.equal(list['@id'],domain+path+'#apps');
  assert.equal(list.numberOfItems,apps.length);
  assert.equal(list.itemListElement.length,apps.length);
  for (const [i,app] of apps.entries()) {
    const item = software[i];
    const card = cards[i][2];
    const detail = path+'apps/'+app.slug+'/';
    const {storeName, headline, featureLabel, privacyLabel, priceLabel} = app.discovery;
    assert.equal(item['@id'],domain+'/apps/'+app.slug+'/#software');
    assert.deepEqual(list.itemListElement[i],{
      '@type':'ListItem', position:i+1, url:domain+detail, item:{'@id':item['@id']}
    },detail);
    const detailHtml = read(detail+'index.html');
    const pairs = [...detailHtml.matchAll(/<div class="faq-item"><h3>(.*?)<\/h3><p>(.*?)<\/p><\/div>/g)];
    const expected = [org,item];
    if (pairs.length) {
      assert.ok(detailHtml.includes('id="faq"'));
      expected.push({'@type':'FAQPage','@id':domain+detail+'#faq',url:domain+detail+'#faq',
        inLanguage:id,about:{'@id':item['@id']},mainEntity:pairs.map(([,q,a])=>({
          '@type':'Question',name:text(q),acceptedAnswer:{'@type':'Answer',text:text(a)}
        }))});
    }
    assert.deepEqual(graphs.get(detail),expected,detail);
    assert.equal(item.url,domain+detail);
    assert.equal(item.alternateName,storeName || (item.name!==app.name ? app.name : undefined));
    assert.equal(item.publisher['@id'],org['@id']);
    assert.equal(item.applicationCategory,app.discovery.applicationCategory);
    assert.equal(item.headline,translate(headline));
    const title = text(card.match(/<h2 class="app-name">(.*?)<\/h2>/)[1]);
    const alias = storeName ? translate(seo.alias) : '';
    assert.equal(title.replace(/\s/g,''),(item.name+alias+' — '+item.headline).replace(/\s/g,''),detail);
    assert.equal(item.description,text(card.match(/<p class="sum">(.*?)<\/p>/)[1]),detail);
    assert.equal(item.creativeWorkStatus,text(card.match(/<span class="status-pill [^"]+">(.*?)<\/span>/)[1]),detail);
    const facts = card.match(/<dl class="app-facts">(.*?)<\/dl>/)[1];
    const rows = [...facts.matchAll(/<dt>(.*?)<\/dt> <dd>(.*?)<\/dd>/g)];
    assert.deepEqual(rows.map(m=>text(m[1])),['Platforms','Key feature','Privacy','Pricing'].map(translate),detail);
    assert.deepEqual(item.featureList,[featureLabel,privacyLabel].map(translate),detail);
    assert.equal(item.operatingSystem.length,app.platforms.length);
    assert.deepEqual(rows.map(m=>text(m[2])),[item.operatingSystem.join(' · '),...item.featureList,translate(priceLabel)],detail);
    assert.ok(read(path+'llms.txt').includes(item.headline),detail);
    if (app.status!=='released') {
      assert.equal(item.offers,undefined,detail);
      assert.equal(item.downloadUrl,undefined,detail);
      continue;
    }
    assert.equal(item.downloadUrl,app.appStoreUrl,detail);
    assert.equal(item.softwareVersion,app.version,detail);
    if (app.pendingMac) {
      assert.ok(!app.platforms.includes(app.pendingMac.platform));
      assert.ok(translate(app.pendingMac.statusLabel));
      for (const page of [html,read(detail+'index.html')]) {
        assert.ok(text(page).includes(translate(app.pendingMac.notice)),detail);
      }
    }
    const record = prices.apps[app.slug];
    assert.ok(record,detail);
    assert.deepEqual(item.offers.map(o=>o.eligibleRegion),app.storeRegions,detail);
    for (const offer of item.offers) {
      const region = offer.eligibleRegion;
      const row = record.regions[region];
      const url = new URL(offer.url);
      assert.equal(offer['@type'],'Offer');
      assert.equal(url.origin,'https://apps.apple.com');
      assert.ok(url.pathname.startsWith('/'+region.toLowerCase()+'/app/') && url.pathname.endsWith('/id'+record.id));
      assert.equal(offer.price,row.download);
      assert.equal(offer.priceCurrency,row.currency);
      const money = new Intl.NumberFormat(id,{style:'currency',currency:row.currency,currencyDisplay:'code'});
      for (const [key,value] of Object.entries(amounts(app.slug,row))) {
        const freeLabel = key==='download' ? 'Free download' : key==='trial' ? '7-day free trial' : null;
        const expected = value===0 && freeLabel ? dictionary[freeLabel] ?? freeLabel : money.format(value);
        assert.ok(offer.description.includes(expected),detail+region+key);
      }
      if (app.slug==='squeeze') {
        const base = row.download===0 ? dictionary['Free download'] ?? 'Free download'
          : (dictionary['One-time purchase'] ?? 'One-time purchase')+' '+money.format(row.download);
        const pro = dictionary['Pro lifetime'] ?? 'Pro lifetime';
        assert.deepEqual(offer.description.split(' · ').slice(1),[base,pro+' '+money.format(row.lifetime)],detail+region);
      }
      if (region==='CN') assert.equal(offer.url,app.appStoreUrlCN);
      if (region===app.storeRegions[0]) {
        assert.equal(offer.url,app.appStoreUrl);
        for (const page of [html,read(detail+'index.html')]) {
          assert.ok(page.includes('<span role="status">'+offer.description+'</span>'),detail);
        }
        assert.ok(read(path+'llms.txt').includes(offer.description),detail);
      }
    }
  }
  const questions = [...html.matchAll(/<div class="faq-item"><h3>(.*?)<\/h3><p>(.*?)<\/p><\/div>/g)];
  assert.equal(questions.length,4,path);
  assert.equal(faq.inLanguage,id);
  assert.equal(faq.url,domain+path+'#faq');
  assert.deepEqual(faq.mainEntity,questions.map(([,q,a])=>({
    '@type':'Question',name:text(q),acceptedAnswer:{'@type':'Answer',text:text(a)}
  })),path+' FAQ differs from JSON-LD');

  const guide = read(path+'llms.txt');
  for (const {q,a} of seo.faq) assert.ok(guide.includes(translate(q)) && guide.includes(translate(a)));
  assert.doesNotMatch(guide,/TODO|待填|undefined/);
  for (const href of [...apps.map(a=>'apps/'+a.slug+'/'),'geo/','ssh/','discover/','discover/submit/','privacy/','support/']) {
    assert.ok(guide.includes(']('+domain+path+href+')'),path+href);
  }
  for (const [,href] of guide.matchAll(/\]\((https:[^)]+)\)/g)) {
    if (href.endsWith('/llms.txt')) assert.ok(read(new URL(href).pathname).startsWith('# lesstk'));
    else assert.ok(urls.has(href),href);
  }
}
assert.equal(graphs.size,languages.length*(1+apps.length));
for (const term of ['AI Server','2 hosts free','SHA-256','15 minutes','40 RAW']) assert.ok(read('/llms.txt').includes(term),term);
// A single wildcard group permits all crawlers, including AI search agents.
const robots = read('/robots.txt').trim().split(/\r?\n/).filter(Boolean);
assert.deepEqual(robots,['User-agent: *','Allow: /','Sitemap: '+domain+'/sitemap.xml']);
console.log('SEO checks passed: '+(urls.size+languages.length)+' HTML pages, '+scripts+' JSON-LD blocks, '+languages.length+' matching FAQs and llms.txt files.');

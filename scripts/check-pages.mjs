import './check-ssh.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { validateAll } from './validate.mjs';

const { site, apps, errors } = validateAll();
assert.deepEqual(errors, []);
const read = file => readFileSync(new URL('../public/' + file, import.meta.url), 'utf8');
const home = read('index.html');
const styleVersion = createHash('sha256').update(read('styles.css')).digest('hex').slice(0, 12);
const cssLink = 'href="/styles.css?v=' + styleVersion + '"';
for (const file of ['index.html', 'privacy/index.html', 'support/index.html', '404.html']) {
  assert.ok(read(file).includes(cssLink), file + ' missing current stylesheet');
}
const releasedLinks = home.match(/<div class="released-links">([\s\S]*?)<\/div>/)?.[1] || '';
const privacy = read('privacy/index.html');
const support = read('support/index.html');
const sitemap = read('sitemap.xml');
const catalog = JSON.parse(read('apps.json')).apps;
const escape = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

assert.deepEqual(catalog.map(item => item.slug), apps.map(app => app.slug));
for (const [i, app] of apps.entries()) {
  const { slug, status, appStoreUrl } = app;
  const route = '/apps/' + slug + '/';
  const url = site.brand.domain + route;
  const detail = read('apps/' + slug + '/index.html');
  assert.ok(detail.includes(cssLink), slug + ' missing current stylesheet');
  const released = status === 'released';
  const available = released || app.websiteAvailable === true;
  assert.equal(releasedLinks.includes('href="' + route + '"'), available, slug + ' homepage availability');
  assert.ok(home.includes('id="app-' + slug + '"') && home.includes('href="' + route + '"'), slug + ' missing on home');
  assert.ok(detail.includes('rel="canonical" href="' + url + '"'), slug + ' missing canonical');
  assert.ok(detail.includes('<title>' + escape(app.pageTitle || app.name + ': ' + app.category) + ' — ' + escape(site.brand.name) + '</title>'), slug + ' missing page title');
  assert.ok(sitemap.includes('<loc>' + url + '</loc>'), slug + ' missing in sitemap');
  assert.equal(catalog[i].url, url);
  assert.equal(catalog[i].status, status);
  assert.equal(catalog[i].websiteAvailable, app.websiteAvailable);
  assert.equal(catalog[i].appStoreUrl, appStoreUrl || null);
  assert.ok(detail.includes('href="/privacy/#' + slug + '"'), slug + ' missing privacy link');
  assert.ok(privacy.includes('id="' + slug + '"') && privacy.includes(escape(app.privacy.summary)), slug + ' missing privacy');
  assert.ok(support.includes('id="' + slug + '"') && support.includes('href="' + route + '"'), slug + ' missing support');
  for (const {q,storeRegion} of app.support?.faq ?? []) {
    const show = !storeRegion || app.storeRegions.includes(storeRegion);
    for (const page of [detail,support]) assert.equal(page.includes(escape(q)),show,slug+' regional FAQ');
  }
  assert.equal(home.includes('name="app" value="' + escape(app.shortName) + '"'), !available, slug + ' beta picker');
  if (available) {
    assert.ok(detail.includes('class="status-pill released mono">' + escape(app.statusLabel)), slug + ' availability label');
  }
  if (released) {
    const link = 'href="' + escape(appStoreUrl) + '"';
    assert.ok(home.includes(link) && detail.includes(link), slug + ' missing download link');
  } else {
    assert.ok(!detail.includes('href="https://apps.apple.com/'), slug + ' unexpected download link');
  }
  if (app.appStoreUrlCN) {
    const link = 'href="' + escape(app.appStoreUrlCN) + '"';
    assert.ok(home.includes(link) && detail.includes(link), slug + ' missing mainland China download link');
    assert.equal(catalog[i].appStoreUrlCN, app.appStoreUrlCN);
  }
  if (app.productUrl) {
    assert.equal(catalog[i].productUrl, app.productUrl, slug + ' product site missing from catalog');
    const link = 'href="' + escape(app.productUrl) + '"';
    assert.ok(detail.includes(link), slug + ' missing product site');
    if (!released) {
      assert.ok(home.includes(link), slug + ' missing product site on home');
      assert.ok(!detail.includes('Request TestFlight'), slug + ' unexpected TestFlight offer');
    }
  }
  if (app.practiceUrl) {
    const link = 'href="' + escape(app.practiceUrl) + '"';
    assert.equal(catalog[i].practiceUrl, app.practiceUrl, slug + ' practice site missing from catalog');
    assert.ok(home.includes(link) && detail.includes(link), slug + ' missing practice link');
  }
  if (app.demo) {
    const video = detail.match(/<video\b[^>]*>/)?.[0] || '';
    assert.ok(video.includes('max-width:100%'), slug + ' demo must fit narrow screens without cached styles');
    assert.ok(/\bcontrols\b/.test(video) && /\bplaysinline\b/.test(video) && !/\bautoplay\b/.test(video), slug + ' demo playback');
    for (const key of ['src', 'poster']) {
      const path = app.demo[key];
      assert.ok(video.includes(key + '="' + escape(path) + '"'), slug + ' missing demo ' + key);
      const source = readFileSync(new URL('../content' + path, import.meta.url));
      assert.ok(source.length && source.equals(readFileSync(new URL('../public' + path, import.meta.url))), path);
    }
    assert.ok(detail.includes(escape(app.demo.caption)) && detail.includes(escape(app.demo.description)), slug + ' demo text');
  }
  assert.ok(detail.includes('name="twitter:image" content="' + escape(site.brand.domain) + '/assets/share/en/' + slug + '.jpg?v='), slug + ' share image');
  for (const asset of [app.icon, app.preview]) {
    if (asset.type !== 'image') continue;
    assert.ok(detail.includes('src="' + escape(asset.src) + '"'), slug + ' missing image');
    const source = readFileSync(new URL('../content' + asset.src, import.meta.url));
    assert.ok(source.length && source.equals(readFileSync(new URL('../public' + asset.src, import.meta.url))), asset.src);
  }
}
console.log('Verified homepage, product pages, privacy, support, catalog, sitemap and images for ' + apps.length + ' apps.');

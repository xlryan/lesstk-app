import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { locales, transform, dynamic, escape } from './messages.mjs';
import { entityGraph, llmsText } from './seo.mjs';
import { priceNote, storeOffer, storeNotice } from './prices.mjs';

const langs = Object.keys(locales);
const labels = ['Language','语言','語言','言語','언어','Idioma','Langue','Sprache'];
const prefix = id => id === 'en' ? '' : '/' + id.toLowerCase();
function picker(lang) {
  const options = langs.map(id => `<option lang="${id}" value="${id}"${id===lang?' selected':''}>${locales[id]}</option>`).join('');
  return `<label class="language"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/></svg><select data-language aria-label="${labels[langs.indexOf(lang)]}">${options}</select></label>`;
}

export function buildLanguages(root, site, apps, urls, socialCard, discovery, geo) {
  const {domain} = site.brand;
  const read = file => fs.readFileSync(path.join(root,file),'utf8');
  const src = file => fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
  const script = src('referrer.js') + src('language.js');
  const version = file => createHash('sha256').update(read(file)).digest('hex').slice(0,12);
  const appVersion = version('app.js');
  const dicts = Object.fromEntries(langs.slice(1).map(id=>[id,JSON.parse(fs.readFileSync(
    new URL('../content/locales/'+id+'.json',import.meta.url),'utf8'))]));
  const toolKeys = [...dynamic, ...['ssh-ops.mjs','ssh-data.mjs'].flatMap(f =>
    [...src(f).matchAll(/(?:new Error\(|modeError\s*=\s*)'([^'\n]+)'/g)].map(m=>m[1]))];
  const extra = [];
  for (const url of [...urls, domain+'/404.html']) {
    const route = new URL(url).pathname;
    const file = route.endsWith('/') ? route+'index.html' : route;
    const original = read(file);
    const alternate = [...langs,'x-default'].map(id =>
      `<link rel="alternate" hreflang="${id}" href="${domain}${id==='x-default'?'':prefix(id)}${route}">`).join('\n');
    for (const id of langs) {
      const translate = key => {
        if (id === 'en') return key;
        const result = dicts[id][key];
        if (typeof result !== 'string' || !result.trim()) throw Error(`Missing ${id} translation: ${key}`);
        return result;
      };
      const base = prefix(id);
      const localized = domain + base + route;
      const keys = route.startsWith('/tools/') ? toolKeys : route==='/' ? dynamic.slice(5,9) : [];
      const messages = Object.fromEntries(keys.map(k=>[k,translate(k)]));
      const data = keys.length ? '<script id="messages" type="application/json">'+JSON.stringify(messages).replaceAll('<','\\u003c')+'</script>' : '';
      let html = id === 'en' ? original : transform(original, translate, id)
        .replaceAll('<small lang="en">', '<small lang="'+id+'">')
        // Only rewrite the exact page URL, never an asset or a longer URL on the same host.
        .replaceAll(JSON.stringify(domain+route), JSON.stringify(localized))
        .replace(/<a ([^>]*?)href="\/(?!\/|assets\/)/g,(_,attrs)=>`<a ${attrs}href="${base}/`);
      for (const {preview, productUrl, productLocales} of apps) {
        const segment = productLocales?.[id];
        if (segment) html = html.replaceAll(`href="${productUrl}"`, `href="${productUrl}${segment}/"`);
        for (const image of [preview, preview.companion]) {
          const src = image?.localizedSrc?.[id];
          if (src) html = html.replaceAll(`src="${image.src}"`, `src="${src}"`);
        }
      }
      const entry = route==='/geo/' ? geo.page(id,base) : discovery.page(route, id, base);
      if (route==='/privacy/') html = html.replace('<!-- geo-privacy -->',()=>escape(geo.privacy(id)));
      if (!entry) html = html.replace('<!-- share-card -->', () => socialCard(url, id, translate))
        .replace('<!-- entities -->', () => (route==='/' ? discovery.css : '') + entityGraph(site, apps, route, base, id, translate));
      html = html.replace(/<!-- store-notice:([a-z0-9-]+) -->/g, (_,slug) => {
          const notice = storeNotice(apps.find(app=>app.slug===slug),id,translate);
          return notice ? '<small lang="'+id+'">'+escape(notice)+'</small>' : '';
        })
        .replace(/<!-- store-price:([a-z0-9-]+) -->/g, (_,slug) => {
          if (route !== '/' && route !== '/apps/'+slug+'/') return '';
          const app = apps.find(app=>app.slug===slug);
          const offer = storeOffer(app, app.storeRegions?.[0], id, translate);
          if (!offer) return '';
          const note = route === '/' ? '' : '<small>'+escape(priceNote(id,translate))+'</small>';
          return '<span class="store-price"><span role="status">'+escape(offer.description)+'</span>'+note+'</span>';
        })
        .replace('<html lang="en">', `<html lang="${id}" data-locales="${langs.join(' ')}">`)
        .replace('<link rel="preconnect"',()=>`<script>${script}</script>\n${alternate}\n<link rel="preconnect"`)
        .replace('<div class="nav-r">','<div class="nav-r">'+picker(id))
        .replace('<div class="foot-links">','<div class="foot-links">'+picker(id))
        .replace('<script src="/app.js">',()=>data+`<script src="/app.js?v=${appVersion}">`);
      // Insert user-contributed copy only after all token and translation passes.
      if (entry) html = fillDiscover(html,entry);
      if (route === '/') html = html.replace('<!-- discover-featured -->', () => discovery.featured(id,base));
      const target = path.join(root,base,file);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      if (route === '/') {
        if (/^(zh|ja)/.test(id)) {
          html = html.replace(/([。，]) <em>/, '$1<em>').replaceAll(' <span class="store-alias">', '<span class="store-alias">');
        }
        fs.writeFileSync(path.join(root,base,'llms.txt'),llmsText(site, apps, base, id, translate));
      }
      fs.writeFileSync(target,html);
      if (base && route !== '/404.html') extra.push(localized);
    }
  }
  return extra;
}

// Replace template markers exactly once. A listing can contain %, $&, or backslashes.
export function fillDiscover(html,entry) {
  const parts = {
    '%%1%%': escape(entry.title), '%%2%%': escape(entry.description),
    '<!-- geo-body -->':entry.body, '<!-- discover-body -->':entry.body, '<!-- share-card -->':entry.meta, '<!-- entities -->':entry.schema,
  };
  return html.replace(/%%[12]%%|<!-- (?:geo-body|discover-body|share-card|entities) -->/g,tag=>parts[tag]);
}

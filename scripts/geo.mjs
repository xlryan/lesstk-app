import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { escape as e } from './messages.mjs';
import { language } from './geo-copy.mjs';
import { cardImage } from './discover-card.mjs';
import { pngMeta } from './share-cards.mjs';

const route='/geo/';
const artwork = `<svg class="geo-art" viewBox="0 0 400 330" aria-hidden="true" fill="none">
  <g transform="rotate(-9 200 165)">
    <rect x="87" y="38" width="215" height="267" rx="16" fill="var(--ink)"/>
    <rect x="80" y="30" width="215" height="267" rx="16" fill="var(--card)" stroke="var(--ink)" stroke-width="3"/>
    <path d="M80 76H295" stroke="var(--ink)" stroke-width="3"/>
    <circle cx="101" cy="52" r="5" fill="var(--signal)"/><circle cx="117" cy="52" r="5" fill="var(--ink)"/><circle cx="133" cy="52" r="5" fill="var(--ink)"/>
    <path d="M108 105h95" stroke="var(--ink)" stroke-width="12"/>
    <path d="M108 134h154m-154 19h145m-145 19h129m-129 19h148m-148 19h84m-84 33h68m-68 18h105" stroke="var(--ink)" stroke-opacity=".32" stroke-width="6"/>
  </g>
  <path d="m280 215 63 66" stroke="var(--ink)" stroke-width="35" stroke-linecap="round"/>
  <circle cx="239" cy="168" r="81" fill="var(--ink)"/>
  <circle cx="236" cy="162" r="80" fill="var(--signal)" stroke="var(--ink)" stroke-width="3"/>
  <circle cx="236" cy="162" r="62" fill="var(--card)" stroke="var(--ink)" stroke-width="3"/>
  <path d="m204 163 21 21 42-47" stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round" stroke-width="13"/>
  <path d="m302 78 13-20m6 39 24-11m-10 37 23-1" stroke="var(--ink)" stroke-linecap="round" stroke-width="5"/>
</svg>`;

export function prepareGeo({site,renderLayout,writeOut}) {
  const domain = site.brand.domain;
  const handle = new URL(site.social.find(l=>l.id==='x').href).pathname.slice(1);
  function emit(name,bytes=readFileSync(new URL('../src/'+name,import.meta.url))) {
    writeOut(name,bytes);
    return '/'+name+'?v='+createHash('sha256').update(bytes).digest('hex').slice(0,12);
  }
  const script = emit('geo.mjs');
  writeOut('geo/index.html',renderLayout({
    site,canonicalPath:route,currentPath:route,title:'%%1%%',description:'%%2%%',body:'<!-- geo-body -->',
    schema:`<link rel="stylesheet" href="${emit('geo.css')}">`
  }));
  function page(lang,base) {
    const t = language(lang);
    const title = t.name+' — lesstk';
    const description = t.lead;
    const url = domain+base+route;
    const schema = {'@context':'https://schema.org','@type':'WebApplication','@id':url+'#tool',
      name:t.name,description,url,inLanguage:lang,applicationCategory:'DeveloperApplication',
      operatingSystem:'Any',isAccessibleForFree:true,
      publisher:{'@type':'Organization','@id':domain+'/#organization',name:site.brand.name,url:domain+'/'}};
    const image = (type,height)=>domain+emit(`assets/geo/${lang.toLowerCase()}/geo-${type}.png`,
      cardImage({name:'GEO checker',slug:'geo',category:'geo',lang,height}));
    const meta = pngMeta({lang,title,handle,image});
    const body = `<main class="container geo">
    <header class="geo-hero">
      <div class="geo-intro">
        <h1>${e(t.name)}<i aria-hidden="true">.</i></h1>
        <p>${e(t.lead)}</p>
        <form id="geo-form" autocomplete="off">
          <label for="geo-url">${e(t.url)}</label>
          <div class="geo-field">
            <svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 15l6-6M7.5 11 5 13.5a4 4 0 0 0 5.6 5.6l3-3M10.5 8l3-3a4 4 0 1 1 5.6 5.6l-2.8 2.8"/></svg>
            <input id="geo-url" aria-describedby="geo-hint" inputmode="url" autocapitalize="off" spellcheck="false" required maxlength="2048" placeholder="https://example.com">
            <button type="submit" class="btn big" disabled>${e(t.submit)} <span class="arr" aria-hidden="true">→</span></button>
          </div>
          <div class="geo-help"><button id="geo-demo" type="button" disabled>${e(t.example)}</button><span id="geo-hint">${e(t.hint)}</span></div>
          <p id="geo-status" role="status" aria-live="polite"></p>
          <noscript>JavaScript → ${e(t.submit)}</noscript>
        </form>
      </div>${artwork}
    </header>
    <section id="geo-result" tabindex="-1" hidden></section>
    <div class="geo-method">
      <section><h2>${e(t.question)}</h2><p>${e(t.scope)}</p><p>${e(t.limitation)}</p>
        <p class="geo-links"><a href="https://developers.openai.com/api/docs/bots" rel="noreferrer">OpenAI ↗</a>
        <a href="https://developers.google.com/search/docs/fundamentals/ai-optimization-guide" rel="noreferrer">Google Search ↗</a></p>
      </section>
      <section><h2>${e(t.storage)}</h2><p>${e(t.privacy)}</p></section>
    </div>
  </main>
  <script id="geo-strings" type="application/json">${JSON.stringify(t).replaceAll('<','\\u003c')}</script>
  <script type="module" src="${script}"></script>`;
    return {body,title,description,meta,schema:`<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`};
  }
  return {page,privacy:lang=>language(lang).privacy};
}

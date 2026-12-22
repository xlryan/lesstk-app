import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { categories, pricingOptions } from '../src/discover-validate.mjs';
import { escape as e } from './messages.mjs';
import { pngMeta } from './share-cards.mjs';
import { language } from './discover-copy.mjs';
import { submitBody } from './discover-submit.mjs';
import { cardImage } from './discover-card.mjs';

const repo = 'https://github.com/xlryan/lesstk-app';
const hub = '/discover/';
const submit = hub + 'submit/';
const path = p => hub + p.slug + '/';
const homepagePicks = ['localsend','jq','immich'];

// Editorial choices belong to the site, never to a contributor's JSON.
// Reusing a removed slug for another project must not inherit its recommendation.
const pairings = new Map([
  ['musescore',   {repo:'musescore/MuseScore', product:'quaver', task:'rehearse'}],
  ['obs-studio',  {repo:'obsproject/obs-studio', product:'squeeze', task:'recording'}],
  ['handbrake',   {repo:'HandBrake/HandBrake', product:'squeeze', task:'sizeLimit'}],
  ['uptime-kuma', {repo:'louislam/uptime-kuma', product:'ai-server', task:'alert'}],
  ['prometheus',  {repo:'prometheus/prometheus', product:'ai-server', task:'alert'}],
  ['dockge',      {repo:'louislam/dockge', product:'ai-server', task:'containers'}],
  ['caddy',       {repo:'caddyserver/caddy', product:'ai-server', task:'proxy'}]
]);

export function recommendationFor(project, apps) {
  const pair = pairings.get(project.slug);
  if (!pair || project.repository !== 'https://github.com/'+pair.repo) return;
  const app = apps.find(a => a.slug === pair.product && a.status === 'released' && (a.appStoreUrl || a.appStoreUrlCN));
  if (app) return {app, task:pair.task};
}
const icons = {
  developer:'M10 9 3 16 10 23M22 9l7 7-7 7M19 4l-6 24',
  server:'M4 5h24v9H4zM4 18h24v9H4zM9 9.5h1m-1 13h1M18 9.5h5m-5 13h5',
  ai:'M16 3v26M3 16h26M7 7l18 18M7 25 25 7M16 3l2 7m11 6-7 2m-6 11-2-7M3 16l7-2',
  photo:'M16 4a12 12 0 1 0 .01 0M10 26l5-10-4-10m15 17H13M6 11h17m-6 0 5 11m-7-1 7-14',
  media:'M4 14v4m4-10v16m4-20v24m4-18v12m4-15v18m4-14v10m4-7v4',
  productivity:'M3 10l13-6 13 6-13 6zM3 16l13 6 13-6M3 22l13 6 13-6'
};
function icon(category) {
  return `<svg class="dc-icon" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[category]}"/></svg>`;
}
const badge = `<svg xmlns="http://www.w3.org/2000/svg" width="188" height="40" viewBox="0 0 188 40" role="img" aria-label="Featured on lesstk"><rect x=".5" y=".5" width="187" height="39" rx="9" fill="#141312" stroke="#67645e"/><path stroke="#fbfaf6" stroke-width="3" d="M13 20h17"/><circle cx="29" cy="26" r="2.4" fill="#ff4a1c"/><text x="42" y="25" font-family="Arial,sans-serif" font-size="14" fill="#fbfaf6">Featured on <tspan font-weight="700">lesstk</tspan></text><circle cx="172" cy="23" r="2" fill="#ff4a1c"/></svg>`;
const art = `<div class="dc-swatch" aria-hidden="true">${categories.map((cat,i)=>
  `<span class="dc-${cat}" style="--i:${i}"><b>0${i+1}</b>${icon(cat)}</span>`).join('')}</div>`;

function description(p,lang,key) {
  const translated = p.translations?.[lang]?.[key];
  return `<span lang="${translated ? lang : 'en'}">${e(translated || p[key])}</span>`;
}
function rows(items, lang, base, t, showLimit = false) {
  return items.map(p => `<a class="dc-item dc-${p.category}" href="${base+path(p)}" data-category="${p.category}" data-pricing="${p.pricing}" data-open="${p.openSource}" data-terms="${e([p.slug,p.summary,p.useCase,p.translations?.[lang]?.useCase||''].join(' '))}">
    <span class="dc-mark">${icon(p.category)}</span>
    <span class="dc-name"><strong>${e(p.name)}</strong><small>${e(t[p.category])}</small></span>
    <span class="dc-description">${description(p,lang,'summary')}${showLimit?`<span class="dc-limit"><b>${e(t.limit)}</b> ${description(p,lang,'limitation')}</span>`:''}</span>
    <span class="dc-type">${p.openSource?`<span>${e(t.open)}</span>`:''}${e(t[p.pricing])}</span>
    <span class="dc-go" aria-hidden="true">→</span>
  </a>`).join('\n');
}
function directory(items,lang,base,t) {
  const tab = (key,count) => `<button type="button" data-filter="${key}" aria-pressed="${key==='all'}">${e(t[key])} <small>${count}</small></button>`;
  return `<main class="container dc">
    <header class="dc-hero"><div><h1>${e(t.discover)}<i aria-hidden="true">.</i></h1><p>${e(t.lead)}</p></div>${art}</header>
    <div class="dc-controls" data-controls hidden>
      <div class="dc-tabs" role="group" aria-label="${e(t.discover)}">${tab('all',items.length)}${categories.map(cat=>tab(cat,items.filter(p=>p.category===cat).length)).join('')}</div>
      <div class="dc-filters">
        <label class="dc-search"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" aria-label="${e(t.search)}" placeholder="${e(t.search)}" maxlength="120" autocomplete="off"><kbd>/</kbd></label>
        <label><input type="checkbox" data-open-only>${e(t.open)}</label>
        <select aria-label="${e(t.pricing)}"><option value="">${e(t.pricing)}</option>${pricingOptions.map(id=>`<option value="${id}">${e(t[id])}</option>`).join('')}</select>
        <output aria-live="polite"><span>${items.length}</span> ${e(t.projects)}</output>
      </div>
    </div>
    <div class="dc-list">${rows(items,lang,base,t,true)}</div>
    <div class="dc-empty" hidden><p>${e(t.empty)}</p><button type="button" class="btn" data-clear>${e(t.clear)}</button></div>
    <div class="dc-end"><p>${e(t.how)}</p><a href="${base+submit}" class="btn big">${e(t.submit)} →</a></div>
  </main>`;
}

function companion(match,base,t) {
  if (!match) return '';
  const {app,task} = match;
  return `    <a class="dc-related" data-discover="app" data-product="${e(app.slug)}" href="${base}/apps/${e(app.slug)}/">
      ${app.icon?.src?`<img width="48" height="48" alt="" src="${e(app.icon.src)}">`:''}
      <span><small>${e(t.related)} · ${e(app.name)}</small><strong>${e(t[task])}</strong></span>
      <span aria-hidden="true">→</span>
    </a>`;
}

function detail(p,items,lang,base,t,domain,match) {
  const siblings = items.filter(a => a.slug !== p.slug && a.category === p.category).slice(0,3);
  const markdown = `[![Featured on lesstk](${domain}/assets/discover/badge.svg)](${domain+path(p)})`;
  const external = (url,label,key) => `<a href="${e(url)}" class="btn big${key==='website'?'':' ghost'}" rel="noopener noreferrer ugc" target="_blank" data-discover="${key}">${e(label)} ↗</a>`;
  return `<main class="container dc">
    <div class="dc-crumb"><a href="${base+hub}">← ${e(t.discover)}</a> / <a href="${base+hub}?category=${p.category}">${e(t[p.category])}</a></div>
    <header class="dc-detail dc-${p.category}">
      <div><span class="dc-meta mono">${[t.external,t[p.category],t[p.pricing],p.openSource?t.open:''].filter(Boolean).map(e).join(' · ')}</span>
        <h1>${e(p.name)}</h1><p>${description(p,lang,'summary')}</p>
        <div class="dc-actions">${external(p.website,p.website===p.repository?'GitHub':t.site,'website')}
        ${p.repository && p.repository!==p.website ? external(p.repository,'GitHub','repository'):''}</div>
      </div>
      <div class="dc-print" aria-hidden="true">${icon(p.category)}</div>
    </header>
    <div class="dc-notes"><div><h2>${e(t.use)}</h2><p>${description(p,lang,'useCase')}</p></div>
      <div><h2>${e(t.limit)}</h2><p>${description(p,lang,'limitation')}</p></div></div>
    <div class="dc-actions dc-manage"><a class="link" href="${base+submit}?edit=${p.slug}">${e(t.edit)} ↗</a>
      <details class="dc-badge"><summary>${e(t.badge)}</summary>
        <div><img src="/assets/discover/badge.svg" alt="Featured on lesstk" width="188" height="40"><button type="button" class="btn ghost" data-badge data-copied="${e(t.copied)}">${e(t.copy)}</button></div>
        <textarea aria-label="Markdown" rows="3" readonly>${e(markdown)}</textarea>
      </details>
    </div>
${companion(match,base,t)}
${siblings.length?`    <h2 class="dc-heading">${e(t.more)}</h2><div class="dc-list">${rows(siblings,lang,base,t)}</div>`:''}
  </main>`;
}

export function prepareDiscover({site,apps,projects,renderLayout,writeOut}) {
  const domain = site.brand.domain;
  const handle = new URL(site.social.find(l => l.id === 'x').href).pathname.slice(1);
  const files = ['discover-submit.mjs','discover-submit.css','discover-validate.mjs','discover.mjs','discover.css'];
  const assets = {};
  function emit(file,bytes) {
    writeOut(file,bytes);
    return '/'+file+'?v='+createHash('sha256').update(bytes).digest('hex').slice(0,12);
  }
  for (const file of files) assets[file] = emit(file, readFileSync(new URL('../src/'+file,import.meta.url)));
  writeOut('assets/discover/badge.svg',badge+'\n');
  for (const [name,source] of Object.entries({'CONTRIBUTING.md':'CONTRIBUTING.md','SKILL.md':'skills/lesstk-discover/SKILL.md','schema.json':'docs/discover.schema.json'})) {
    const content = readFileSync(new URL('../'+source,import.meta.url),'utf8');
    writeOut('discover/'+name,name==='CONTRIBUTING.md'
      ? content.replace(/\]\(((?:docs|skills)\/[^)]+)\)/g, (_,file)=>']('+repo+'/blob/main/'+file+')')
      : content);
  }
  writeOut('discover/projects.json',JSON.stringify(projects.map(({slug,name,website,repository})=>({slug,name,website,repository})))+'\n');
  const matches = new Map(projects.map(p=>[p.slug,recommendationFor(p,apps)]).filter(([,match])=>match));
  const recommendations = Object.fromEntries(Array.from(matches,([slug,{app}])=>[slug,app.slug]));
  writeOut('discover-channels.js','export default new Set('+ JSON.stringify(projects.map(p=>p.slug)) +');\n'+
    'export const recommendations = '+JSON.stringify(recommendations)+';\n');
  for (const p of projects) writeOut('discover/data/'+p.slug+'.json',JSON.stringify(p,null,2)+'\n');
  const routes = new Map([[hub,null],[submit,null],...projects.map(p=>[path(p),p])]);
  const css = `<link rel="stylesheet" href="${assets['discover.css']}">`;
  for (const route of routes.keys()) {
    writeOut(route.slice(1)+'index.html',renderLayout({
      site, canonicalPath:route, currentPath: route===submit?submit:hub,
      title:'%%1%%', description:'%%2%%', body:'<!-- discover-body -->',
      schema:css+(route===submit?`<link rel="stylesheet" href="${assets['discover-submit.css']}">`:'')
    }));
  }

  function page(route,lang,base) {
    if (!routes.has(route)) return;
    const t = language(lang);
    const p = routes.get(route);
    const url = domain+base+route;
    const title = p ? p.name+' — lesstk Discover' : (route===submit?t.submit:t.discover)+' — lesstk';
    const description = p ? (p.translations?.[lang]?.summary || p.summary) : route===submit?t.how:t.lead;
    const schema = {'@context':'https://schema.org','@type':route===hub?'CollectionPage':'WebPage',
      name:title, url, description, inLanguage:lang};
    if (p) schema.about = {'@type':'Thing',name:p.name,url:p.website};
    if (route===hub) schema.mainEntity = {'@type':'ItemList',numberOfItems:projects.length,
      itemListElement:projects.map((item,i)=>({'@type':'ListItem',position:i+1,name:item.name,url:domain+base+path(item)}))};
    const source = p || (route===hub ? {slug:'index',name:'Discover',category:'discover'} : {slug:'submit',name:'Submit a project',category:'submit'});
    const image = (type,height) => domain+emit(`assets/discover/${lang.toLowerCase()}/${source.slug}-${type}.png`,
      cardImage({...source,lang,height}));
    const meta = pngMeta({lang,title,handle,image});
    const body = route===submit ? submitBody(lang,repo).replace('src="/discover-submit.mjs"',`src="${assets['discover-submit.mjs']}"`) :
      (p ? detail(p,projects,lang,base,t,domain,matches.get(p.slug)) : directory(projects,lang,base,t))+
      `<script type="module" src="${assets['discover.mjs']}"></script>`;
    return {title,description,meta,body,schema:`<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`};
  }

  function featured(lang,base) {
    const t = language(lang);
    const picked = homepagePicks.map(key=>projects.find(p=>p.slug===key)).filter(Boolean);
    const items = [...new Set([...picked,...projects])].slice(0,3);
    if (!items.length) return '';
    return `<aside class="container dc dc-featured" aria-label="${e(t.picks)}">
      <div class="dc-end"><div><span class="mono">${e(t.external)}</span><h2>${e(t.picks)}</h2></div>
        <a class="link" href="${base+hub}">${e(t.visit)} →</a></div>
      <div class="dc-list">${rows(items,lang,base,t)}</div>
    </aside>`;
  }
  return {page,featured,css,urls:[...routes.keys()].map(route=>domain+route)};
}

import { readFileSync } from 'node:fs';

const guides = JSON.parse(readFileSync(new URL('../content/ssh-guides.json', import.meta.url), 'utf8'));
const tools = {
  docker: ['Docker log formatter', 'Read Docker JSON lines or timestamped output in order. Keep stdout and stderr visible and timestamps in UTC.', 'Format logs', [
    {log:'Worker ready\n',stream:'stdout',time:'2026-12-01T09:00:00.125Z'},
    {log:'Retrying request\n',stream:'stderr',time:'2026-12-01T09:00:01.500Z'}
  ].map(line => JSON.stringify(line)).join('\n')],
  cron: ['Cron expression explainer', 'Check a five-field Unix schedule and see the next five runs in UTC. Your server may use a different time zone.', 'Explain schedule', '*/15 9-17 * * MON-FRI'],
  chmod: ['Linux permissions calculator', 'Convert octal permissions, ls -l output or an absolute u=,g=,o= expression. Includes setuid, setgid and sticky bits.', 'Calculate', '2750'],
  sql: ['SQL formatter', 'Reformat PostgreSQL queries for reading. Only whitespace changes. This tool never executes or validates your query.', 'Format SQL', "select status, count(*) from orders where created_at > now() - interval '1 day' group by status order by count(*) desc;"],
  explain: ['PostgreSQL plan visualizer', 'Paste EXPLAIN (FORMAT JSON) to compare plan nodes. Bars show inclusive time across loops, or estimated cost when timing is absent.', 'Draw plan', JSON.stringify([{
    Plan:{'Node Type':'Limit','Total Cost':7.5,'Plan Rows':5,Plans:[{'Node Type':'Index Scan','Relation Name':'orders','Index Name':'recent_orders','Plan Rows':52,'Total Cost':18}]}
  }],null,2)],
  json: ['JSON & YAML formatter', 'Paste one object or array and choose an output format. Comments are dropped. YAML aliases and anchors are unsupported.', 'Format', 'service: api\nports: [3000, 3001]\nhealthy: true']
};
export function structured(type, fields) {
  const data = JSON.stringify({ '@context':'https://schema.org', '@type':type, ...fields }).replaceAll('<','\\u003c');
  return `<script type="application/ld+json">${data}</script>`;
}
export function buildResources({site, app, esc, renderLayout, writeOut, renderProductAction}) {
  const urls = [];
  const inline = s => esc(s).replace(/`([^`\n]+)`/g,'<code>$1</code>');
  const product = '/apps/ai-server/';
  const origin = site.brand.domain;
  const page = (route, title, description, markup, schema, label) => {
    const crumbs = `<div class="ssh-crumb mono"><a href="${product}">Lesstk SSH</a><span>/</span>${route==='/ssh/'?'Guides &amp; tools':`<a href="/ssh/">Guides &amp; tools</a><span>/</span>${esc(label)}`}</div>`;
    const html = renderLayout({
      site, currentPath:'/ssh/', canonicalPath:route, title:title+' — Lesstk SSH', description,
      ssh:true, schema, preview:app.preview,
      body:`<main class="ssh container">${crumbs}${markup}</main>`
    });
    writeOut(route.slice(1)+'index.html', html);
    urls.push(origin+route);
  };
  const download = `<aside class="ssh-promo"><img width="54" height="54" src="${esc(app.icon.src)}" alt=""><div><h2><a href="${product}">Lesstk SSH ↗</a></h2><p>Two hosts free on Mac, iPhone and iPad. Listed as AI Server.</p></div>${renderProductAction(app)}</aside>`;
  const list = items => `<ul class="ssh-index">${items.map(([href,title],i)=>`<li><a href="${esc(href)}"><span class="mono">${String(i+1).padStart(2,'0')}</span>${esc(title)}<span aria-hidden="true">↗</span></a></li>`).join('')}</ul>`;
  const toolLinks = Object.entries(tools).map(([key,[name]])=>['/tools/'+key+'/',name]);
  const guideLinks = guides.map(g=>['/'+g.slug+'/',g.title]);
  const summary = 'Six browser tools and eight practical guides for checking Linux hosts, reading Docker logs and working with SSH on a Mac.';
  page('/ssh/', 'SSH guides and free developer tools', summary, `
    <header class="ssh-title"><h1>Check your server.<br><em>One question at a time.</em></h1>
    <p>Start with a command, an error or a log. All six tools process your input in this tab.</p></header>
    <div class="ssh-pair"><section><h2>Browser tools <small>06</small></h2>${list(toolLinks)}</section>
    <section><h2>Field guides <small>08</small></h2>${list(guideLinks)}</section></div>${download}`,
    structured('CollectionPage',{name:'SSH guides and free developer tools',description:summary,url:origin+'/ssh/'}));
  for (const [idx,guide] of guides.entries()) {
    const {slug,title,description,intro,sections,sources,faq,related,tool} = guide;
    if(!/^[a-z0-9-]+$/.test(slug) || !tools[tool] || !sources.every(s=>s.url.startsWith('https://'))) throw Error('Invalid guide '+slug);
    const route = '/'+slug+'/';
    const references = sources.map(s=>`<a href="${esc(s.url)}" rel="noreferrer">${esc(s.label)} ↗</a>`).join('');
    const section = ({heading,body,code})=>`<section><h2>${esc(heading)}</h2><p>${inline(body)}</p>${code?`<pre tabindex="0"><code>${esc(code)}</code></pre>`:''}</section>`;
    const relatedGuides = related.map(key=>guideLinks.find(([path])=>path==='/'+key+'/'));
    page(route,title,description,`<article class="ssh-reading">
      <header class="ssh-title"><h1>${esc(title)}</h1><p>${inline(intro)}</p></header>
      <div>${sections.map(section).join('')}
      <div class="ssh-faq">${faq.map(q=>`<h3>${inline(q.question)}</h3><p>${inline(q.answer)}</p>`).join('')}</div></div>
      <aside class="ssh-rail"><h2 class="mono">Try in your browser</h2>
        <a class="ssh-tool-link" href="/tools/${tool}/">${esc(tools[tool][0])} ↗</a>
        <h2 class="mono">Further reading</h2>${references}
      </aside></article>${download}<h2>Keep reading</h2>${list(relatedGuides)}`,
      structured('Article',{headline:title,description,mainEntityOfPage:origin+route,author:{'@type':'Organization',name:'lesstk',url:origin},citation:sources.map(s=>s.url)})+
      structured('FAQPage',{mainEntity:faq.map(({question,answer})=>({'@type':'Question',name:question,acceptedAnswer:{'@type':'Answer',text:answer}}))}),
      'Guide '+String(idx+1).padStart(2,'0'));
  }
  for (const [key,[name,desc,action,example]] of Object.entries(tools)) {
    const route='/tools/'+key+'/';
    const max = {cron:512,chmod:128}[key] || 100000;
    const related = guides.filter(g=>g.tool===key || (key==='explain' && g.slug==='postgres-lock-wait'));
    page(route, name, desc, `<header class="ssh-title ssh-compact"><h1>${esc(name)}</h1><p>${esc(desc)}</p></header>
      <form class="ssh-desk" data-tool="${key}" autocomplete="off" onsubmit="return false">
        <div class="ssh-editor">
          <div class="ssh-bar"><label class="mono" for="input">Input</label><button id="sample" type="button">Example</button><button id="clear" type="button">Clear</button></div>
          <textarea id="input" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" maxlength="${max}">${esc(example)}</textarea>
          <div class="ssh-run">${key==='json'?'<select id="format" aria-label="Output format"><option value="json">JSON</option><option value="yaml">YAML</option></select>':''}
          <button type="submit" class="btn" id="run" disabled>${esc(action)} <span class="arr" aria-hidden="true">→</span></button></div>
        </div><div class="ssh-result">
          <div class="ssh-bar"><label class="mono" for="output">Result</label><span id="notice" role="status"></span><button id="copy" type="button" disabled>Copy</button></div>
          <textarea id="output" readonly spellcheck="false" wrap="off" aria-label="Result"></textarea>
        </div>
      </form><noscript>Enable JavaScript to run the tool locally.</noscript>
      <p class="ssh-note">Your input stays in this tab. Use a redacted sample and remove secrets before pasting. <a href="/privacy/">Site privacy ↗</a></p>
      <script type="module" src="/ssh-tools.mjs"></script>
      <h2>Related guides</h2>${list(related.map(g=>['/'+g.slug+'/',g.title]))}${download}`,
      structured('WebApplication',{name,description:desc,url:origin+route,applicationCategory:'DeveloperApplication',operatingSystem:'Web',offers:{'@type':'Offer',price:0,priceCurrency:'USD'}}),
      'Browser tool');
  }
  return urls;
}

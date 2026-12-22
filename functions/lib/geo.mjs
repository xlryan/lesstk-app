// Check a single public resource. Never pass the incoming request, headers,
// cookies, query string or an unchecked Location to outbound fetch().
export const agents = ['OAI-SearchBot','PerplexityBot','Claude-SearchBot','Googlebot','Bingbot'];
const checker = 'LesstkGeoBot';
// Expose only our own error categories and the HTTP status, never an
// upstream error body, response headers or an exception's raw message.
export class AuditError extends Error {
  constructor(code,httpStatus) {
    super(code);
    this.httpStatus=httpStatus;
  }
}
const failure = (code,status) => { throw new AuditError(code,status); };

export function target(input) {
  if (typeof input !== 'string' || input.length > 2048) failure('invalid');
  const raw = input.trim();
  if (!raw || /[\s\\]/.test(raw) || raw.startsWith('/') || /^(?!https?:)[a-z]+:/i.test(raw)) failure('invalid');
  let url;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://'+raw); } catch { failure('invalid'); }
  const host = url.hostname;
  if (url.username || url.password || url.port || host.length > 253 || !host.includes('.') ||
      !host.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      /\.(?:\d+|localhost|local|internal|intranet|lan|home|arpa|test|invalid|example|onion)$/i.test(host)) failure('invalid');
  url.protocol = 'https:';
  url.search = url.hash = '';
  if (url.href.length > 2048) failure('invalid');
  return url;
}

// Group consecutive user agents, merge repeated groups and fall back to *.
// Match paths, not regexes supplied by another site.
export function robots(text) {
  const groups = [];
  let group, sitemap;
  for (const line of text.split(/[\r\n]+/)) {
    const [key,value] = line.split('#',1)[0].split(/:(.*)/s,2).map(x=>x.trim());
    if (!value) {
      if (group && /^(allow|disallow)$/i.test(key)) group=null;
      continue;
    }
    switch (key.toLowerCase()) {
      case 'sitemap': sitemap ||= value; break;
      case 'user-agent':
        if (!group || group.rules.length) groups.push(group={names:[],rules:[]});
        group.names.push(value.toLowerCase());
        break;
      case 'allow': case 'disallow':
        if (group && value.startsWith('/')) group.rules.push({path:value,allow:key.toLowerCase()==='allow'});
    }
  }
  return {groups,sitemap};
}

const normalize = value => encodeURI(value).replace(/%25([0-9a-f]{2})/gi,(_,hex)=>{
  const char = String.fromCharCode(parseInt(hex,16));
  return /[a-z0-9_.~-]/i.test(char) ? char : '%'+hex.toUpperCase();
});

function matches(pattern,path) {
  const exact = pattern.endsWith('$');
  const parts = normalize(exact ? pattern.slice(0,-1) : pattern).split('*');
  if (!path.startsWith(parts[0])) return false;
  let pos = parts[0].length;
  for (let i=1;i<parts.length;i++) {
    const part = parts[i];
    const offset = exact && i===parts.length-1 ? path.length-part.length : path.indexOf(part,pos);
    if (offset<pos || !path.startsWith(part,offset)) return false;
    pos = offset+part.length;
  }
  return !exact || pos===path.length;
}

export function policy({groups},agent,path) {
  const name = groups.some(g=>g.names.includes(agent.toLowerCase())) ? agent.toLowerCase() : '*';
  const normalized = normalize(path);
  let best;
  for (const group of groups) {
    if (!group.names.includes(name)) continue;
    for (const rule of group.rules) {
      if (best && (rule.path.length < best.path.length || (rule.path.length===best.path.length && !rule.allow))) continue;
      if (matches(rule.path,normalized)) best = rule;
    }
  }
  return {allowed:best?.allow ?? true, evidence:best ?
    name+' / '+(best.allow?'Allow':'Disallow')+': '+best.path.slice(0,130) : ''};
}

const compact = s => s.replace(/\s+/g,' ').trim().slice(0,220);
const entities = {quot:'"',apos:"'",amp:'&',lt:'<',gt:'>',nbsp:' '};
function decode(s) {
  return compact(s.replace(/&(amp|quot|apos|lt|gt|nbsp|#\d{1,7}|#x[a-f0-9]{1,6});/gi,(raw,key)=>{
    if (key[0]!=='#') return entities[key.toLowerCase()];
    const n = Number(key.slice(1).replace(/^x/i,'0x'));
    return n>0 && n<=0x10ffff ? String.fromCodePoint(n) : raw;
  }));
}

// Use the Workers HTML tokenizer. Only return short plain text observations,
// never the remote markup, scripts, full document or response headers.
export async function inspect(html) {
  const data = {h1:[],h2:[],p:[],title:[],canonical:[],description:[],directives:[],types:[],badJson:0};
  const parser = new HTMLRewriter();
  // Prefer article/main content over repeated menus. Ignore decorative SVG
  // titles, templates and scripts even when embedded inside a paragraph.
  const primary = {h2:[],p:[]};
  // Remove whole subtrees before collecting text. HTMLRewriter still
  // calls descendant handlers for removed elements in the same pass.
  const clean = new HTMLRewriter()
    .on('nav,footer,aside,svg,template,style,noscript,[hidden],script:not([type="application/ld+json" i])',
      {element(el){ el.remove(); }})
    .transform(new Response(html,{headers:{'content-type':'text/html;charset=utf-8'}}));
  function collect(selector,list) {
    let i=-1;
    parser.on(selector,{
      element() {
        i=list.length>=40 ? -1 : list.push('')-1;
      },
      text(chunk) {
        if (i>=0 && list[i].length<800) list[i]+=chunk.text.slice(0,800);
      }
    });
  }
  for (const key of ['title','h1','h2','p']) collect(key,data[key]);
  for (const key of ['h2','p']) collect('main '+key+',article '+key+', [role="main"] '+key,primary[key]);
  let json = '';
  parser.on('html',{element(el){ data.lang=compact(el.getAttribute('lang')||''); }})
    .on('meta',{element(el) {
      const key = el.getAttribute('name')?.toLowerCase();
      const value = el.getAttribute('content')?.trim();
      if (key==='description' && value && data.description.length<2) data.description.push(decode(value));
      if (value && (key==='robots' || agents.some(a=>a.toLowerCase()===key)) && data.directives.length<50) {
        data.directives.push((key==='robots'?'':key+': ')+compact(value));
      }
    }})
    .on('link[rel]',{element(el) {
      if (el.getAttribute('rel').toLowerCase().split(/\s+/).includes('canonical') && data.canonical.length<2) {
        data.canonical.push((el.getAttribute('href')||'').trim());
      }
    }})
    .on('script[type="application/ld+json" i]',{
      element(el) {
        json = '';
        el.onEndTag(()=>{
          try {
            const parsed = JSON.parse(json);
            const nodes = Array.isArray(parsed) ? parsed : [parsed];
            for (const item of nodes) {
              for (const obj of [item,...(Array.isArray(item?.['@graph']) ? item['@graph'] : [])]) {
                for (const type of [obj?.['@type']].flat()) {
                  if (typeof type==='string' && type.trim() && data.types.length<12 && !data.types.includes(type)) {
                    data.types.push(compact(type));
                  }
                }
              }
            }
          } catch { data.badJson++; }
        });
      },
      text(chunk) { json+=chunk.text; }
    });
  await parser.transform(clean).arrayBuffer();
  for (const key of ['title','h1','h2','p']) {
    const preferred=primary[key]?.map(decode).filter(Boolean);
    data[key]=preferred?.length ? preferred : data[key].map(decode).filter(Boolean);
  }
  return data;
}

export function report(url,rules,page,header,map) {
  const rows = [];
  const add = (key,ok,evidence='',note='') => rows.push({key,ok,evidence:compact(evidence),note});
  for (const agent of agents) {
    const {allowed,evidence} = policy(rules,agent,url.pathname);
    add(agent,allowed,evidence,evidence?'':'noBlock');
  }
  const directives = [...page.directives,header || ''];
  const restriction = regex => directives.find(value=>regex.test(value)) || '';
  const indexing = restriction(/\b(noindex|none)\b/i);
  const snippets = restriction(/\bnosnippet\b|\bmax-snippet\s*:\s*0\b/i);
  add('index',!indexing,indexing,indexing?'':'noBlock');
  add('snippet',!snippets,snippets,snippets?'':'noBlock');
  let canonical;
  try { if (page.canonical[0]) canonical = new URL(page.canonical[0],url); } catch {}
  if (canonical && (canonical.search || canonical.hash)) {
    // Show that an omitted component differs without returning its contents.
    canonical.search=canonical.search?'?...':'';
    canonical.hash=canonical.hash?'#...':'';
  }
  add('canonical',page.canonical.length===1 && canonical?.href===url.href,
    canonical && /^https?:$/.test(canonical.protocol) ? canonical.origin+canonical.pathname+canonical.search+canonical.hash : '',
    page.canonical.length>1?'multiple':'');
  add('title',page.title.length===1,page.title[0],page.title.length>1?'multiple':'');
  add('description',page.description.length===1,page.description[0],page.description.length>1?'multiple':'');
  add('lang',!!page.lang,page.lang);
  add('heading',page.h1.length===1,page.h1[0],page.h1.length>1?'multiple':'');
  add('sections',page.h2.length>0,page.h2.slice(0,3).join(' · '));
  const excerpt = page.p.find(p=>[...p].length>=40) || page.p[0] || '';
  add('paragraph',[...excerpt].length>=40,excerpt);
  add('schema',!!page.types.length && !page.badJson,page.types.join(' · '),page.badJson?'broken':'');
  add('sitemap',map.ok,map.path,map.note);
  return {url:url.href, checkedAt:new Date().toISOString(),rows};
}

async function read(response,limit) {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '', size = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) return text+decoder.decode();
    size+=value.byteLength;
    if (size>limit) { await reader.cancel(); failure('large'); }
    text+=decoder.decode(value,{stream:true});
  }
}

async function get(url,signal,send) {
  const options = {redirect:'manual',signal,headers:{
    'User-Agent':checker+'/1.0 (+https://lesstk.app/geo/)',
    'Accept':'text/html,application/xhtml+xml,application/xml,text/plain;q=0.9'
  }};
  // Retry only a transport failure. Never repeat a denial or HTTP error.
  try { return await send(url.href,options); }
  catch (err) {
    if (signal?.aborted) throw err;
    await new Promise(resolve=>setTimeout(resolve,350));
    if (signal?.aborted) throw err;
    return send(url.href,options);
  }
}

function redirect(response,url,root) {
  const location = response.headers.get('location');
  if (!location || ![301,302,303,307,308].includes(response.status)) return;
  const next = new URL(location,url);
  if (next.protocol!=='https:' || next.hostname.replace(/^www\./,'')!==root ||
      next.search || next.hash) failure('redirect');
  return target(next.href);
}

async function readRules(url,signal,send) {
  let current = new URL('/robots.txt',url);
  for (let i=0;i<3;i++) {
    const response = await get(current,signal,send);
    const next = redirect(response,current,url.hostname.replace(/^www\./,''));
    if (next) { await response.body?.cancel(); current=next; continue; }
    if ([404,410].includes(response.status)) return robots('');
    if (!response.ok) failure('rulesUnavailable',response.status);
    const text = await read(response,512000);
    if (/^\s*</.test(text)) failure('rulesHtml');
    return robots(text);
  }
  failure('redirect');
}

async function sitemap(url,rules,signal,send) {
  const unknown = {ok:null,path:'',note:'unverified'};
  try {
    const map = new URL(rules.sitemap || '/sitemap.xml',url);
    if (map.origin!==url.origin || map.search || map.hash || map.username || map.password ||
        !policy(rules,checker,map.pathname).allowed) return unknown;
    const response = await get(target(map.href),signal,send);
    const path = map.pathname;
    if ([404,410].includes(response.status)) return {ok:false,path,note:'missing'};
    if (!response.ok) return unknown;
    const xml = await read(response,1024*1024);
    if (/<sitemapindex[\s>]/i.test(xml)) return {ok:null,path,note:'mapIndex'};
    if (!/<urlset[\s>]/i.test(xml)) return {ok:false,path,note:'broken'};
    let ok=false;
    for (const [,loc] of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
      if (loc.replaceAll('&amp;','&')===url.href) { ok=true; break; }
    }
    return {ok,path,note:ok?'included':'absent'};
  } catch { return unknown; }
}

export async function audit(input,signal,send=fetch,parse=inspect) {
  let url = target(input), rules, origin;
  const root = url.hostname.replace(/^www\./,'');
  for (let i=0;i<4;i++) {
    if (url.origin!==origin) {
      try { rules=await readRules(url,signal,send); }
      catch (err) {
        if (err instanceof AuditError) throw err;
        failure('rulesUnavailable');
      }
      origin=url.origin;
    }
    if (!policy(rules,checker,url.pathname).allowed) failure('denied');
    const response = await get(url,signal,send).catch(()=>failure('pageUnavailable'));
    const next = redirect(response,url,root);
    if (next) { await response.body?.cancel(); url=next; continue; }
    if (!response.ok) failure('pageUnavailable',response.status);
    if (!/^(text\/html|application\/xhtml\+xml)\b/i.test(response.headers.get('content-type')||'')) failure('notHtml');
    const html = await read(response,1536*1024).catch(err=>{
      if (err instanceof AuditError) throw err;
      failure('pageUnavailable');
    });
    if (!html.trim()) failure('pageUnavailable',response.status);
    let page;
    try { page = await parse(html); } catch { failure('parseFailed'); }
    const map = await sitemap(url,rules,signal,send);
    return report(url,rules,page,response.headers.get('x-robots-tag'),map);
  }
  failure('redirect');
}

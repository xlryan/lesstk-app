const form = document.querySelector('#geo-form');
const input = form.querySelector('input');
const demo = document.querySelector('#geo-demo');
const result = document.querySelector('#geo-result');
const status = document.querySelector('#geo-status');
const t = JSON.parse(document.querySelector('#geo-strings').textContent);
const lang = document.documentElement.lang;
const labels = {
  'OAI-SearchBot':'ChatGPT · OAI-SearchBot',canonical:'Canonical', title:'Title', description:'Meta description', lang:'HTML lang', schema:'JSON-LD'};
const states = ['warn','unknown','pass'];
const state = row => row.ok===null?'unknown':row.ok?'pass':'warn';
const format = date => new Date(date).toLocaleString(lang);

function element(parent,tag,text,css) {
  const el = document.createElement(tag);
  if (css) el.className=css;
  if (text) el.textContent=text;
  parent.append(el);
  return el;
}
function action(parent,text,fn,primary=false) {
  const button=element(parent,'button',text,primary?'btn':'btn ghost');
  button.type='button';
  button.addEventListener('click',fn);
  return button;
}
function download(url,lines) {
  const blob = new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='lesstk-geo-'+new URL(url).hostname+'.txt';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function render({rows,url,checkedAt}) {
  result.replaceChildren();
  const sheet = element(result,'article','','geo-sheet');
  const header = element(sheet,'header');
  const info = element(header,'div');
  element(info,'h2',t.report);
  element(info,'p',url,'geo-address');
  element(info,'time',format(checkedAt)).dateTime=checkedAt;
  const counts = element(header,'div','','geo-count');
  const lines=['lesstk.app/geo · '+t.report,url,format(checkedAt),''];
  for (const key of ['pass','warn','unknown']) {
    const count=rows.filter(row=>state(row)===key).length;
    const label = element(counts,'span');
    element(label,'strong',String(count));
    label.append(t[key]);
    lines.push(t[key]+' '+count);
  }
  rows.sort((a,b)=>states.indexOf(state(a))-states.indexOf(state(b)));
  const track = element(sheet,'div','','geo-track');
  track.setAttribute('aria-hidden','true');
  for (const row of rows) element(track,'i','',state(row));
  element(sheet,'p',t.limitation,'geo-caption');
  lines.push('',t.scope,t.limitation);
  const controls=element(sheet,'div','','geo-actions');
  action(controls,t.print,()=>window.print(),true);
  action(controls,t.download,()=>download(url,lines));
  const comparison=element(sheet,'p','','geo-comparison');
  comparison.setAttribute('role','status');
  const storageKey='lesstk.geo.v1:'+url;
  let saved;
  try { saved=JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const snapshot = {checkedAt, states:Object.fromEntries(rows.map(row=>[row.key,state(row)]))};
  const marks=[];
  function compare() {
    comparison.textContent=saved?.states ? t.since+' '+format(saved.checkedAt) : '';
    remove.hidden=!saved;
    for (const [row,mark] of marks) {
      const previous=saved?.states?.[row.key];
      mark.textContent=states.includes(previous) && previous!==state(row)
        ? t.changed+' · '+t[previous]+' → '+t[state(row)] : '';
    }
  }
  function update(replace) {
    try {
      if (replace) localStorage.setItem(storageKey,JSON.stringify(snapshot));
      else localStorage.removeItem(storageKey);
      saved=replace?snapshot:null;
      compare();
    } catch { comparison.textContent=t.unavailable; }
  }
  action(controls,t.save,()=>update(true));
  const remove=action(controls,t.remove,()=>update(false));
  const list=element(sheet,'ul','','geo-list');
  for (const row of rows) {
    const {key,note,evidence}=row;
    const label=t[key] || labels[key] || key;
    const fixKey=key==='index' || key==='snippet'?'directiveFix':key+'Fix';
    const fix=row.ok===true?'':(t[fixKey] || t.botFix);
    const rule = t[fixKey] ? '' : 'robots.txt';
    const details=[rule,evidence,note==='unverified'?t.unknown:t[note]].filter(Boolean).join(' · ')||t.missing;
    const item=element(list,'li','','geo-row');
    const heading=element(item,'h3',label);
    marks.push([row,element(heading,'small')]);
    const body=element(item,'div');
    element(body,'p',details);
    if (fix) element(body,'p',fix);
    element(item,'span',t[state(row)],state(row));
    lines.push('',label+' · '+t[state(row)],details);
    if (fix) lines.push(fix);
  }
  compare();
  result.hidden=false;
  result.focus({preventScroll:true});
  result.scrollIntoView({block:'start'});
}

function enable(ready) {
  for (const button of form.querySelectorAll('button')) button.disabled=!ready;
  input.readOnly=!ready;
  form.setAttribute('aria-busy',String(!ready));
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if (input.readOnly) return;
  result.hidden=true;
  result.replaceChildren();
  status.removeAttribute('data-error');
  status.textContent=t.loading;
  enable(false);
  let message=t.unreadable;
  try {
    // Remove query and fragment locally. Do not put input into the page URL.
    const raw=input.value.trim().split(/[?#]/,1)[0];
    let url;
    try {
      if (!raw || raw.startsWith('/') || /[\s\\]/.test(raw) || /^(?!https?:)[a-z]+:/i.test(raw)) throw Error();
      url=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);
      if (url.username || url.password || url.port || !url.hostname.includes('.')) throw Error();
      url.protocol='https:';
    } catch { message=t.invalid; throw Error(); }
    input.value=url.href;
    const response=await fetch('/api/geo',{method:'POST',credentials:'omit',referrerPolicy:'origin',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({url:url.href}),signal:AbortSignal.timeout(22000)});
    const data=await response.json();
    if (!response.ok) {
      const code=Number.isInteger(data.httpStatus) ? ' (HTTP '+data.httpStatus+')' : '';
      message=(t[data.error]||message)+code;
      throw Error();
    }
    status.textContent='';
    render(data);
  } catch {
    status.textContent=message;
    status.setAttribute('data-error','');
  } finally { enable(true); }
});
demo.addEventListener('click',()=>{input.value='https://lesstk.app/';form.requestSubmit();});
enable(true);

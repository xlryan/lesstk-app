// Check the public lesstk homepages through the same endpoint visitors use.
// --local only changes the checker, all page observations are from production.
import { locales } from './messages.mjs';
import { agents } from '../functions/lib/geo.mjs';

const origin=process.argv.includes('--local')?'http://127.0.0.1:8793':'https://lesstk.app';
const keys=[...agents,'index','snippet','canonical','title','description','lang','heading','sections','paragraph','schema','sitemap'];
for (const lang of Object.keys(locales)) {
  const url='https://lesstk.app/'+(lang==='en'?'':lang.toLowerCase()+'/');
  try {
    const response=await fetch(origin+'/api/geo',{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({url}),
      signal:AbortSignal.timeout(22000)});
    const result=await response.json();
    if (!response.ok) throw Error('HTTP '+response.status+' '+(result.error||''));
    if (result.url!==url || result.rows.find(r=>r.key==='lang')?.evidence!==lang) throw Error('Wrong page or language');
    const issues=keys.filter(key=>result.rows.find(row=>row.key===key)?.ok!==true);
    console.log(url,keys.length-issues.length+'/'+keys.length,issues.join(', ')||'OK');
    if (issues.length) process.exitCode=1;
  } catch (err) {
    console.error(url,err.message);
    process.exitCode=1;
  }
}

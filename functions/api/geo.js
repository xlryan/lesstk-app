import { AuditError, audit, target } from '../lib/geo.mjs';

// A short, per-isolate burst guard. A zone rate limiting rule is needed for
// global enforcement. No persistence or analytics for submitted URLs.
const bursts = new Map();
function busy(key) {
  const now = Date.now();
  if (bursts.size>=2048) for (const [k,b] of bursts) if (b.end<=now) bursts.delete(k);
  let bucket = bursts.get(key);
  if (!bucket || bucket.end<=now) {
    if (bursts.size>=2048) return true;
    bursts.set(key,bucket={end:now+60000,count:0});
  }
  return ++bucket.count>10;
}

export async function onRequest({request,env}) {
  const {origin,hostname} = new URL(request.url);
  const reply = (body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  const error = (code,status=400)=>reply({error:code},status);
  if (request.method!=='POST') return error('invalid',405);
  // Only the dedicated preview has a public-only network binding.
  // Plain Wrangler dev also permits private destinations, so restrict that path.
  const local = ['localhost','127.0.0.1'].includes(hostname);
  if ((!local && !['https://lesstk.app','https://www.lesstk.app'].includes(origin)) ||
      request.headers.get('origin')!==origin ||
      ![null,'same-origin'].includes(request.headers.get('sec-fetch-site'))) return error('invalid',403);
  const size = Number(request.headers.get('content-length'));
  if (request.headers.get('content-type')!=='application/json' || !(size>0 && size<=4096)) return error('invalid');
  if (busy(request.headers.get('cf-connecting-ip')||'local')) return error('busy',429);
  const body = await request.json().catch(()=>null);
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),18000);
  try {
    const url = target(body?.url);
    if (local && !env.PUBLIC_WEB && !['lesstk.app','example.com'].includes(url.hostname.replace(/^www\./,''))) {
      return error('localOnly',403);
    }
    const send = local && env.PUBLIC_WEB ? env.PUBLIC_WEB.fetch.bind(env.PUBLIC_WEB) : fetch;
    return reply(await audit(url.href,controller.signal,send));
  } catch (err) {
    if (controller.signal.aborted) return error('timeout',504);
    if (!(err instanceof AuditError)) return error('unreadable',422);
    return reply({error:err.message,httpStatus:err.httpStatus},err.message==='invalid'?400:422);
  } finally { clearTimeout(timer); }
}

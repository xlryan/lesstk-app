import { onRequest } from '../functions/api/geo.js';

const types = {
  html:'text/html', css:'text/css', js:'text/javascript', mjs:'text/javascript',
  png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',
  mp4:'video/mp4',json:'application/json',txt:'text/plain',xml:'application/xml'
};

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if (!['127.0.0.1','localhost'].includes(url.hostname)) return new Response(null,{status:403});
    if (url.pathname==='/api/geo') return onRequest({request,env});
    if (request.method!=='GET' && request.method!=='HEAD') return new Response(null,{status:405});
    if (url.pathname.endsWith('/')) url.pathname+='index.html';
    const type=types[url.pathname.split('.').at(-1)];
    if (!type) return new Response(null,{status:404});
    url.search='';
    const asset=await env.ASSETS.fetch(url);
    return new Response(request.method==='GET'?asset.body:null,{
      status:asset.status,headers:{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff'}
    });
  }
};

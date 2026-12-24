import { readFileSync } from 'node:fs';
// Artwork is drawn on a 480-unit artboard. Coordinates are independent of the export format.
const paper='#fffdf5', ink='#17191c', orange='#ff4a1c', gold='#ffbc3b', teal='#04645c';
export const palette = {
  lesstk:['#f3f0e9',orange], 'ai-server':['#e6eff2','#14818b'], quaver:['#e3f1e7',teal],
  mood:['#f3e9fa','#8650be'], storycards:['#fff0d4','#bb5529'], pick:['#f7eade',orange],
  squeeze:['#ffebdf','#d54624'], paper:['#e9edff','#3a56bb'], 'tidy-sense':['#dcf2ea','#087a69'],
  tendea:['#e3f2ec','#0f6e56'], easyread:['#e8eef8','#2850a7']
};
const rect=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const dot=(cx,cy,r,c)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
const line=(d,color,width=8)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const path=(d,c)=>`<path d="${d}" fill="${c}"/>`;
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const tilt=(deg,s,x=240,y=240)=>`<g transform="rotate(${deg} ${x} ${y})">${s}</g>`;
const mark=(text,x,y,size,fill)=>`<text x="${x}" y="${y}" font-family="Menlo,monospace" font-weight="bold" font-size="${size}" fill="${fill}">${text}</text>`;
function sheet(x,y,color) {
  return rect(x,y,245,310,15,color)+repeat(5,i=>rect(x+28,y+44+i*32,i===4?102:185,10,5,'#b6c3d9'));
}
const terminal=(x,y,shade)=>rect(x,y,308,223,19,shade)+repeat(3,i=>dot(x+24+i*20,y+24,6,[orange,gold,'#7bd6ad'][i]))+line(`M${x+33} ${y+76} l24 22 -24 22`,paper,12)+rect(x+80,y+111,53,10,1,'#8be3cf');
function picture(c,sun) {
  return rect(82,98,319,289,12,paper)+rect(98,114,287,222,2,c)+dot(285,171,40,sun)+path('M98 280L193 165 320 336H98Z',teal)+path('M155 336L300 207 385 297V336Z',ink)+rect(112,354,68,9,4,ink);
}
function subject(key,a) {
  switch(key) {
    case 'quaver':
      return path('M104 395L188 70Q192 55 211 55H268Q288 55 292 70L376 395Z',teal)+
        path('M154 361L213 88H267L326 361Z',paper)+repeat(12,i=>rect(221-i*3,105+i*19,38+i*6,3,1,'#859b8e'))+
        rect(95,377,290,36,8,ink)+tilt(27,rect(233,19,14,342,6,ink)+rect(204,99,72,50,8,orange)+rect(214,120,52,6,3,paper),240,339)+
        dot(240,339,21,gold)+dot(240,339,10,ink)+line('M338 65Q391 92 410 156',orange,7)+line('M360 41Q416 68 438 132',orange,4);
    case 'mood':
      return repeat(4,i=>tilt(-18+i*12,dot(169+i*47,132+i*52,103,['#a588e9','#f58261','#f8c846','#9872e3'][i])+
        dot(144+i*47,114+i*52,8,ink)+dot(194+i*47,114+i*52,8,ink)+line(`M${137+i*47} ${151+i*52}q32 ${i*17-16} 64 0`,ink,7),169+i*47,132+i*52));
    case 'pick':
      return tilt(-18,picture(gold,paper))+tilt(-5,picture('#d6eff2',gold))+tilt(9,picture('#ffc09c',orange))+dot(357,359,54,teal)+line('M332 359l18 18 34 -37',paper,11);
    case 'paper':
      return tilt(-15,sheet(100,80,'#8198dd'))+tilt(10,sheet(126,78,paper)+rect(149,148,194,21,4,ink)+line('M155 339q87 -127 43 -45t37 19q16 -36 14 0l62 -14',a,6))+
      tilt(41,rect(346,110,30,211,5,orange)+path('M346 321h30l-15 49Z',ink)+rect(346,143,30,12,0,paper),361,215);
    case 'squeeze':
      return readFileSync(new URL('../content/assets/squeeze/mark.svg', import.meta.url), 'utf8')
        .replace('width="1000" height="1000"', 'width="480" height="480"');
    case 'tidy-sense':
      return tilt(-6,path('M52 131Q52 112 74 112H190L220 147H418V384H52Z',teal)+
        tilt(-8,sheet(109,61,paper))+tilt(9,sheet(135,94,'#f7e6bb'))+
        path('M40 210Q36 194 60 194H424Q448 194 444 219L413 397H69Z','#35bca0')+rect(100,232,108,21,5,paper)+dot(348,344,66,teal)+line('M318 343l22 23 39 -43',paper,12));
    case 'storycards':
      return tilt(-6,dot(146,122,57,'#9a542e')+dot(334,122,57,'#9a542e')+dot(240,203,130,'#c97d42')+
        dot(197,181,10,ink)+dot(283,181,10,ink)+dot(240,234,48,'#ffda9d')+dot(240,215,15,ink)+line('M220 244Q240 263 260 244',ink,6)+
        path('M77 274H403V413H77Z','#dd7435')+path('M77 274L34 331H193L240 274L286 331H446L403 274Z',gold)+dot(137,269,31,'#ad642e')+dot(343,269,31,'#ad642e'));
    case 'tendea':
      return dot(150,180,38,'#0f6e56')+dot(240,130,40,'#0f6e56')+dot(330,180,38,'#0f6e56')+
        path('M132 292Q132 225 240 225Q348 225 348 292Q348 368 240 375Q132 368 132 292Z','#0f6e56')+
        line('M192 300l26 26 52 -52',paper,16);
    case 'easyread':
      return tilt(-6,sheet(88,78,'#c8d8f2'))+tilt(4,sheet(136,84,paper)+
        rect(164,148,185,22,4,'#d9e5fa')+rect(164,148,120,22,4,'#2850a7')+
        rect(164,196,170,10,5,'#9db3d8')+rect(164,226,150,10,5,'#9db3d8')+
        dot(358,342,56,'#2850a7')+line('M334 342h48M358 318v48',paper,10));
    case 'ai-server':
      return tilt(-10,terminal(56,69,teal))+tilt(6,terminal(129,183,ink)+line('M158 354h46l24 -18 35 36 35 -59 21 41h88','#7de1c6',7));
    case 'privacy':return path('M240 47L402 112V220Q396 353 240 435Q84 353 78 220V112Z',a)+line('M157 232L217 292 330 171',paper,29);
    case 'support':return dot(240,221,171,a)+path('M110 279L78 432 226 371Z',a)+repeat(3,i=>dot(161+i*79,220,21,paper));
    default: {
      const sample={'dev-sweep':'build/',cron:'*/15',json:'{ }',docker:'stdout',sql:'SELECT',explain:'EXPLAIN',chmod:'0755','docker-logs-mac':'logs','homelab-monitoring':'~/', 'linux-server-monitor':'/proc','postgres-lock-wait':'LOCK','redis-client-mac':'Redis','ssh-client-mac':'ssh','ssh-without-subscription':'$0','termius-alternative':'SSH',ssh:'>_'}[key];
      return tilt(-6,rect(52,88,377,305,27,ink)+repeat(3,i=>dot(88+i*26,122,8,[orange,gold,'#8fe6c4'][i]))+mark(sample,83,257,Math.min(115,493/sample.length),'#a2ead7')+repeat(3,i=>rect(89,294+i*20,[210,278,136][i],7,2,'#52737a')));
    }
  }
}
export function art(key,accent) {
  return `<svg viewBox="0 0 480 480" xmlns="http://www.w3.org/2000/svg">${subject(key,accent)}</svg>`;
}

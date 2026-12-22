// Indexed PNG, rendered without system fonts, a browser, network access or a canvas.
import { crc32, deflateSync } from 'node:zlib';

const width = 1200, stride = width + 1;
const paper = 0, ink = 1, signal = 2, grey = 3, line = 4, shadow = 5;
const colors = Buffer.from('f3f0e9141312ff4a1c6b665ecac5bacac2b4', 'hex');

function chunk(type, data = Buffer.alloc(0)) {
  const result = Buffer.alloc(12 + data.length);
  result.writeUInt32BE(data.length);
  result.write(type,4,'ascii');
  data.copy(result,8);
  result.writeUInt32BE(crc32(result.subarray(4,-4)), result.length-4);
  return result;
}

function png(rows,height) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height,4);
  header[8] = 8;
  header[9] = 3;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('PLTE',colors),chunk('IDAT',deflateSync(rows,{level:3})),chunk('IEND')]);
}

// Five-bit rows with a two-row descender. Crop empty columns on narrow glyphs.
const face = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[14,4,4,4,4,4,14],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  a:[0,0,14,1,15,17,15], b:[16,16,30,17,17,17,30], c:[0,0,15,16,16,16,15],
  d:[1,1,15,17,17,17,15], e:[0,0,14,17,31,16,15], f:[3,4,15,4,4,4,4],
  g:[0,0,15,17,17,17,15,1,14], h:[16,16,30,17,17,17,17], i:[4,0,12,4,4,4,14],
  j:[2,0,6,2,2,2,2,18,12], k:[16,16,18,20,24,20,18], l:[8,8,8,8,8,8,6],
  m:[0,0,26,21,21,21,21], n:[0,0,30,17,17,17,17], o:[0,0,14,17,17,17,14],
  p:[0,0,30,17,17,17,30,16,16], q:[0,0,15,17,17,17,15,1,1], r:[0,0,22,25,16,16,16],
  s:[0,0,15,16,14,1,30], t:[4,4,15,4,4,4,3], u:[0,0,17,17,17,17,15],
  v:[0,0,17,17,17,10,4], w:[0,0,17,17,21,21,10], x:[0,0,17,10,4,10,17],
  y:[0,0,17,17,17,17,15,1,14], z:[0,0,31,2,4,8,31],
  0:[14,17,19,21,25,17,14], 1:[4,12,4,4,4,4,14], 2:[14,17,1,2,4,8,31],
  3:[30,1,1,14,1,1,30], 4:[2,6,10,18,31,2,2], 5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14], 7:[31,1,2,4,8,8,8], 8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],
  '-':[0,0,0,15], '.':[0,0,0,0,0,0,4], '/':[1,1,2,4,8,16,16], '_':[0,0,0,0,0,0,31],
  '+':[0,4,4,31,4,4], '&':[12,18,20,8,21,18,13], "'":[4,4], '!':[4,4,4,4,4,0,4],
  ':':[0,0,4,0,0,4], '#':[10,10,31,10,31,10,10], ' ':[]
};
const glyphs = new Map(Object.entries(face).map(([key,rows]) => {
  const pixels = [];
  rows.forEach((bits,y) => {
    for (let x=0;x<5;x++) if (bits & (16>>x)) pixels.push([x,y]);
  });
  const left = Math.min(...pixels.map(([x])=>x));
  return [key, {width:pixels.length ? Math.max(...pixels.map(([x])=>x))-left+1 : 3,
    pixels:pixels.map(([x,y])=>[x-left,y])}];
}));
const measure = value => [...value].reduce((n,ch)=>n + glyphs.get(ch).width + 1,-1);

// Favor spaces and preserve full names. Only split a token that cannot fit
// even alone. Unsupported scripts display the complete, stable URL slug.
function compose(name,slug) {
  const title = [...name].every(ch=>glyphs.has(ch)) ? name : slug;
  const words = title.split(/\s+/);
  for (let scale = 22;scale>=3;scale--) {
    const lines = [];
    let current = '';
    const fits = str => measure(str)*scale <= 666;
    if (scale>7 && words.some(word=>!fits(word))) continue;
    for (const word of words) {
      if (current && !fits(current + ' ' + word)) {
        lines.push(current);
        current = '';
      }
      if (current) current += ' ';
      for (const ch of word) {
        if (!fits(current + ch)) {
          lines.push(current);
          current = '';
        }
        current += ch;
      }
    }
    if (current) lines.push(current);
    if (lines.length && lines.length*10*scale<=275) return {lines,scale};
  }
  throw new Error('Could not lay out Discover card');
}

const categories = {
  developer:'DEVELOPER', server:'SERVER', ai:'LOCAL AI', photo:'PHOTOGRAPHY',
  media:'MEDIA', productivity:'PRODUCTIVITY', discover:'TOOLS', submit:'COMMUNITY', geo:'AI SEARCH'
};

export function cardImage({slug,name,category,lang,height}) {
  if (height!==630 && height!==600) throw new Error('Unsupported Discover card height');
  const rows = Buffer.alloc(stride*height);
  function rect(x,y,w,h,color) {
    let start = y*stride+x+1;
    for(let i=0;i<h;i++,start+=stride) rows.fill(color,start,start+w);
  }
  function type(text,x,y,scale,color=ink) {
    for (const ch of text) {
      const glyph = glyphs.get(ch);
      for (const [dx,dy] of glyph.pixels) rect(x+dx*scale,y+dy*scale,scale,scale,color);
      x += (glyph.width+1)*scale;
    }
    return x;
  }
  function tile(x,y,s,r,c) {
    rect(x+r,y,s-2*r,s,c);
    rect(x,y+r,s,s-2*r,c);
    const inset = Math.floor(r/3);
    rect(x+inset,y+inset,s-2*inset,s-2*inset,c);
  }

  // Masthead.
  tile(64,45,48,10,ink);
  rect(75,67,26,4,paper);
  rect(95,76,8,8,signal);
  const end = type('lesstk',128,51,5);
  rect(end+3,78,8,8,signal);
  const edition = (category==='geo' ? 'TOOLS / ' : 'DISCOVER / ') + lang.toUpperCase();
  type(edition,1136-measure(edition)*3,59,3,grey);
  rect(64,125,1072,2,line);

  const mid = height/2;
  const {lines,scale} = compose(name,slug);
  const painted = lines.flatMap((text,i) => [...text].flatMap(ch =>
    glyphs.get(ch).pixels.map(([,row])=>row+i*10)));
  const top = mid - Math.floor((Math.min(...painted) + Math.max(...painted) + 1)*scale/2);
  lines.forEach((text,i)=>type(text,64,top+i*10*scale,scale));
  // A small stack of index cards, with a distinct cut-paper symbol per topic.
  const x=806, y=mid-160;
  tile(x+32,y+32,288,30,shadow);
  tile(x+16,y+16,288,30,signal);
  tile(x,y,288,30,ink);
  const pixel = (i,j,w=1,h=1,c=paper)=>rect(x+44+10*i,y+44+10*j,10*w,10*h,c);
  if (category==='developer') {
    for (let i=0;i<5;i++) {
      for (const k of [i,8-i]) {
        pixel(4-i,k+5,2,2);
        pixel(14+i,k+5,2,2);
      }
    }
    for(let i=0;i<16;i++) pixel(11-Math.floor(i/3.2),2+i,2,1,signal);
  } else if (category==='server') {
    for (const row of [2,11]) {
      pixel(0,row,20,7);
      pixel(2,row+2,16,3,ink);
      pixel(3,row+3,3,1,signal);
      pixel(15,row+3,2,1);
    }
  } else if (category==='media') {
    [4,10,16,8,20,12,6].forEach((h,i)=>pixel(i*3,10-h/2,2,h,i===4?signal:paper));
  } else if (category==='photo') {
    for (let i=0;i<20;i++) for (let j=0;j<20;j++) {
      const r=Math.hypot(i-9.5,j-9.5);
      if (r<10 && r>=7.5) pixel(i,j);
      if (r<5) pixel(i,j,1,1,signal);
    }
    pixel(7,7,2,2,paper);
  } else if (category==='productivity') {
    for (let i=0;i<10;i++) {
      const rise=Math.floor(i/2);
      for (const col of [i,19-i]) {
        pixel(col,4-rise,1,2,signal);
        pixel(col,rise+4,1,2,signal);
        pixel(col,rise+9,1,2);
        pixel(col,rise+14,1,2);
      }
    }
  } else if (category==='ai') {
    for (let i=0;i<16;i++) {
      pixel(i+2,i+2,2,2);
      pixel(16-i,i+2,2,2);
    }
    pixel(9,0,2,20); pixel(0,9,20,2); pixel(7,7,6,6,signal);
  } else if (category==='geo') {
    for (let i=0;i<16;i++) for (let j=0;j<16;j++) {
      const r=Math.hypot(i-7.5,j-7.5);
      if (r<8 && r>5.4) pixel(i,j);
    }
    for (let i=0;i<6;i++) pixel(12+i,12+i,3,3,signal);
    pixel(4,6,8,1,signal);
    pixel(4,9,5,1);
  } else if (category==='submit') {
    pixel(8,1,4,18,signal); pixel(1,8,18,4,signal);
  } else {
    for (const i of [1,11]) for (const j of [1,11]) pixel(i,j,8,8,i===11&&j===1?signal:paper);
  }

  rect(64,height-127,1072,2,line);
  rect(64,height-76,20,20,signal);
  type(categories[category],100,height-77,3);
  const link = category==='geo' ? 'lesstk.app/geo' : 'lesstk.app/discover';
  type(link,1136-measure(link)*3,height-79,3,grey);
  return png(rows,height);
}

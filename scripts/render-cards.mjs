// Optional artwork export only. The website build reads the checked-in JPEGs.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { renderIcon } from './build.mjs';
import { validateAll } from './validate.mjs';
import { locales } from './messages.mjs';
import { cardCopy, cardPath } from './share-cards.mjs';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const root = new URL('../content/', import.meta.url);
const { site: { brand }, apps, errors } = validateAll();
if (errors.length) throw new Error(errors.join('\n'));
const bySlug = new Map(apps.map(app => [app.slug, app]));
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const mark = escape(brand.name) + '<b>.</b>';
const icon = app => renderIcon(app).replace('src="/assets/', 'src="assets/');
const palette = {
  'ai-server': ['#f2eee5','#ff4a1c'], quaver: ['#efeadd','#006353'],
  mood: ['#f4edf3','#9b38ce'], storycards: ['#f6edda','#ee7423'],
  'tidy-sense': ['#e4f2ec','#009d84'], pick: ['#f3efe6','#ff4a1c'],
  squeeze: ['#faeade','#f34716'], paper: ['#edece8','#524d4a'],
  tendea: ['#e3f2ec','#0f6e56'], easyread: ['#e8eef8','#2850a7']
};

function homepage({line, emphasis}) {
  const icons = ['ai-server','quaver','mood','storycards'].map(slug =>
    `<div class="satellite ${slug}">${icon(bySlug.get(slug))}</div>`);
  return `<main class="home">
    <svg viewBox="0 0 1200 600" stroke="#d7cfc0" stroke-width="2.5" fill="none" aria-hidden="true">
      <path id="wave" pathLength="100" d="M-55 354 C125 -91 429 196 644 79 S1096 26 1250 218
        M-40 418 C245 737 451 433 720 528 S1168 523 1250 312"/>
      <use href="#wave" stroke="#ff4a1c" stroke-dasharray="0 19 6 51 4 20" stroke-linecap="round" stroke-width="4"/>
    </svg>
    ${icons.join('')}
    <div class="center"><h1>${mark}</h1>
      <p>${escape(line)} <em>${escape(emphasis)}</em></p>
    </div>
  </main>`;
}

function product(app, {name, line, status}) {
  const [paper, accent] = palette[app.slug] ?? ['#f3f0e9','#ff4a1c'];
  return `<main class="product ${app.slug}" style="--base:${paper};--accent:${accent}">
    <div class="art"><div class="echo"></div><div class="tile">${icon(app)}</div></div>
    <div class="copy">
      <header>${mark}${status ? '<span>' + escape(status) + '</span>' : ''}</header>
      <h1>${escape(name)}</h1>
      <p>${escape(line).replace(/用の?(?=[ァ-ヿ])/g, '$&<wbr>')}</p>
    </div>
  </main>`;
}

const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({ viewport:{width:1200, height:600}, deviceScaleFactor:1 });
  await page.goto(new URL('site.json', root).href);
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <body></body>`);
  for (const sheet of ['styles.css', 'share-cards.css']) {
    await page.addStyleTag({path:fileURLToPath(new URL('../src/' + sheet,import.meta.url))});
  }
  await page.evaluate(async () => {
    for (const font of ['800 120px "Inter Tight"', '500 44px "Inter Tight"', '66px "Instrument Serif"', 'italic 66px "Instrument Serif"']) {
      if (!(await document.fonts.load(font)).length) throw Error('Missing font ' + font);
    }
  });
  const selected = process.argv.slice(2);
  for (const lang of selected.length ? selected : Object.keys(locales)) {
    if (!Object.hasOwn(locales,lang)) throw Error('Unknown locale ' + lang);
    const dict = lang === 'en' ? {} : JSON.parse(readFileSync(new URL('locales/' + lang + '.json',root)));
    const translate = key => {
      if (lang === 'en') return key;
      if (!dict[key]) throw Error('Missing ' + lang + ' translation for ' + key);
      return dict[key];
    };
    for (const app of [null,...apps]) {
      const copy = cardCopy(brand,app,translate);
      const html = app ? product(app,copy) : homepage(copy);
      const target = new URL(cardPath(lang,app).slice(1),root);
      mkdirSync(new URL('.',target), {recursive:true});
      await page.evaluate(async ({html,lang}) => {
        document.documentElement.lang = lang;
        document.body.innerHTML = html;
        await Promise.all([...document.images].map(image=>image.decode()));
        await document.fonts.ready;
        const el = document.querySelector('p');
        const first = parseFloat(getComputedStyle(el).fontSize);
        for (let n = first; n >= 32; --n) {
          el.style.fontSize = n + 'px';
          if (el.scrollWidth <= el.clientWidth && el.offsetHeight <= 136) break;
        }
        const block = document.querySelector('.copy, .center');
        const box = block.getBoundingClientRect();
        if (block.scrollWidth > block.clientWidth || el.offsetHeight > 136 || box.top < 28 || box.bottom > 505) {
          throw Error('Text exceeds the share card safe area: ' + el.textContent);
        }
      }, {html,lang});
      await page.screenshot({ path:fileURLToPath(target), type:'jpeg', quality:94 });
    }
    console.log('Rendered',lang,apps.length + 1,'share cards');
  }
} finally {
  await browser.close();
}

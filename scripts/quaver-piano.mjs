import { readFileSync } from 'node:fs';

const locales = { en:'', 'zh-Hans':'/zh-hans', 'zh-Hant':'/zh-hant' };
const kinds = ['privacy', 'terms', 'support'];
const contents = name => readFileSync(new URL('../content/quaver-piano/' + name, import.meta.url));
const license = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const subscriptions = 'https://support.apple.com/118428';
const email = 'contact@lesstk.com';
const route = (lang, kind) => locales[lang] + '/quaver-piano/' + kind + '/';

export function buildPianoPages({ origin, writeOut, esc }) {
  const languages = Object.keys(locales);
  const text = Object.fromEntries(languages.map(lang => [lang, JSON.parse(contents(lang + '.json'))]));
  writeOut('quaver-piano/icon.png', contents('icon.png'));
  // The standalone app opens these pages on request. Do not include site analytics or scripts.
  const css = contents('pages.css').toString();
  for (const lang of languages) for (const kind of kinds) {
    const t = text[lang], page = t[kind];
    const title = esc(page.title + ' · ' + t.product);
    const link = (url, label, current) => '<a href="' + esc(url) + '"' +
      (current ? ' aria-current="page"' : '') + '>' + esc(label) + '</a>';
    const alternatives = languages.map(id => '<link rel="alternate" hreflang="' + id +
      '" href="' + origin + route(id,kind) + '">').join('\n');
    const langLinks = languages.map(id => '<a lang="' + id + '" hreflang="' + id +
      '" href="' + route(id,kind) + '"' + (id === lang ? ' aria-current="page"' : '') +
      '>' + esc(text[id].language) + '</a>').join('\n');
    const links = kinds.map(id => link(route(lang,id),t[id].title,id === kind)).join('\n');
    const sections = page.sections.map(([h,p]) =>
      '<section><h2>' + esc(h) + '</h2><p>' + esc(p) + '</p></section>').join('\n');
    // This public support address must remain usable without Cloudflare's email decoder.
    const actions = ['<!--email_off-->' + link('mailto:' + email, email) + '<!--/email_off-->'];
    if (kind === 'terms') actions.push(link(license,t.license));
    if (kind !== 'privacy') actions.push(link(subscriptions,t.manage));
    const html = [
      '<!doctype html>', '<html lang="' + lang + '">', '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<meta name="referrer" content="no-referrer">',
      '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; img-src &apos;self&apos;; base-uri &apos;none&apos;; form-action &apos;none&apos;">',
      '<title>' + title + '</title>',
      '<meta name="description" content="' + esc(page.lead) + '">',
      '<link rel="icon" href="/quaver-piano/icon.png">',
      '<link rel="canonical" href="' + origin + route(lang,kind) + '">', alternatives,
      '<style>' + css + '</style>', '</head>', '<body>',
      '<header><div class="brand"><img width="44" height="44" src="/quaver-piano/icon.png" alt="">' +
        esc(t.product) + '</div><nav aria-label="' + esc(t.choose) + '">' + langLinks + '</nav></header>',
      '<main><article><h1>' + esc(page.title) + '</h1><p class="lead">' + esc(page.lead) + '</p>',
      sections, '<aside aria-label="' + esc(t.contact) + '">' + actions.join('\n') + '</aside>',
      '</article></main>', '<footer><nav aria-label="' + esc(t.navigation) + '">' + links +
      '</nav><time datetime="2026-12-29">' + esc(t.updated) + '</time></footer>',
      '</body></html>', ''
    ].join('\n');
    writeOut(route(lang,kind).slice(1) + 'index.html', html);
  }
}

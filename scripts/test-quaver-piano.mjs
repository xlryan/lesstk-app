import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPianoPages } from './quaver-piano.mjs';

test('Quaver Piano opens only static localized review pages with working crosslinks', () => {
  const pages = new Map();
  const origin = 'https://lesstk.app';
  const esc = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  buildPianoPages({ origin, writeOut:(name, value) => pages.set('/' + name, value), esc });
  const languages = new Map([['en',''], ['zh-Hans','/zh-hans'], ['zh-Hant','/zh-hant']]);
  assert.equal(pages.size, 10);
  for (const [lang, prefix] of languages) {
    for (const kind of ['privacy', 'support', 'terms']) {
      const route = prefix + '/quaver-piano/' + kind + '/';
      const html = pages.get(route + 'index.html');
      assert.ok(html.includes('<html lang="' + lang + '">'));
      assert.ok(html.includes('rel="canonical" href="' + origin + route + '"'));
      assert.ok(html.includes('<!--email_off--><a href="mailto:contact@lesstk.com">contact@lesstk.com</a><!--/email_off-->'));
      assert.doesNotMatch(html, /<script|<form|<iframe|\/api\/|metrics\.js|url\(/i);
      assert.equal(html.match(/<h1>/g)?.length, 1);
      assert.equal(html.match(/<a /g)?.length >= 7, true);
      for (const m of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)) {
        assert.ok(pages.has(m[1] + (m[1].endsWith('/') ? 'index.html' : '')), m[1]);
      }
      for (const [tag, base] of languages) {
        assert.ok(html.includes('hreflang="' + tag + '" href="' + base + '/quaver-piano/' + kind + '/"'));
      }
      if (kind === 'terms') assert.ok(html.includes('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'));
      if (kind === 'privacy') for (const term of ['StoreKit', 'MIDI', 'iCloud']) assert.ok(html.includes(term));
    }
  }
  assert.deepEqual(pages.get('/quaver-piano/icon.png'),readFileSync(new URL('../content/quaver-piano/icon.png',import.meta.url)));
});

import { buildPianoPages } from './quaver-piano.mjs';
import { prepareGeo } from './geo.mjs';
import { prepareDiscover } from './discover.mjs';
import { loadProjects } from './discover-data.mjs';
import { buildLanguages } from './languages.mjs';
import { headline, languageTags, pageKey, pathForCard } from './social-copy.mjs';
import { cardCopy, cardPath } from './share-cards.mjs';
import fs from 'node:fs';
import { seo } from './seo.mjs';
import { buildResources } from './ssh.mjs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAvailable, validateAll } from './validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT, 'src');
const CONTENT_DIR = path.join(ROOT, 'content');
const ASSETS_DIR = path.join(CONTENT_DIR, 'assets');
const PUBLIC_DIR = path.join(ROOT, 'public');

const metrics = ['traffic.js', 'referrer.js', 'metrics.js'].map(file => fs.readFileSync(path.join(SRC_DIR, file), 'utf8')).join('\n');
const metricsVersion = createHash('sha256').update(metrics).digest('hex').slice(0, 12);
const storefront = fs.readFileSync(path.join(SRC_DIR, 'storefront.mjs'));
const storefrontVersion = createHash('sha256').update(storefront).digest('hex').slice(0, 12);
const STYLESHEET = fs.readFileSync(path.join(SRC_DIR, 'styles.css'));
const STYLE_VERSION = createHash('sha256').update(STYLESHEET).digest('hex').slice(0, 12);

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function renderNav(site, currentPath = '/', ssh = false) {
  const submitting = currentPath === '/discover/submit/';
  const links = site.navigation
    .map((item) => {
      const active = currentPath === item.href ? ' aria-current="page"' : '';
      return `<a class="l" href="${esc(item.href)}"${active}>${esc(item.label)}</a>`;
    })
    .join('\n      ');
  return `<nav id="nav">
  <div class="container">
    <a class="logo" href="/" aria-label="${esc(site.brand.name)}"><span class="logo-mark"></span>${esc(site.brand.name)}<i>.</i></a>
    <div class="nav-r">
      ${links}
      <a class="btn" href="${submitting ? '/discover/' : '/discover/submit/'}">${submitting ? 'Discover' : 'Submit a project'} <span class="arr">→</span></a>
      <details class="mobile-nav"><summary aria-label="Menu"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M3 8h18M3 16h18" fill="none" stroke="currentColor" stroke-width="2"/></svg></summary><div>${links}<a href="/support/">Support</a></div></details>
    </div>
  </div>
</nav>`;
}

function socialLinks(site) {
  return site.social.map(({ id, label, href }) =>
    `<a href="${esc(href)}" data-social="${esc(id)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`
  ).join(' ');
}

function renderFooter(site) {
  const links = site.footerLinks
    .map((item) => `<li><a href="${esc(item.href)}">${esc(item.label)}</a></li>`)
    .join('\n        ');
  return `<footer>
  <div class="container">
    <div class="foot">
      <div class="sig2" aria-hidden="true">${esc(site.brand.name)}<i>.</i></div>
      <div class="foot-links">
        <div class="social">${socialLinks(site)}</div>
        <ul>
          ${links}
        </ul>
      </div>
    </div>
    <div class="copyline mono"><span>${esc(site.brand.copyright)}</span><span>${esc(site.brand.colophon)}</span></div>
  </div>
</footer>`;
}

function renderLayout({ site, title, description, canonicalPath, currentPath, body, ssh = false, schema = '' }) {
  const canonicalUrl = `${site.brand.domain}${canonicalPath}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#F3F0E9">${canonicalPath === '/404.html' ? '\n<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${esc(canonicalUrl)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canonicalUrl)}">${canonicalPath === '/404.html' ? '' : `
<meta name="twitter:description" content="${esc(description)}">
<!-- share-card -->`}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Inter+Tight:wght@400;500;600;700;800&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v=${STYLE_VERSION}">
${ssh ? '<meta name="ssh-resource" content="ai-server"><link rel="stylesheet" href="/ssh.css">' : ''}
${schema}
<!-- entities -->
</head>
<body>

${renderNav(site, currentPath, ssh)}

${body}

${renderFooter(site)}

<script src="/app.js"></script>
<script type="module" src="/storefront.mjs?v=${storefrontVersion}"></script>
<script type="module" src="/metrics.js?v=${metricsVersion}"></script>
</body>
</html>
`;
}

export function renderIcon(app) {
  if (app.icon.type === 'image') {
    return `<div class="icon img-icon"><img src="${esc(app.icon.src)}" alt="${esc(app.name)} icon"></div>`;
  }
  const v = app.icon.variant;
  if (v === 'shell') return `<div class="icon shell" aria-hidden="true">&gt;<b>_</b></div>`;
  if (v === 'pick') return `<div class="icon pick" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`;
  if (v === 'paper') return `<div class="icon paper" aria-hidden="true"><i></i></div>`;
  const mono = esc((app.shortName || app.name).slice(0, 2));
  return `<div class="icon generic" aria-hidden="true">${mono}</div>`;
}

function renderAiServerStageMock() {
  return `<div class="win dark">
  <div class="bar">
    <div class="lights"><i></i><i></i><i></i></div>
    <div class="t">AI Server — deploy@prod-web-01</div>
    <div class="r mono"><span>SFTP</span><span>Docker</span><span>⌘T</span></div>
  </div>
  <div class="shell">
    <aside class="side">
      <h6>Production</h6>
      <div class="host on"><span class="d g"></span>prod-web-01<small>22</small></div>
      <div class="host"><span class="d"></span>prod-web-02<small>22</small></div>
      <div class="host"><span class="d"></span>db-primary<small>2222</small></div>
      <h6>Personal</h6>
      <div class="host"><span class="d"></span>homelab<small>22</small></div>
      <div class="host"><span class="d"></span>mac-mini<small>22</small></div>
      <h6>SRE Skills</h6>
      <div class="host">Host health check</div>
      <div class="host">Docker diagnosis</div>
    </aside>
    <div class="term">
      <span class="m">Last login: Thu Dec 17 09:12:44 2026 from 10.0.4.12</span><br>
      <span class="p">deploy@prod-web-01:~$</span> <span class="c">uptime</span><br>
      &nbsp;13:38:55 up 41 days, 3:02, 1 user, load average: <span class="g">0.21, 0.18, 0.12</span><br>
      <span class="p">deploy@prod-web-01:~$</span> <span class="c">df -h /</span><br>
      Filesystem&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Size&nbsp;&nbsp;Used&nbsp;Avail&nbsp;Use%&nbsp;Mounted on<br>
      /dev/nvme0n1p1&nbsp;&nbsp;158G&nbsp;&nbsp;&nbsp;61G&nbsp;&nbsp;&nbsp;97G&nbsp;&nbsp;<span class="y">39%</span>&nbsp;/<br>
      <span class="p">deploy@prod-web-01:~$</span> <span class="c">docker ps --format "table {{.Names}}\\t{{.Status}}"</span><br>
      <span class="g">nginx-edge&nbsp;&nbsp;&nbsp;&nbsp;Up 14 days (healthy)</span><br>
      <span class="p">deploy@prod-web-01:~$</span> <span class="cursor"></span>
      <div class="verify">
        <div class="h"><b>✓</b> Host key matches</div>
        <p>prod-web-01 presented the same ED25519 key you trusted on 3 Nov.</p>
        <div class="fp">SHA256:pX4v…Qe9L+2mK7bTnR0aW</div>
        <div class="words">L0–L3 policy · <em>Keychain backed</em></div>
      </div>
    </div>
  </div>
</div>`;
}

function renderBuiltinPreview(app, inChapter = false) {
  const v = app.preview.variant;
  if (v === 'ai-server-mac') {
    if (inChapter) {
      return `<div style="display:grid;place-items:center;padding:24px 0">
        <div style="font-family:var(--serif);font-size:clamp(28px,3vw,40px);line-height:1.22;color:var(--ink-2);max-width:17ch;text-align:center">
          “<span style="color:var(--ink)">The same key you trusted on 3 Nov.</span>” <br>and every change bound to an approval digest.
        </div>
      </div>`;
    }
    return renderAiServerStageMock();
  }
  if (v === 'pick-mac') {
    return `<div class="win light">
      <div class="bar"><div class="lights"><i></i><i></i><i></i></div><div class="t">Iceland — Oct 2026</div></div>
      <div class="pick-ui">
        <div class="pick-tb"><span><b>1,284</b> photos · <b>312</b> kept · <b>488</b> rejected</span><span class="seg"><span>All</span><span class="on">Unreviewed</span><span>Kept</span></span></div>
        <div class="grid" id="pickgrid"></div>
        <div class="pick-ft"><span><kbd>P</kbd> Keep</span><span><kbd>X</kbd> Reject</span><span><kbd>Space</kbd> Compare</span><span class="prog">62% reviewed <i></i></span></div>
      </div>
    </div>`;
  }
  if (v === 'paper-mac') {
    return `<div class="win light">
      <div class="bar"><div class="lights"><i></i><i></i><i></i></div><div class="t">Lease agreement.pdf + 2</div></div>
      <div class="paper-ui">
        <div class="tools">
          <div class="on"><i></i>Merge</div><div><i></i>Split</div><div><i></i>Sign</div><div><i></i>Redact</div><div><i></i>Compress</div><div><i></i>OCR</div>
        </div>
        <div class="pages">
          <div class="pg"><i></i><i></i><i></i><i></i><i></i><i></i><span>1</span></div>
          <div class="pg"><i></i><i></i><i></i><i></i><i></i><i></i><span>2</span></div>
          <div class="pg gap"><span>3</span></div>
          <div class="pg red"><i></i><i></i><i></i><i></i><i></i><i></i><span>4</span></div>
          <div class="pg drag"><i></i><i></i><i></i><i></i><i></i><i></i><span>ID scan</span></div>
          <div class="pg"><i></i><i></i><i></i><i></i><i></i><i></i><span>5</span></div>
        </div>
      </div>
    </div>`;
  }
  return renderGenericPreviewCard(app);
}

function renderGenericPreviewCard(app) {
  const bullets = (app.highlights || [])
    .slice(0, 4)
    .map((h) => `<li>${esc(h.lead)} ${esc(h.tail || '')}</li>`)
    .join('');
  return `<div class="generic-card">
    <span class="kicker mono">${esc(app.category)} · ${esc(app.platforms.join(' · '))}</span>
    <blockquote>${esc(app.tagline)}</blockquote>
    <ul>${bullets}</ul>
  </div>`;
}

function renderAppVisual(app, { inHero = false, inChapter = false } = {}) {
  if (app.preview.type === 'image') {
    return `<div class="shot-frame"><img src="${esc(app.preview.src)}" alt="${esc(app.preview.alt)}" loading="${inHero ? 'eager' : 'lazy'}"></div>`;
  }
  if (app.preview.type === 'none') {
    return renderGenericPreviewCard(app);
  }
  return renderBuiltinPreview(app, inChapter);
}

function renderHighlightItem(h) {
  const keysHtml = Array.isArray(h.keys) && h.keys.length
    ? `<span class="keys">${h.keys.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span>`
    : '';
  return `<li><span><b>${esc(h.lead)}</b>${h.tail ? ` ${esc(h.tail)}` : ''}</span>${keysHtml}</li>`;
}

function statusClass(app) {
  return isAvailable(app) ? 'released' : esc(app.status);
}

function renderProductAction(app, detail = false) {
  let url, label;
  if (app.status === 'released' && app.appStoreUrl) {
    url = app.appStoreUrl;
    label = detail ? 'Download on the App Store' : 'App Store';
  } else if (app.productUrl) {
    url = app.productUrl;
    label = detail ? 'Visit the ' + app.shortName + ' website' : 'Product site';
  } else if (detail) {
    url = '/#beta';
    label = 'Request TestFlight / launch alert';
  } else {
    return '';
  }
  const target = url === app.appStoreUrl ? ` data-download="${esc(app.slug)}:store" target="_blank" rel="noopener"` : '';
  const primary = `<a class="btn${detail ? ' big' : ''}" href="${esc(url)}"${target}>${esc(label)} <span class="arr">→</span></a>`;
  if (!app.storeRegions && !app.appStoreUrlCN) return primary;
  const alternate = app.appStoreUrlCN
    ? `<a class="link" data-download="${esc(app.slug)}:cn" href="${esc(app.appStoreUrlCN)}" target="_blank" rel="noopener"${url===app.appStoreUrlCN ? ' hidden' : ''}>Download in mainland China ↗</a>`
    : '';
  const regions = app.storeRegions ? ` data-regions="${esc(app.storeRegions.join(' '))}"` : '';
  const pending = app.pendingMac
    ? `<small style="order:2;flex-basis:100%;max-width:100%">${esc(app.pendingMac.notice)}</small>` : '';
  return `<div class="store-links"${regions}>${primary}${alternate}<!-- store-notice:${app.slug} --><!-- store-price:${app.slug} -->${pending}</div>`;
}

function appFacts(app) {
  const {featureLabel, privacyLabel, priceLabel} = app.discovery;
  const facts = [
    ['Platforms', app.platforms.join(' · ')],
    ['Key feature', featureLabel],
    ['Privacy', privacyLabel],
    ['Pricing', priceLabel]
  ];
  return `<dl class="app-facts">${facts.map(([term, value]) =>
    `<div><dt>${esc(term)}</dt> <dd>${esc(value)}</dd></div>`).join(' ')}</dl>`;
}

function renderChapter(app, index) {
  const flipClass = index % 2 === 1 ? ' flip' : '';
  const action = renderProductAction(app);
  const capText = [app.preview.captionLeft, app.preview.captionRight].filter(Boolean).join(' · ');
  const isQuoteOnly = app.preview.type === 'builtin' && app.preview.variant === 'ai-server-mac';

  return `<div class="chapter${flipClass}" id="app-${esc(app.slug)}">
  <div class="copy rv">
    <div class="app-id">
      ${renderIcon(app)}
      <h2 class="app-name"><span class="app-title">${esc(app.name)}</span>${app.discovery.storeName ? ` <span class="store-alias">${esc(seo.alias)}</span>` : ''} <span class="kind">— <span>${esc(app.discovery.headline)}</span></span></h2>
    </div>
    <p class="pitch">${esc(app.pitch)} <em>${esc(app.pitchEmphasis || '')}</em></p>
    <p class="sum">${esc(app.summary)}</p>
    <ul class="details">
      ${app.highlights.map(renderHighlightItem).join('\n      ')}
    </ul>
    <div class="meta mono">
      <span class="status-pill ${statusClass(app)}">${esc(app.discovery.storeName ? 'Available on the App Store' : app.statusLabel)}</span>
      ${appFacts(app)}
    </div>
    <div class="app-actions">${action ? `
      ${action}` : ''}${app.practiceUrl ? `
      <a class="link" href="${esc(app.practiceUrl)}">Practice online</a>` : ''}
      <a class="link" href="/apps/${esc(app.slug)}/">Explore ${esc(app.shortName)} →</a>
    </div>
  </div>
  <div class="rv">
    ${renderAppVisual(app, { inChapter: true })}
    ${!isQuoteOnly && capText ? `<div class="mock-cap mono">${esc(capText)}</div>` : ''}
  </div>
</div>`;
}

function renderFaq(items) {
  return `<div class="faq-list">
    ${items.map(({q,a}) => `<div class="faq-item"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('\n    ')}
  </div>`;
}

function buildHome(site, apps) {
  const featured = apps.find((a) => a.slug === site.brand.featuredSlug) || apps[0];
  const releasedLinks = apps.filter(isAvailable)
    .map(a => `<a href="/apps/${esc(a.slug)}/">${a.icon.type === 'image' ? `<img src="${esc(a.icon.src)}" alt="" width="24" height="24">` : ''}<span>${esc(a.shortName)}${a.discovery.storeName ? ` <span class="store-alias">${esc(seo.alias)}</span>` : ''}</span></a>`)
    .join('\n      ');
  const betaCandidates = apps.filter(a => !isAvailable(a));
  const betaCheckboxes = betaCandidates
    .map(
      (app, i) =>
        `<label><input type="checkbox" name="app" value="${esc(app.shortName)}"${i < 2 ? ' checked' : ''}><span>${esc(app.shortName)}</span></label>`
    )
    .join('\n        ');

  const body = `<!-- ================= HERO ================= -->
<header class="hero" id="top">
  <div class="container">
    <span class="eyebrow mono">${esc(site.brand.eyebrow)}</span>
    <div class="word" id="word" aria-hidden="true" title="Click to replay">
      <span>l</span><span>e</span><span>s</span><span>s</span><span class="x sp">&nbsp;</span><span>t</span><span class="x">a</span><span class="x">l</span><span>k</span><span class="period">.</span>
    </div>
    <h1 class="tag">${esc(site.brand.tagline)} <em>${esc(site.brand.taglineEmphasis)}</em> <span class="scope">${esc(seo.scope)}</span></h1>
    <p class="lede">${esc(site.brand.lede)}</p>
    <div class="hero-cta">
      <a class="btn big" href="/apps/${esc(featured.slug)}/">Explore ${esc(featured.shortName)} <span class="arr">→</span></a>
      <a class="link" href="#apps">See all ${apps.length} apps</a>
    </div>${releasedLinks ? `
    <div class="released-links">
      <span class="mono">Available now</span>
      ${releasedLinks}
    </div>` : ''}
  </div>

  <div class="stage rv">
    ${renderAppVisual(featured, { inHero: true })}
    <div class="caption mono">
      <span>${esc(featured.preview.captionLeft || featured.name)} · <a href="/apps/${esc(featured.slug)}/">Read spec</a></span>
      <span>${esc(featured.preview.captionRight || featured.statusLabel)}</span>
    </div>
  </div>
</header>

<!-- ================= APPS ================= -->
<section id="apps">
  <div class="container">
    <div class="sec-head">
      <div><h2 class="idx mono">01 — The kit</h2><div class="section-title rv">${apps.length} apps. <span class="serif">Each with one job.</span></div></div>
      <p class="rv">${esc(seo.kit)}</p>
    </div>

    ${apps.map((app, i) => renderChapter(app, i)).join('\n\n    ')}
  </div>
</section>

<!-- ================= DETAILS ================= -->
<section class="night" id="details">
  <div class="container">
    <div class="sec-head">
      <div><h2 class="idx mono">${esc(site.craft.eyebrow)}</h2><div class="section-title rv">${esc(site.craft.heading)} <span class="serif">${esc(site.craft.headingEmphasis)}</span></div></div>
      <p class="rv">${esc(site.craft.summary)}</p>
    </div>
    <div class="craft">
      ${site.craft.items
        .map(
          (item) => `<div class="rv"><span class="mono">${esc(item.scope)}</span><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p></div>`
        )
        .join('\n      ')}
    </div>
  </div>
</section>

<!-- ================= PROMISE ================= -->
<section id="promise">
  <div class="container">
    <div class="sec-head">
      <div><h2 class="idx mono">${esc(site.pricingPhilosophy.eyebrow)}</h2><div class="section-title rv">${esc(site.pricingPhilosophy.heading)} <span class="serif">${esc(site.pricingPhilosophy.headingEmphasis)}</span></div></div>
      <p class="rv">${esc(site.pricingPhilosophy.summary)}</p>
    </div>
    <div class="promise">
      ${site.pricingPhilosophy.cards
        .map(
          (c) => `<div class="pr rv"><h3 class="big">${esc(c.titleLead)} <em>${esc(c.titleEmphasis)}</em></h3><p>${esc(c.body)}</p></div>`
        )
        .join('\n      ')}
    </div>
    <div class="fine mono rv">${site.pricingPhilosophy.finePrint.map((f) => `<span>${esc(f)}</span>`).join('')}</div>
  </div>
</section>

<section id="faq" class="sub-sec home-faq">
  <div class="container">
    <h2>${esc(seo.faqTitle)}</h2>
    ${renderFaq(seo.faq)}
  </div>
</section>

<!-- ================= LETTER ================= -->
<section id="letter" style="padding-top:0">
  <div class="container">
    <div class="letter rv">
      <h2 class="mono">${esc(site.letter.eyebrow)}</h2>
      ${site.letter.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('\n      ')}
      <div class="sign">
        <div><div class="sig">${esc(site.letter.signature)}</div><small>${esc(site.letter.subline)}</small></div>
      </div>
      <div class="social"><span>Follow along as I build</span> ${socialLinks(site)}</div>
    </div>
  </div>
</section>

<!-- ================= BETA ================= -->
<section id="beta" style="padding-top:0">
  <div class="container">
    <div class="beta rv">
      <h2 class="idx mono">${esc(site.beta.eyebrow)}</h2>
      <div class="section-title">${esc(site.beta.heading)} <span class="serif">${esc(site.beta.headingEmphasis)}</span></div>
      <p>${esc(site.beta.summary)}</p>
      <div class="picker" role="group" aria-label="Apps you're interested in">
        ${betaCheckboxes}
      </div>
      <form class="form" id="form" data-email="${esc(site.brand.email)}">
        <input type="email" required placeholder="you@example.com" aria-label="Email" id="email">
        <button class="btn" type="submit">Request access <span class="arr">→</span></button>
      </form>
      <div class="small" id="formnote">${esc(site.beta.footnote)}</div>
    </div>
  </div>
</section>
<!-- discover-featured -->`;

  return renderLayout({
    site,
    title: seo.title,
    description: seo.description,
    canonicalPath: '/',
    currentPath: '/',
    body,
  });
}

function productPreview(app) {
  const { companion, captionLeft, captionRight } = app.preview;
  if (!companion) {
    return `${renderAppVisual(app, { inHero: true })}
      <div class="caption mono">
        <span>${esc(captionLeft || `${app.name} preview`)}</span>
        <span>${esc(captionRight || app.statusLabel)}</span>
      </div>`;
  }
  const figure = (image, label, flex, maxWidth) => `<figure style="flex:${flex};min-width:0;max-width:${maxWidth}">
        <div class="shot-frame" style="width:100%"><img src="${esc(image.src)}" alt="${esc(image.alt)}" style="width:100%;max-height:none"></div>
        <figcaption class="mock-cap mono">${esc(label)}</figcaption>
      </figure>`;
  return `<div style="display:flex;align-items:center;justify-content:center;gap:clamp(20px,3vw,42px);flex-wrap:wrap">
      ${figure(app.preview, [captionLeft, captionRight].filter(Boolean).join(' · '), '1 1 150px', '270px')}
      ${figure(companion, companion.caption, '3.5 1 510px', '100%')}
    </div>`;
}

function buildAppPage(site, app) {
  const ssh = app.slug === 'ai-server';
  const facts = `<div class="meta-card">
        <div class="meta-row"><span>Category</span><b>${esc(app.category)}</b></div>
        <div class="meta-row"><span>Platforms</span><b>${esc(app.platforms.join(', '))}</b></div>
        <div class="meta-row"><span>Languages</span><b>${esc((app.languages || ['English']).join(', '))}</b></div>
        <div class="meta-row"><span>Pricing</span><b>${esc(app.pricing.summary)}</b></div>
        <div class="meta-row"><span>Highlights</span><b>${esc(app.pricing.highlights.join(' · '))}</b></div>
      </div>`;
  const demo = app.demo ? `<figure class="app-demo" style="min-width:0">
        <video controls playsinline preload="none" width="${ssh ? 960 : 336}" style="max-width:100%;height:auto" poster="${esc(app.demo.poster)}" src="${esc(app.demo.src)}" aria-label="${esc(app.demo.caption)}" aria-describedby="demo-description">
          <a href="${esc(app.demo.src)}">Watch the demo</a>
        </video>
        <figcaption>${esc(app.demo.caption)}</figcaption>
        <span id="demo-description" hidden>${esc(app.demo.description)}</span>
      </figure>` : '';

  const capSections = Array.isArray(app.sections) && app.sections.length
    ? `<section class="sub-sec">
      <div class="container">
        <h2>Capabilities <span class="serif">&amp; architecture.</span></h2>
        <div class="cap-grid">
          ${app.sections
            .map(
              (sec) => `<div class="cap-card">
                <h3>${esc(sec.title)}</h3>
                <ul>${sec.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
              </div>`
            )
            .join('\n          ')}
        </div>
      </div>
    </section>`
    : '';

  const roadmapHtml = Array.isArray(app.roadmap) && app.roadmap.length
    ? `
      <div class="info-box">
        <h2>What’s next</h2>
        <p>Planned work — never shipped or marketed as live until verified on real devices.</p>
        <ul>${app.roadmap.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      </div>`
    : '';

  const faqHtml = Array.isArray(app.support?.faq) && app.support.faq.length
    ? `<section id="faq" class="sub-sec" style="border-bottom:0">
      <div class="container">
        <h2>Questions <span class="serif">&amp; support.</span></h2>
        ${renderFaq(app.support.faq)}
        <div style="margin-top:28px;display:flex;gap:18px;flex-wrap:wrap;align-items:center">
          <a class="btn" href="mailto:${esc(site.brand.email)}?subject=${encodeURIComponent(`${app.name} support`)}">Email support <span class="arr">→</span></a>
          <a class="link" href="/privacy/#${esc(app.slug)}">Privacy policy</a>
          <a class="link" href="/#apps">Back to all apps</a>
        </div>
      </div>
    </section>`
    : '';

  const body = `<header class="sub-hero">
  <div class="container">
    <div class="breadcrumb mono">
      <a href="/">lesstk</a><span>/</span><a href="/#apps">Apps</a><span>/</span><span>${esc(app.name)}</span>
    </div>
    <div class="sub-head">
      <div>
        <span class="status-pill ${statusClass(app)} mono">${esc(app.statusLabel)}</span>
        <div class="sub-title-row">
          ${renderIcon(app)}
          <h1>${esc(app.name)}</h1>
        </div>
        <p class="sub-lede">${esc(app.pitch)} ${esc(app.pitchEmphasis || '')}</p>
        <p class="sub-summary">${esc(app.summary)}</p>
        <div class="app-actions" style="margin-top:28px">
          ${renderProductAction(app, true)}${ssh ? '<a class="link" href="/ssh/">Guides &amp; free tools</a>' : ''}${app.practiceUrl ? `
          <a class="link" href="${esc(app.practiceUrl)}">Practice in your browser</a>` : ''}${app.status === 'released' && app.productUrl ? `
          <a class="link" href="${esc(app.productUrl)}">Visit the ${esc(app.shortName)} website</a>` : ''}
          <a class="link" href="/privacy/#${esc(app.slug)}">Privacy &amp; data handling</a>
        </div>
      </div>
      ${demo || facts}
    </div>

    <div class="stage" style="margin-top:56px;padding:0">
      ${productPreview(app)}
    </div>
  </div>
</header>

${capSections}

<section class="sub-sec">
  <div class="container">
    <div class="info-grid">
      ${demo ? facts : ''}<div class="info-box">
        <h2>Privacy &amp; local security</h2>
        <p>${esc(app.privacy.summary)}</p>
        <ul>${app.privacy.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </div>${roadmapHtml}
    </div>
  </div>
</section>

${faqHtml}`;

  return renderLayout({
    site,
    ssh,
    title: `${app.pageTitle || app.name + ': ' + app.category} — ${site.brand.name}`,
    description: app.tagline,
    canonicalPath: `/apps/${app.slug}/`,
    currentPath: '/#apps',
    body,
  });
}

function buildPrivacy(site, apps) {
  const body = `<header class="sub-hero">
  <div class="container">
    <div class="breadcrumb mono"><a href="/">lesstk</a><span>/</span><span>Privacy Policy</span></div>
    <h1 style="font-size:clamp(42px,6vw,78px);font-weight:800;letter-spacing:-.05em;line-height:.98">Privacy Policy</h1>
    <p class="sub-summary">lesstk builds local-first Apple software. We do not run user accounts, ad networks, or third-party analytics SDKs. Below is how each lesstk app handles data on your devices.</p>
  </div>
</header>

<section class="sub-sec" style="border-bottom:0">
  <div class="container">
    <div class="info-grid">
      <div class="info-box">
        <h2>Website (${esc(site.brand.domain.replace('https://', ''))})</h2>
        <p>We use Cloudflare Web Analytics and count engaged visits, deeper browsing, App Store clicks and clicks to our social profiles. We group visits by the first referral source or campaign source tag. We never send full referral URLs or raw campaign tags to our event database. To avoid counting a visit twice, we keep the source category, activity times, product and click information in your tab’s session storage. A visit expires after 30 minutes of inactivity. Our event database stores daily totals by source, page or product and destination, without visitor IDs or IP addresses. We use no tracking cookies or advertising trackers. If you join the early access list via email, your address is used solely for TestFlight and launch notifications.</p>
        <ul>
          <li><a href="/geo/">GEO checker</a> — <!-- geo-privacy --></li>
          <li>Hosted on Cloudflare Pages with TLS encryption.</li>
          <li>Contact anytime at ${esc(site.brand.email)} to delete an email inquiry.</li>
        </ul>
      </div>
      ${apps
        .map(
          (app) => `<div class="info-box" id="${esc(app.slug)}">
            <h2>${esc(app.name)} <span class="mono" style="color:var(--ink-3);font-weight:400;margin-left:8px">${esc(app.statusLabel)}</span></h2>
            <p>${esc(app.privacy.summary)}</p>
            <ul>${app.privacy.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
          </div>`
        )
        .join('\n      ')}
    </div>
  </div>
</section>`;

  return renderLayout({
    site,
    title: `Privacy Policy — ${site.brand.name}`,
    description: 'Privacy policy for lesstk apps and lesstk.app — local-first, zero accounts, zero third-party trackers.',
    canonicalPath: '/privacy/',
    currentPath: '/privacy/',
    body,
  });
}

function buildSupport(site, apps) {
  const body = `<header class="sub-hero">
  <div class="container">
    <div class="breadcrumb mono"><a href="/">lesstk</a><span>/</span><span>Support</span></div>
    <h1 style="font-size:clamp(42px,6vw,78px);font-weight:800;letter-spacing:-.05em;line-height:.98">Support</h1>
    <p class="sub-summary">Need help with an app, purchase restoration, or TestFlight beta? Write directly to <a class="link" href="mailto:${esc(site.brand.email)}">${esc(site.brand.email)}</a> — you’ll reach the developer directly.</p>
  </div>
</header>

<section class="sub-sec" style="border-bottom:0">
  <div class="container">
    <div class="info-grid">
      ${apps
        .map(
          (app) => `<div class="cap-card" id="${esc(app.slug)}">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px">
              <h2>${esc(app.name)}</h2>
              <span class="status-pill ${statusClass(app)} mono">${esc(app.statusLabel)}</span>
            </div>
            <p style="color:var(--ink-2);font-size:14.5px;line-height:1.55;margin-bottom:16px">${esc(app.tagline)}</p>
            <div class="mono" style="color:var(--ink-3);margin-bottom:16px">${esc(app.platforms.join(' · '))}</div>
            ${
              Array.isArray(app.support?.faq) && app.support.faq.length
                ? `<ul>${app.support.faq.map((f) => `<li><b>${esc(f.q)}</b> — ${esc(f.a)}</li>`).join('')}</ul>`
                : ''
            }
            <div style="margin-top:20px;display:flex;gap:16px;flex-wrap:wrap">
              <a class="link" href="/apps/${esc(app.slug)}/">App page →</a>
              <a class="link" href="mailto:${esc(site.brand.email)}?subject=${encodeURIComponent(`${app.name} support`)}">Email about ${esc(app.shortName)}</a>
            </div>
          </div>`
        )
        .join('\n      ')}
    </div>
  </div>
</section>`;

  return renderLayout({
    site,
    title: `Support — ${site.brand.name}`,
    description: 'Direct support, FAQs, and contact details for all lesstk iPhone, iPad, and Mac apps.',
    canonicalPath: '/support/',
    currentPath: '/support/',
    body,
  });
}

function build404(site) {
  const body = `<section class="empty-404">
  <div class="container">
    <span class="mono" style="color:var(--ink-3)">404 — Not found</span>
    <h1>Less page.</h1>
    <p>The page you’re looking for isn’t here. Head back to the kit.</p>
    <div style="margin-top:32px"><a class="btn big" href="/">Back to lesstk <span class="arr">→</span></a></div>
  </div>
</section>`;
  return renderLayout({
    site,
    title: `Not found — ${site.brand.name}`,
    description: 'Page not found on lesstk.app.',
    canonicalPath: '/404.html',
    currentPath: '',
    body,
  });
}

function socialCards(site, apps) {
  const { brand, social } = site;
  const handle = new URL(social.find(link => link.id === 'x').href).pathname.slice(1);
  const products = new Map(apps.map(app => [brand.domain + '/apps/' + app.slug + '/', app]));
  function asset(file) {
    const bytes = fs.readFileSync(path.join(PUBLIC_DIR, file));
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    return esc(brand.domain + file + '?v=' + hash);
  }
  return (url, lang, translate) => {
    const app = products.get(url);
    const key = pageKey(new URL(url).pathname);
    const { title, alt } = headline(lang, key, translate, app);
    const iconEdition = app || key === 'lesstk';
    const ogFile = pathForCard(lang, key, 'og');
    const xFile = iconEdition ? cardPath(lang, app) : pathForCard(lang, key, 'x');
    // Keep language-specific product URLs until fresh artwork replaces the brand edition.
    function card(file, copy, brandFile, brandCopy) {
      if (app?.websiteAvailable && !fs.existsSync(path.join(CONTENT_DIR, file))) {
        fs.copyFileSync(path.join(CONTENT_DIR, brandFile), path.join(PUBLIC_DIR, file));
        copy = brandCopy();
      }
      return { url: asset(file), alt: copy };
    }
    const image = card(ogFile, alt, pathForCard(lang, 'lesstk', 'og'), () => headline(lang, 'lesstk', translate).alt);
    const twitter = card(xFile, iconEdition ? cardCopy(brand, app, translate).alt : alt,
      cardPath(lang, null), () => cardCopy(brand, null, translate).alt);
    return `<meta property="og:site_name" content="${esc(brand.name)}">
<meta property="og:locale" content="${languageTags[lang]}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="${image.url}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(image.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@${esc(handle)}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:image" content="${twitter.url}">
<meta name="twitter:image:alt" content="${esc(twitter.alt)}">`;
  };
}

function writeOut(relPath, content) {
  const outPath = path.join(PUBLIC_DIR, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, content, 'utf8');
}

export function buildSite() {
  const { site, apps, errors } = validateAll();
  if (errors.length > 0) {
    console.error('Cannot build — validation failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }

  for (const app of apps) {
    if (app.support?.faq) {
      app.support.faq = app.support.faq.filter(faq => !faq.storeRegion || app.storeRegions?.includes(faq.storeRegion));
    }
  }
  const projects = loadProjects();
  fs.rmSync(PUBLIC_DIR, { recursive: true, force: true });
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  writeOut('styles.css', STYLESHEET);
  writeOut('storefront.mjs', storefront);
  writeOut('metrics.js', metrics);
  writeOut('_routes.json', JSON.stringify({ version: 1, include: ['/api/metrics','/api/geo'], exclude: [] }) + '\n');
  fs.copyFileSync(path.join(SRC_DIR, 'app.js'), path.join(PUBLIC_DIR, 'app.js'));
  copyDirRecursive(ASSETS_DIR, path.join(PUBLIC_DIR, 'assets'));

  writeOut('index.html', buildHome(site, apps));
  for (const app of apps) {
    writeOut(path.join('apps', app.slug, 'index.html'), buildAppPage(site, app));
  }
  writeOut(path.join('privacy', 'index.html'), buildPrivacy(site, apps));
  writeOut(path.join('support', 'index.html'), buildSupport(site, apps));
  writeOut('404.html', build404(site));

  const catalog = {
    brand: site.brand.name,
    domain: site.brand.domain,
    generatedAt: new Date().toISOString().slice(0, 10),
    apps: apps.map((a) => ({
      slug: a.slug,
      name: a.name,
      category: a.category,
      status: a.status,
      statusLabel: a.statusLabel,
      ...(a.version ? {version:a.version} : {}),
      platforms: a.platforms,
      url: `${site.brand.domain}/apps/${a.slug}/`,
      appStoreUrl: a.appStoreUrl || null,
      ...(a.storeRegions ? { storeRegions: a.storeRegions } : {}),
      ...(a.appStoreUrlCN ? { appStoreUrlCN: a.appStoreUrlCN } : {}),
      ...(a.productUrl ? { productUrl: a.productUrl } : {}),
      websiteAvailable: a.websiteAvailable,
      ...(a.practiceUrl ? { practiceUrl: a.practiceUrl } : {}),
    })),
  };
  writeOut('apps.json', JSON.stringify(catalog, null, 2) + '\n');

  // Share the validated store allowlist with Pages Functions and the Node checks.
  const channels = catalog.apps.map(a => [a.slug, {
    status: a.status, appStoreUrl: !!a.appStoreUrl, appStoreUrlCN: !!a.appStoreUrlCN,
  }]);
  writeOut('store-channels.js', 'export default new Map(' + JSON.stringify(channels, null, 2) + ');\n');

  const resources = buildResources({
    site, app:apps.find(a=>a.slug === 'ai-server'), renderLayout, renderProductAction, esc, writeOut
  });
  for (const f of ['ssh.css','ssh-tools.mjs','ssh-ops.mjs','ssh-data.mjs','ssh-yaml.mjs']) {
    fs.copyFileSync(path.join(SRC_DIR,f),path.join(PUBLIC_DIR,f));
  }
  const discovery = prepareDiscover({ site, apps, projects, renderLayout, writeOut });
  const geo = prepareGeo({site,renderLayout,writeOut});
  const urls = [
    site.brand.domain+'/geo/',
    ...discovery.urls,
    ...resources,
    `${site.brand.domain}/`,
    `${site.brand.domain}/privacy/`,
    `${site.brand.domain}/support/`,
    ...apps.map((a) => `${site.brand.domain}/apps/${a.slug}/`),
  ];
  urls.push(...buildLanguages(PUBLIC_DIR, site, apps, urls, socialCards(site, apps), discovery, geo));
  writeOut(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${esc(u)}</loc></url>`)
      .join('\n')}\n</urlset>\n`
  );
  writeOut('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.brand.domain}/sitemap.xml\n`);

  buildPianoPages({ origin:site.brand.domain, writeOut, esc });

  console.log(`Built lesstk.app into public/: ${apps.length} app pages + home + privacy + support + 404 + sitemap + ${projects.length} third-party listings`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildSite();
}

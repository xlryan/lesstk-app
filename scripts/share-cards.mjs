import { isAvailable } from './validate.mjs';
import { languageTags } from './social-copy.mjs';
import { escape as e, productName } from './messages.mjs';
export function cardPath(lang, app) {
  return '/assets/share/' + lang.toLowerCase() + '/' + (app?.slug ?? 'lesstk') + '.jpg';
}

// The image renderer and the static HTML must describe the same artwork.
export function cardCopy(brand, app, translate) {
  if (!app) {
    const line = translate(brand.tagline);
    const emphasis = translate(brand.taglineEmphasis);
    return { line, emphasis, alt: `${brand.name} — ${line} ${emphasis}` };
  }
  const line = translate(app.category);
  const status = isAvailable(app) ? '' : translate(app.statusLabel);
  const name = productName(app, translate);
  return { name, line, status, alt: [name, line, status].filter(Boolean).join(' · ') };
}

export function pngMeta({lang,title,handle,image}) {
  return `<meta property="og:site_name" content="lesstk">
<meta property="og:locale" content="${languageTags[lang]}">
<meta property="og:title" content="${e(title)}">
<meta property="og:image" content="${image('og',630)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@${e(handle)}">
<meta name="twitter:title" content="${e(title)}">
<meta name="twitter:image" content="${image('x',600)}">
<meta name="twitter:image:alt" content="${e(title)}">`;
}

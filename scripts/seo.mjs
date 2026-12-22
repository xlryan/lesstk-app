import { readFileSync } from 'node:fs';
import { locales, productName } from './messages.mjs';
import { toolLinks } from './ssh.mjs';
import { prices, storeOffer, priceNote } from './prices.mjs';

export const seo = JSON.parse(readFileSync(new URL('../content/seo.json', import.meta.url), 'utf8'));

function platformNames(app, translate) {
  return app.platforms.map(os => os.endsWith(' remote') ? translate(os) : os);
}

// IDs identify the same studio and software across languages. The url is
// the translated landing page, while offers link to the verified listing.
export function entityGraph(site, apps, route, base, lang, translate) {
  const home = route === '/';
  const products = apps.filter(app => home || route === '/apps/' + app.slug + '/');
  if (!products.length) return '';

  const {domain, name, email} = site.brand;
  const studio = {
    '@type':'Organization', '@id':domain+'/#organization', name, url:domain+base+'/',
    description:translate(seo.intro), email, sameAs:site.social.map(link=>link.href)
  };
  const graph = [studio];
  const items = [];
  for (const app of products) {
    const {applicationCategory, storeName, headline, featureLabel, privacyLabel} = app.discovery;
    const path = '/apps/'+app.slug+'/';
    const id = domain+path+'#software';
    const url = domain+base+path;
    const label = productName(app, translate);
    const alias = storeName || (label!==app.name ? app.name : undefined);
    const status = storeName ? 'Available on the App Store' : app.statusLabel;
    const software = {
      '@type':'SoftwareApplication', '@id':id, name:label, ...(alias ? {alternateName:alias} : {}),
      url, headline:translate(headline), description:translate(app.summary),
      operatingSystem:platformNames(app,translate), applicationCategory,
      featureList:[translate(featureLabel),translate(privacyLabel)],
      creativeWorkStatus:translate(status), publisher:{'@id':studio['@id']}
    };
    // A planned purchase model is not an offer. Only expose published, verified prices.
    if (app.status==='released') {
      if (app.version) software.softwareVersion = app.version;
      software.downloadUrl = app.appStoreUrl;
      if (prices.apps[app.slug]) {
        software.offers = app.storeRegions.map(region=>storeOffer(app,region,lang,translate));
      }
    }
    graph.push(software);
    items.push({'@type':'ListItem', position:items.length+1, url, item:{'@id':id}});
  }
  if (home) graph.push({
    '@type':'ItemList', '@id':domain+base+'/#apps', name:translate('Apps'),
    numberOfItems:items.length, itemListElement:items
  });
  const faq = home ? seo.faq : products[0].support?.faq;
  if (faq?.length) graph.push({
    '@type':'FAQPage', '@id':domain+base+route+'#faq', url:domain+base+route+'#faq', inLanguage:lang,
    ...(!home && {about:items[0].item}),
    mainEntity:faq.map(({q,a})=>({
      '@type':'Question', name:translate(q), acceptedAnswer:{'@type':'Answer', text:translate(a)}
    }))
  });
  const data = JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c');
  return '<script type="application/ld+json">'+data+'</script>';
}

export function llmsText(site, apps, base, lang, translate) {
  const root = site.brand.domain + base;
  const lines = ['# '+site.brand.name, '', '> '+translate(seo.intro), '',
    '## '+translate('Apps'), '', priceNote(lang, translate), ''];
  for (const app of apps) {
    const {storeName, headline, featureLabel, priceLabel, privacyLabel, spec} = app.discovery;
    const label = productName(app, translate) + (storeName ? translate(seo.alias).replace(/^\(/,' (') : '');
    const status = storeName ? 'Available on the App Store' : app.statusLabel;
    lines.push('- ['+label+']('+root+'/apps/'+app.slug+'/): '+[
      translate(status), platformNames(app,translate).join(', '),
      translate(priceLabel), translate(privacyLabel)
    ].join(' · '), '  '+translate(headline)+' · '+translate(spec || featureLabel));
    const offer = storeOffer(app,app.storeRegions?.[0],lang,translate);
    if (offer) lines.push('  - App Store · '+offer.description);
  }
  lines.push('', '## '+translate('Guides & tools'), '');
  for (const item of site.footerLinks.filter(link=>['/geo/','/discover/','/discover/submit/','/ssh/','/privacy/','/support/'].includes(link.href))) {
    lines.push('- ['+translate(item.label)+']('+root+item.href+')');
    if (item.href === '/ssh/') {
      for (const [path, title] of toolLinks) lines.push('  - ['+translate(title)+']('+root+path+')');
    }
  }
  lines.push('', '## '+translate(seo.faqTitle), '');
  for (const {q,a} of seo.faq) lines.push('### '+translate(q),'',translate(a),'');
  if (!base) {
    lines.push('## '+translate('Languages'), '');
    for (const [id,label] of Object.entries(locales)) {
      if (id!=='en') lines.push('- ['+label+']('+root+'/'+id.toLowerCase()+'/llms.txt)');
    }
  }
  return lines.join('\n').trimEnd()+'\n';
}

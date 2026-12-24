import fs from 'node:fs';
import { regions } from '../src/storefront.mjs';
import { locales } from './messages.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const APPS_DIR = path.join(CONTENT_DIR, 'apps');
const ASSETS_DIR = path.join(CONTENT_DIR, 'assets');

const ALLOWED_STATUSES = new Set([
  'released',
  'in_review',
  'beta',
  'in_development',
  'concept',
]);

export function isAvailable(app) {
  return app.status === 'released' || app.websiteAvailable === true;
}

const BUILTIN_ICONS = new Set(['shell', 'pick', 'paper', 'generic']);
const BUILTIN_PREVIEWS = new Set([
  'ai-server-mac',
  'pick-mac',
  'paper-mac',
  'generic',
]);

function assert(cond, msg, errors) {
  if (!cond) errors.push(msg);
}

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function readJson(filePath, errors) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    errors.push(`Invalid JSON in ${path.relative(ROOT, filePath)}: ${err.message}`);
    return null;
  }
}

function assetExists(assetUrlPath, slug) {
  if (!isNonEmptyString(assetUrlPath) || !assetUrlPath.startsWith('/assets/' + slug + '/')) return false;
  const rel = assetUrlPath.slice('/assets/'.length);
  if (!rel || rel.includes('..')) return false;
  return fs.statSync(path.join(ASSETS_DIR, rel), { throwIfNoEntry: false })?.isFile() === true;
}

export function validateAll() {
  const errors = [];

  const sitePath = path.join(CONTENT_DIR, 'site.json');
  assert(fs.existsSync(sitePath), 'Missing content/site.json', errors);
  const site = fs.existsSync(sitePath) ? readJson(sitePath, errors) : null;

  if (site) {
    assert(isNonEmptyString(site.brand?.name), 'site.json: brand.name is required', errors);
    assert(isNonEmptyString(site.brand?.domain) && site.brand.domain.startsWith('https://'), 'site.json: brand.domain must start with https://', errors);
    assert(isNonEmptyString(site.brand?.email) && site.brand.email.includes('@'), 'site.json: brand.email must be a valid email', errors);
    assert(isNonEmptyString(site.brand?.featuredSlug), 'site.json: brand.featuredSlug is required', errors);
    assert(Array.isArray(site.navigation) && site.navigation.length > 0, 'site.json: navigation must be non-empty', errors);
    assert(Array.isArray(site.craft?.items) && site.craft.items.length > 0, 'site.json: craft.items must be non-empty', errors);
    assert(Array.isArray(site.pricingPhilosophy?.cards) && site.pricingPhilosophy.cards.length === 3, 'site.json: pricingPhilosophy.cards must have 3 cards', errors);
    assert(Array.isArray(site.letter?.paragraphs) && site.letter.paragraphs.length > 0, 'site.json: letter.paragraphs must be non-empty', errors);
  }

  assert(fs.existsSync(APPS_DIR), 'Missing content/apps directory', errors);
  const appFiles = fs.existsSync(APPS_DIR)
    ? fs.readdirSync(APPS_DIR).filter((f) => f.endsWith('.json')).sort()
    : [];

  assert(appFiles.length > 0, 'content/apps must contain at least one app manifest', errors);

  const apps = [];
  const seenSlugs = new Set();
  const seenOrders = new Set();

  for (const file of appFiles) {
    const filePath = path.join(APPS_DIR, file);
    const rel = path.relative(ROOT, filePath);
    const app = readJson(filePath, errors);
    if (!app) continue;

    assert(isNonEmptyString(app.slug) && /^[a-z0-9-]+$/.test(app.slug), `${rel}: slug must match ^[a-z0-9-]+$`, errors);
    assert(app.slug === path.basename(file, '.json'), `${rel}: filename must match slug (${app.slug}.json)`, errors);
    if (seenSlugs.has(app.slug)) errors.push(`${rel}: duplicate slug "${app.slug}"`);
    seenSlugs.add(app.slug);

    assert(Number.isInteger(app.order) && app.order >= 1, `${rel}: order must be an integer >= 1`, errors);
    if (seenOrders.has(app.order)) errors.push(`${rel}: duplicate order ${app.order}`);
    seenOrders.add(app.order);

    for (const field of ['name', 'shortName', 'category', 'tagline', 'statusLabel', 'pitch', 'summary']) {
      assert(isNonEmptyString(app[field]), `${rel}: ${field} is required`, errors);
    }
    if (app.pageTitle !== undefined) {
      assert(isNonEmptyString(app.pageTitle), `${rel}: pageTitle must be a non-empty string`, errors);
    }
    if (isNonEmptyString(app.pitch)) {
      assert(app.pitch.length <= 90, `${rel}: pitch must be <= 90 characters (got ${app.pitch.length})`, errors);
    }

    assert(ALLOWED_STATUSES.has(app.status), `${rel}: status "${app.status}" not in ${[...ALLOWED_STATUSES].join(', ')}`, errors);
    assert(Array.isArray(app.platforms) && app.platforms.length > 0, `${rel}: platforms must be a non-empty array`, errors);

    if (app.websiteAvailable !== undefined) {
      assert(typeof app.websiteAvailable === 'boolean' && (!app.websiteAvailable || isNonEmptyString(app.productUrl)),
        `${rel}: websiteAvailable must be a boolean and requires productUrl when true`, errors);
    }
    if (app.productUrl !== undefined) {
      const productSite = /^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.lesstk\.app\/$/;
      const externalSites = {
        quaver: 'https://lesstk.com/en/quaver',
        tendea: 'https://tendea.app/',
        easyread: 'https://github.com/RickyW0529/EasyRead'
      };
      assert(isNonEmptyString(app.productUrl) && (productSite.test(app.productUrl) || externalSites[app.slug] === app.productUrl),
        `${rel}: productUrl must be a verified HTTPS product homepage`, errors);
    }
    if (app.productLocales !== undefined) {
      const map = app.productLocales;
      assert(typeof app.productUrl === 'string' && app.productUrl.endsWith('/') && map && typeof map === 'object' && !Array.isArray(map)
        && Object.entries(map).every(([lang, segment]) => Object.hasOwn(locales, lang) && lang !== 'en'
          && typeof segment === 'string' && /^[a-z]{2,3}(?:-[a-z0-9]+)*$/.test(segment)),
        `${rel}: productLocales requires a product homepage and a single directory per locale`, errors);
    }
    if (app.practiceUrl !== undefined) {
      assert(app.slug === 'quaver' && app.practiceUrl === 'https://lesstk.com/en',
        `${rel}: practiceUrl must be the Quaver practice site`, errors);
    }
    if (app.demo !== undefined) {
      const demo = app.demo;
      assert(assetExists(demo?.src, app.slug) && demo.src.endsWith('.mp4'),
        `${rel}: demo.src must be a local MP4`, errors);
      assert(assetExists(demo?.poster, app.slug) && /\.(jpg|webp|png)$/.test(demo.poster),
        `${rel}: demo.poster must be a local image`, errors);
      assert(isNonEmptyString(demo?.caption) && isNonEmptyString(demo?.description),
        `${rel}: demo caption and description are required`, errors);
    }

    if (app.storeRegions !== undefined) {
      const codes = app.storeRegions;
      assert(Array.isArray(codes) && codes.length > 0 && codes.every(code => regions.includes(code))
        && new Set(codes).size === codes.length && codes.includes('CN') === !!app.appStoreUrlCN
        && app.status === 'released' && String(app.appStoreUrl).startsWith('https://apps.apple.com/'+codes[0].toLowerCase()+'/app/'),
        `${rel}: check storeRegions against the default listing and mainland China URL`, errors);
    }
    if (app.appStoreUrlCN !== undefined) {
      const primaryId = String(app.appStoreUrl).match(/\/id([0-9]+)\/?(?:[?#]|$)/)?.[1];
      const chinaId = String(app.appStoreUrlCN).match(/^https:\/\/apps\.apple\.com\/cn\/app\/(?:[^/?#\s]+\/)?id([0-9]+)\/?$/)?.[1];
      assert(app.status === 'released' && isNonEmptyString(app.appStoreUrlCN) && primaryId && primaryId === chinaId,
        `${rel}: appStoreUrlCN must point to the same released app on the China mainland App Store`, errors);
    }
    if (app.status !== 'released') {
      assert(app.appStoreUrl === '', `${rel}: appStoreUrl must be empty unless status === "released"`, errors);
    } else {
      assert(isNonEmptyString(app.appStoreUrl) && /^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[^/?#\s]+\/)?id[0-9]+\/?(?:[?#]\S*)?$/.test(app.appStoreUrl), `${rel}: released app requires a valid https://apps.apple.com/ appStoreUrl`, errors);
    }

    for (const key of ['headline', 'featureLabel', 'priceLabel', 'privacyLabel', 'applicationCategory']) {
      assert(isNonEmptyString(app.discovery?.[key]), `${rel}: discovery.${key} is required`, errors);
    }
    assert(app.pricing && isNonEmptyString(app.pricing.model) && isNonEmptyString(app.pricing.summary), `${rel}: pricing.model and pricing.summary are required`, errors);
    assert(Array.isArray(app.pricing?.highlights), `${rel}: pricing.highlights must be an array`, errors);

    if (app.icon?.type === 'builtin') {
      assert(BUILTIN_ICONS.has(app.icon.variant), `${rel}: unknown builtin icon variant "${app.icon.variant}"`, errors);
    } else if (app.icon?.type === 'image') {
      assert(assetExists(app.icon.src, app.slug), `${rel}: icon image not found under content/assets: ${app.icon.src}`, errors);
    } else {
      errors.push(`${rel}: icon.type must be "builtin" or "image"`);
    }

    if (app.preview?.type === 'builtin') {
      assert(BUILTIN_PREVIEWS.has(app.preview.variant), `${rel}: unknown builtin preview variant "${app.preview.variant}"`, errors);
    } else if (app.preview?.type === 'image') {
      assert(assetExists(app.preview.src, app.slug), `${rel}: preview image not found under content/assets: ${app.preview.src}`, errors);
      for (const src of Object.values(app.preview.localizedSrc ?? {})) {
        assert(assetExists(src, app.slug), `${rel}: missing localized preview image: ${src}`, errors);
      }
      assert(isNonEmptyString(app.preview.alt), `${rel}: preview.alt is required for image previews`, errors);
      const second = app.preview.companion;
      if (second) {
        for (const src of [second.src, ...Object.values(second.localizedSrc ?? {})]) {
          assert(isNonEmptyString(src) && assetExists(src, app.slug), `${rel}: missing companion image: ${src}`, errors);
        }
        assert(isNonEmptyString(second.alt) && isNonEmptyString(second.caption), `${rel}: companion requires both alt and caption`, errors);
      }
    } else if (app.preview?.type !== 'none') {
      errors.push(`${rel}: preview.type must be "builtin", "image", or "none"`);
    }

    assert(Array.isArray(app.highlights) && app.highlights.length >= 1 && app.highlights.length <= 6, `${rel}: highlights must contain 1-6 items`, errors);
    for (const [idx, item] of (app.highlights || []).entries()) {
      assert(isNonEmptyString(item?.lead), `${rel}: highlights[${idx}].lead is required`, errors);
    }

    assert(app.privacy && isNonEmptyString(app.privacy.summary), `${rel}: privacy.summary is required`, errors);
    assert(Array.isArray(app.privacy?.bullets) && app.privacy.bullets.length >= 1, `${rel}: privacy.bullets must have at least 1 item`, errors);

    apps.push(app);
  }

  if (site?.brand?.featuredSlug) {
    assert(seenSlugs.has(site.brand.featuredSlug), `site.json: brand.featuredSlug "${site.brand.featuredSlug}" does not match any app in content/apps/`, errors);
  }

  apps.sort((a, b) => a.order - b.order);
  return { site, apps, errors };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { apps, errors } = validateAll();
  if (errors.length > 0) {
    console.error('Validation failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }
  console.log(`Validation passed: site.json + ${apps.length} app manifest(s) (${apps.map((a) => a.slug).join(', ')})`);
}

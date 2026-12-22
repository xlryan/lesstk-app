# lesstk.app

Official brand website and product hub for **lesstk** — small, deliberate native apps for iPhone, iPad, and Mac.

Live site: https://lesstk.app

## Contribute a tool to Discover

[Submit a project](https://lesstk.app/discover/submit/) · [Contribution guide](CONTRIBUTING.md) · [中文投稿指南](docs/DISCOVER.zh-Hans.md) · [AI submission guide](skills/lesstk-discover/SKILL.md)

Open a PR with **one** file under `content/discover/`. The browser editor, optional CLI, and CI use a shared validator. Update your existing entry through **Suggest an edit**. The contributor does not need to rebuild the site, edit translations in seven files, send screenshots or maintain any generated HTML.

For reviewers, see the [review and rollout guide](docs/DISCOVER-MAINTAINERS.md). Studio app integrations continue to use [INTEGRATION.md](docs/INTEGRATION.md).

## Architecture

This repository uses a **zero-dependency, data-driven static generator**:

- `content/site.json` — brand metadata, navigation, craft details, pricing philosophy, and maker note
- `content/discover/*.json` — third-party records, separate from studio app listings, prices, support and download links
- `content/apps/*.json` — one JSON manifest per app (`ai-server`, `pick`, `squeeze`, `paper`, etc.)
- `content/assets/<slug>/` — optional real app icons and screenshots copied into `public/assets/<slug>/`
- `src/` — shared stylesheet (`styles.css`) and client script (`app.js`)
- `scripts/validate.mjs` — schema + honesty guardrails validator
- `scripts/build.mjs` — builds `public/` (`index.html`, `/apps/<slug>/`, `/privacy/`, `/support/`, `/apps.json`, `/sitemap.xml`, `/404.html`)
- `docs/INTEGRATION.md` — specification for adding or updating apps in `lesstk.app`
- `docs/ADD_APP_PROMPT.md` — copy-paste AI prompts for integrating other project repositories

## Local Commands

Use Node.js 22. Build before starting the local server.

```bash
# Print a task for the existing app agent, or run a new local Codex task
npm run --silent sync:app -- mood
npm run sync:app -- mood --codex

# Validate all manifests, rebuild public/ and verify generated pages
npm run check

# Preview generated site locally at http://localhost:8080
npm run dev
```

## GEO checker

Use `npm run dev:geo` after building to preview the [GEO checker](http://127.0.0.1:8793/geo/) with its Pages Function. The static server alone cannot run an audit. The tool checks one public HTTPS page, crawler rules and a sitemap. Visitors can download a report, print a PDF and save a comparison in their browser. See [methodology, local checks and referral queries](docs/SEO.md#geo-检测与复测).

## Link previews

The GEO checker generates its own PNG cards. Discover generates PNG cards during the build in each language, using the project name or its ASCII slug, a topic mark and a locale identifier. No uploaded images are required.

Every other indexable route has a localized 1200 × 630 Open Graph illustration and
a separate 1200 × 600 X card. On X, the homepage and app pages use the brand
and app icons from `content/assets/share/`. Other images live in
`content/assets/posters/`. A content hash versions each image URL.

Edit `content/share-titles.json` for headline copy. Tool names come from
the site dictionaries. Run the exporters on a Mac with Chrome, system CJK
fonts and access to Google Fonts for the icon editions. CI uses the checked-in
JPEGs. Set POSTER_DIR to choose the output directory for manual posts.
The default is `/private/tmp/lesstk-posters`. Each language gets titles.csv
and square (1080 × 1080), portrait (1080 × 1350) and story (1080 × 1920)
images for the homepage and eight apps. These files stay outside the website.

```bash
npm ci
node scripts/render-cards.mjs
node scripts/render-posters.mjs
# To export selected languages, append locale IDs such as en zh-Hans.
npm run check
```

Review the artwork at phone width and keep the bottom edge clear of text
for X's title overlay. Commit both the inputs and rebuilt `public/` files.
The build versions image URLs by content and checks both Twitter and Open
Graph tags against the local JPEGs. To preview after deployment, paste the
page URL into the X composer without publishing.

## Daily App Store checks

[Sync App Store prices](https://github.com/xlryan/lesstk-app/actions/workflows/store-sync.yml)
checks five apps across the 14 supported storefronts at 00:37 UTC daily.
Use `npm run store:check` for a read-only check. The scheduled job validates
all eight languages and publishes changed prices and availability. See
[the sync and recovery instructions](docs/SEO.md) for details.

## CI/CD Setup (GitHub Actions → Cloudflare Pages)

Configure the following repository secrets in **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID
- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with **Account → Cloudflare Pages → Edit** permission

Every push to `main` validates manifests, rebuilds `public/`, and deploys to the `lesstk` Cloudflare Pages project.

## Referral and conversion reports

Open the private Cloudflare D1 Studio for `lesstk-site-metrics`. The schema for
new source reporting lives in `scripts/metrics.sql`. Apply it before deploying
the Pages Function. The previous `daily_metrics` and `daily_summary` reports
continue to count visits and App Store clicks.

- `daily_sources` groups engaged visits, deep visits, store clicks, visits with a store click, conversion percentage and X/Bluesky outbound clicks by Beijing date and entry source.
- `source_metrics` groups events by date, source, page or product, and destination. Download targets are `store` and `cn`. Social targets are `x` and `bluesky`. Visit milestones are attributed to the page where each threshold was reached.
- `conversion_pct` counts visits with at least one App Store click divided by engaged visits, multiplied by 100. It does not measure installs. For a longer period use the ratio of summed counts, not the average of daily percentages.

Share links such as `https://lesstk.app/apps/quaver/?utm_source=x` or
`https://lesstk.app/apps/quaver/?utm_source=bluesky`. Place the tag before
any fragment. The first page in a tab sets the source from the tag or the
referrer. Other supported categories are reddit, github, search, chatgpt, perplexity, claude, gemini, copilot, deepseek, doubao, direct
(including missing referrers) and other. Only the category is submitted.
Visits reset after 30 minutes of inactivity or at Beijing midnight. If tab
storage is unavailable, deduplication is limited to a single page load.

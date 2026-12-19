# lesstk.app

Official brand website and product hub for **lesstk** — small, deliberate native apps for iPhone, iPad, and Mac.

Live site: https://lesstk.app

## Architecture

This repository uses a **zero-dependency, data-driven static generator**:

- `content/site.json` — brand metadata, navigation, craft details, pricing philosophy, and maker note
- `content/apps/*.json` — one JSON manifest per app (`ai-server`, `pick`, `squeeze`, `paper`, etc.)
- `content/assets/<slug>/` — optional real app icons and screenshots copied into `public/assets/<slug>/`
- `src/` — shared stylesheet (`styles.css`) and client script (`app.js`)
- `scripts/validate.mjs` — schema + honesty guardrails validator
- `scripts/build.mjs` — builds `public/` (`index.html`, `/apps/<slug>/`, `/privacy/`, `/support/`, `/apps.json`, `/sitemap.xml`, `/404.html`)
- `docs/INTEGRATION.md` — specification for adding or updating apps in `lesstk.app`
- `docs/ADD_APP_PROMPT.md` — copy-paste AI prompts for integrating other project repositories

## Local Commands

```bash
# Print a task for the existing app agent, or run a new local Codex task
npm run --silent sync:app -- mood
npm run sync:app -- mood --codex

# Validate all manifests, rebuild public/ and verify generated pages
npm run check

# Preview generated site locally at http://localhost:8080
npm run dev
```

## CI/CD Setup (GitHub Actions → Cloudflare Pages)

Configure the following repository secrets in **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID
- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with **Account → Cloudflare Pages → Edit** permission

Every push to `main` validates manifests, rebuilds `public/`, and deploys to the `lesstk` Cloudflare Pages project.

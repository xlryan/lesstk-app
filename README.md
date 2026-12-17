# lesstk.app

Official brand website for **lesstk** — small, deliberate native apps for iPhone, iPad, and Mac.

Live site: https://lesstk.app

## Structure

- `public/index.html` — static brand website
- `.github/workflows/deploy.yml` — deploys `public/` to the Cloudflare Pages project `lesstk` on pushes to `main` (and via manual `workflow_dispatch`)

## Local Preview

Open `public/index.html` directly in a browser, or run a local static server:

```bash
python3 -m http.server 8080 --directory public
```

## CI/CD Setup (GitHub Actions → Cloudflare Pages)

Configure the following repository secrets in **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID
- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with **Account → Cloudflare Pages → Edit** permission

Once set, every push to `main` automatically deploys `public/` to the `lesstk` Cloudflare Pages project.

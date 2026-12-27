# NguyenDevs — Profile

Personal portfolio for NguyenDevs (`nguyendevs.com`), built with Vite, vanilla ES modules and plain CSS. Deployed on Vercel with serverless functions for TikTok stats and the music playlist.

## Stack

- Vite 8 (multi-page: `index.html`, `projects.html`)
- Vanilla JavaScript ES modules, no UI framework
- Plain CSS (`src/styles/main.css`, `glass.css`, `background.css`)
- Vercel Functions (`api/`) + optional Upstash Redis cache
- Canvas 2D animated backgrounds

## Requirements

- Node.js 20+ (tested on 24)
- npm

## Setup

```bash
npm install
cp .env.example .env.local   # optional, only for TikTok stats cache
npm run dev                  # Vite dev server (static pages only)
```

### Local API routes

`npm run dev` does **not** run Vercel Functions. To test `/api/*` locally use the Vercel CLI:

```bash
npx vercel dev
```

or `npm run dev:vercel` after installing the CLI globally.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run dev:vercel` | Vercel dev (pages + serverless functions) |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Node test runner) |

## Environment variables

All variables are optional. Without Redis, `/api/tiktok-stats` scrapes the public TikTok profile and falls back to static values when the scrape fails. See `docs/TIKTOK_SETUP.md` and `.env.example`.

| Variable | Purpose |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` (or `KV_REST_API_URL`) | Upstash REST URL for stats cache |
| `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_TOKEN`) | Upstash REST token |

Never commit secrets; `.env*` files are git-ignored except `.env.example`.

## Project layout

```
api/            Vercel serverless functions
lib/            Server helpers (http, redis, timeout, logger, tiktok scrape/cache)
public/         Static assets copied to dist root
src/
  app/          Router, settings, appearance, nav, project slider
  backgrounds/  Canvas backgrounds + shared runtime/pointer/noise
  components/   Music player, settings panels, YouTube engine
  config/       Shared constants and defaults
  services/     Client fetch helpers (music, tiktok)
  styles/       CSS
docs/           Operational docs (TikTok setup)
```

## Deployment

- Build command: `npm run build`
- Output directory: `dist`
- `vercel.json` configures clean URLs, security/cache headers, a daily cron for `/api/tiktok-stats`, and function settings.
- Cache headers: hashed bundles (`/assets/main-*`) are immutable; other `/assets/*` use a short TTL so mutable files like `assets/music/urls.json` refresh quickly.

## Notes

- `NguyenDevs/` (Wallpaper Engine project) and `archive/` are excluded from git and from the production build.

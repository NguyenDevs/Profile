# TikTok Stats — Setup and Operations

`api/tiktok-stats.js` uses a **scrape-only** strategy with a cache and a static fallback:

1. **Scrape (best effort):** fetch the public profile `https://www.tiktok.com/@nguyendevs` with a hard timeout and nested parsing.
2. **Last known good:** Upstash cache (`tiktok:stats:latest`, 30-day retention) served when the scrape fails.
3. **Static fallback:** one named constant, served only when there is no cache.

No TikTok OAuth / client credentials are used or stored. All server configuration is optional.

## Environment variables (optional)

Add in Vercel → Project → Settings → Environment Variables (Production and Preview):

| Variable | Purpose |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` (or `KV_REST_API_URL`) | Upstash REST URL for stats cache + rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_TOKEN`) | Upstash REST token |

Without Redis the endpoint still works: it scrapes live on each cache miss and falls back to the static constant.

## Behaviour

- `GET /api/tiktok-stats` only. Other methods return `405` with `Allow: GET`.
- Response shape: `{ followers_raw, likes_raw, source, updated_at }`.
  - `source: "scraped"` — live scrape succeeded.
  - `source: "cached"` — served from Upstash (fresh cache hit or stale fallback).
  - `source: "fallback"` — nothing live or cached; static constant returned.
- Cache-first: if the Redis entry is younger than 30 minutes it is returned immediately. Otherwise the scraper runs; on failure the stale Redis entry is served.
- Rate limit (when Redis is configured): 30 requests / 60 s per client IP, key `tiktok:ratelimit:<ip>` → `429`.
- Response headers: fresh `s-maxage=21600, stale-while-revalidate=86400`; degraded/fallback `s-maxage=3600`.
- `vercel.json` cron runs daily at 01:00 UTC (`0 1 * * *`), keeping the cache warm.
- `maxDuration` for the function is 30 s in `vercel.json`.

## Troubleshooting

- `source: "scraped"` — live data from the public profile HTML.
- `source: "cached"` — scrape failed (often TikTok WAF challenge from datacenter IPs); last known good served.
- `source: "fallback"` — nothing live or cached; static constant served.
- Check Vercel function logs for JSON lines with `scope` values such as `tiktok.scrape`, `tiktok.cache_read`, `tiktok.ratelimit`.

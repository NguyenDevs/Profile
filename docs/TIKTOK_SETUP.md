# TikTok Stats — Setup and Operations

The app now uses a **hybrid** strategy in `api/tiktok-stats.js`:

1. **Display API (authoritative):** `GET /v2/user/info/` with scope `user.info.stats`.
2. **Scraper (best effort):** hardened profile scrape with a hard timeout and nested parsing, used only when the API path is unavailable.
3. **Last known good:** Upstash cache; served when both live sources fail.
4. **Static fallback:** one named constant, served only when there is no cache.

All secrets are read from environment variables on the server. None are exposed to the client or committed.

## Environment variables (Vercel → Project → Settings → Environment Variables)

Add to **Production** and **Preview**:

| Variable | Purpose |
| --- | --- |
| `TIKTOK_CLIENT_KEY` | TikTok app client key |
| `TIKTOK_CLIENT_SECRET` | TikTok app client secret |
| `TIKTOK_REDIRECT_URI` | Exact registered callback, e.g. `https://www.nguyendevs.com/api/tiktok/callback` |
| `UPSTASH_REDIS_REST_URL` | Upstash REST URL (or `KV_REST_API_URL`) |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash REST token (or `KV_REST_API_TOKEN`) |

Restart/redeploy after adding variables.

## Manual steps (one-time)

1. **Create a TikTok developer account and app**
   - Go to https://developers.tiktok.com/ → Manage apps → Connect an app.
   - App type: **Web**. Note the **Client key** and **Client secret**.
2. **Add products / scopes**
   - Add **Login Kit** (for OAuth) and **Display API**.
   - Required scopes: `user.info.basic`, `user.info.profile`, `user.info.stats`.
   - Submit the app for review if the portal requires it. Add your own TikTok account as a test user while in sandbox if available.
3. **Register the redirect URI**
   - Must be absolute HTTPS, static (no query parameters), under 512 chars.
   - Production: `https://www.nguyendevs.com/api/tiktok/callback`.
   - If you want to run the OAuth consent on a preview, register a *stable* preview alias URL too (per-deployment `*.vercel.app` URLs change and cannot be used reliably).
4. **Set the environment variables** from the table above.
5. **Authorize once (OAuth consent)**
   - While logged into TikTok as `@nguyendevs`, open `https://www.nguyendevs.com/api/tiktok/authorize`.
   - Approve the requested scopes. You will land on the callback page and see “TikTok connected”.
   - The server stores `access_token`, rotating `refresh_token`, `open_id`, `scope`, and expiry timestamps in Upstash under `tiktok:oauth:token`.
6. **Verify**
   - `GET https://www.nguyendevs.com/api/tiktok-stats` should return `"source":"display_api"` with current `followers_raw` / `likes_raw`.
   - The homepage TikTok card should update after the client cache expires (30 minutes) or on a hard refresh.

## Token lifecycle (handled server-side)

- Access token lives 2 hours; refreshed automatically when within 5 minutes of expiry.
- Refresh token lives 180 days and **rotates on every refresh**; the server always persists the newest value.
- A short Redis lock (`tiktok:oauth:refresh-lock`) prevents concurrent refreshes from invalidating each other.
- If the refresh token expires or is revoked, re-run step 5.

## Caching and cron

- Stats cache: `tiktok:stats:latest` (30-day retention for last-known-good).
- Response headers: fresh `s-maxage=21600, stale-while-revalidate=86400`; degraded `s-maxage=3600`.
- `vercel.json` cron runs daily at 01:00 UTC (`0 1 * * *`), which also keeps tokens warm.

## Troubleshooting

- `source: "scraped"` — Display API path unavailable (missing token/env); scraper succeeded (uncommon from datacenter IPs due to TikTok WAF).
- `source: "cached"` — both live sources failed; last known good served.
- `source: "fallback"` — nothing live or cached; static constant served.
- TikTok WAF returns a ~1.5 KB `SlardarWAF` challenge page to datacenter IPs, which is why the scraper alone is not reliable.
- Check Vercel function logs for JSON lines with `scope` values such as `tiktok.display_api`, `tiktok.scrape`, `tiktok.cache_read`, `tiktok.callback`.

# Portfolio Audit — Phase 0

Site: `https://www.nguyendevs.com/` (Vercel, static HTML/CSS/JS + serverless `/api/`).
Branch: `refactor/portfolio-overhaul`.
Method: full read of every HTML/CSS/JS/JSON asset, `api/`, `vercel.json`, `package.json`, and `NguyenDevs/`; static reference tracing; live probes of the deployed site and TikTok. Nothing was modified to produce this document.

This document is the **regression contract**. Phase 2 must keep every behaviour listed in section 1 unless a bug is explicitly reported here (section 6) and approved.

---

## 1. Behaviour inventory (regression contract)

### 1.1 Pages

| URL | Source | Purpose |
| --- | --- | --- |
| `/` | `index.html` | Bio / links / TikTok card |
| `/projects` | `projects.html` (served as `/projects` via `cleanUrls`) | Project showcase |
| `/clock` | `clock.html` | Full-screen Three.js "core block" |

Navigation between pages is intercepted by a client-side SPA router (`assets/js/core/router.js`) except where a full reload is required (clock has no `.wrapper`/`.projects-container`, so the router falls back to `location.href`).

### 1.2 Shared shell (all three pages)

- **Animated background** (`assets/js/core/background.js`):
  - Goo-filtered radial gradients (`.gradient-bg`, `.g1`–`.g5`, `.interactive`) animated in CSS (`moveInCircle`, `moveVertical`, `moveHorizontal`).
  - Cursor-follow bubble: `.interactive` is translated toward the pointer with requestAnimationFrame easing (division by 20).
  - Reduced-motion: gradient animations disabled and opacity lowered (`style.css:192-206`).
- **Background text strip** (`initBgTextStrip`, desktop only `>768px`): picks a random font from `STRIP_FONTS`, random path from `STRIP_PATHS`, animates two stacked "NGUYENDEVS" layers across the viewport with a CRT flicker class, then schedules the next sweep (6–15s sweep, cooldown `max(8000, 30000-longest)`).
- **Bottom navigation** (`assets/js/core/ui.js` `initNavigation`, `updateNavActiveState`): collapsible pill; active item derived from `location.pathname`; clock link carries `data-no-spa` on `clock.html` only.
- **Music player** (`assets/js/components/player.js`):
  - Playlist loaded from `GET /api/music`; falls back to a hardcoded list if the API fails/empty.
  - Track name display `${name} — ${artist}`, time `m:ss`, seekable progress bar, prev/next, play/pause, mute toggle, volume slider (0–1, step 0.01).
  - Persists `music_current_time`, `music_track_index`, `music_track_file`, `music_volume`, `music_paused` in `localStorage`.
  - Autoplay attempt on first click/touch unless user manually paused.
  - Desktop mini-player (`index.html` sidebar) and a fixed expanding player; mobile radial controls; mobile playlist modal (`#mobile-playlist-modal`).
  - Two player DOM copies exist on `index.html` (desktop sidebar + fixed mobile) and are synchronised via `querySelectorAll` for duplicated IDs.
- **SPA router** (`assets/js/core/router.js`):
  - Intercepts local `<a>` clicks (skips external/target/download/`data-no-spa`), fetches target HTML, swaps `.wrapper` / `.projects-container`, copies `<title>`, injects styles/scripts (excluding `main.js`), toggles page-specific scripts, runs a top loading bar (`#page-loader`), restores music playback via `forceMusicPlay` event, calls `initProjectSlider`, `fetchTikTokStats`, `updateNavActiveState`, `syncPlayerElements` after swap.
  - Guards concurrent navigations with `isTransitioning` + `AbortController`.

### 1.3 `index.html` (`/`)

- Sidebar: cover image (`assets/images/cover.webp`, `fetchpriority=high`, `onerror` gradient fallback), avatar (`assets/avatar/avatar.webp`, `onerror` → `og-image.png`), online status pulse, username gradient text, handle, bio with Discord deep link.
- Social buttons: Discord (`883689446422220821`), TikTok (`@nguyendevs`), Facebook (`Nguyendevs`), PayPal (`paypal.me/NguyenDevs`), GitHub.
- Links (all `target=_blank rel=noopener noreferrer`, each icon has an emoji/SVG `onerror`/`display` fallback):
  1. MixelArt YSM Model — Afdian `https://afdian.com/a/6TGESILA?tab=shop`
  2. MixelArt MCModels `https://mcmodels.net/vendors/307/mixelart`
  3. MixelArt Patreon `https://www.patreon.com/user?u=94643123`
  4. MixelArt X `https://x.com/Equilibre256`
  5. YSM Discord `https://discord.gg/ysm-team`
  6. Free Model Repo (GitHub)
  7. ITT Shader (`shrtlk.click/7XhbZ`)
  8. Ko-fi `https://ko-fi.com/nguyendevs`
- Section divider, **TikTok card**: avatar, name "Nguyên Dev", handle `@nguyendevs`, followers/likes (`#tt-followers`, `#tt-likes`), Follow button to `vm.tiktok.com/ZSHE2R4JU/`.
- Footer "Powered by NguyenDevs".

### 1.4 `projects.html` (`/projects`)

- Header + 4 cards: Freesia II (Java, proxy), EcoLens (Kotlin/JS/C++, Android), Sudden-Death (Java, plugin), Orbitalstrike (Java, plugin). Each has platform badge, glow icon, description, language tags, external repo button.
- Desktop: 4-column grid (2 columns ≤1200px). Mobile (≤768px): horizontal slider (`initProjectSlider`) scrolling by `window.innerWidth`, pagination dots, prev/next with disabled state at ends, resets on resize.

### 1.5 `clock.html` (`/clock`)

- Inline style hides `.wrapper`/`.projects-container`, centres `#core-block` at `min(85vw,85vh)`.
- Inline config `window.__coreBlockConfig = { zoom:22, offsetX:0, offsetY:0, speed:0.6, ringAmount:3, particleAmount:3500 }`.
- Loads Three.js r128 (cdnjs), `assets/js/core-block.js`, and the shared shell. The clock div `.clock-page` is empty and unused.
- `core-block.js` creates a self-contained WebGL scene (core mesh, filaments, aura/black-hole, rings, debris, particles), drag-rotate + auto-rotate, intro animation, background End-Sky shader via `endsky-bg.js` (only `NguyenDevs` loads endsky, not the clock page).

### 1.6 `api/` and hosting

- `api/music.js`: Node-style handler; reads `process.cwd()/assets/music`, filters `.mp3`, derives `artist`/`name` by splitting on `' - '` then `' x '`, sorts case-insensitively, `Cache-Control: s-maxage=3600`.
- `api/tiktok-stats.js`: scrapes TikTok profile HTML, three extraction layers (rehydration JSON → regex → SIGI_STATE), Upstash Redis `latest_follower` cache (24h TTL), returns `{followers_raw,likes_raw,source,updated_at}`, `Cache-Control: s-maxage=21600, stale-while-revalidate=86400`.
- `vercel.json`: `cleanUrls`, immutable 1-year cache for `/assets/(.*)`, `api/music.js` `includeFiles: assets/music/**`, daily cron `0 1 * * *` on `/api/tiktok-stats`.
- `assets/js/api/tiktok.js`: client; 30-min `localStorage` cache, `formatShort` (K/M/B with trailing `.0` stripped), fallback `113.8K`/`4.1M` on empty display.

### 1.7 `NguyenDevs/` (Wallpaper Engine)

- `index.html` loads Three r128, `../assets/js/core-block.js`, local `endsky-bg.js`; shows `.info-noise` + `.coming-soon` label block.
- `project.json`: web wallpaper metadata + ~40 properties (core/background/clock/labels/mouse/music groups).
- `preview.gif` preview; `README.md`, `readme.txt` instructions; `assets/css/style.css` timer/clock styling; `assets/js/main.js` + `assets/js/modules/**` (legacy engine implementation).
- `endsky-bg.js`: WebGL full-screen End-Sky shader, reads `window.wallpaperConfig` and `window._threejsRotQ`, `uExposure` from `cfg.exposure`.

---

## 2. Verified TikTok failure analysis

### 2.1 Reproduction

- Direct fetch of `https://www.tiktok.com/@nguyendevs` from this machine returned **HTTP 200, 1,462 bytes**, the `SlardarWAF` "Please wait…" challenge page: `slardarClient: "SlardarWAF"`, `id="_wafchallengeid"`. It contains **no** `__UNIVERSAL_DATA_FOR_REHYDRATION__`, `followerCount`, or `heartCount`.
- `GET https://www.nguyendevs.com/api/tiktok-stats` **timed out with 0 bytes after 25s** (curl `(28)`); `www.nguyendevs.com/` itself returns 200. So the deployed function does not complete promptly.
- `https://nguyendevs.com` (non-www) returns 308 → `https://www.nguyendevs.com/`.

### 2.2 Root causes (evidence)

1. **Scraping is WAF-blocked.** Vercel functions egress from datacenter IPs; TikTok serves the WAF challenge instead of profile HTML. All three parsers in `api/tiktok-stats.js:48-102` therefore find nothing.
2. **No outbound timeout.** The scrape `fetch` (`api/tiktok-stats.js:20-41`) has no `AbortController`, so the function can hang; matches the 25s live timeout.
3. **Parse regression.** Commit `866e1d5` used recursive `deepFind` to reach TikTok's nested `__DEFAULT_SCOPE__ → webapp.user-detail → userInfo.user.stats`; commit `07d6570` replaced it with a shallow top-level key loop (`api/tiktok-stats.js:56-64`) that cannot reach nested stats even when HTML is returned.
4. **Displayed numbers are not live.** `index.html:312,314` hardcode `113.8K`/`4.1M`. The client fetch (`assets/js/api/tiktok.js:32-53`) has no timeout; when the API hangs the `.catch` never runs, so the hardcoded or stale `localStorage` value remains. Fallback constants also live in `api/tiktok-stats.js:13-17`.
5. **Provenance:** hardcoded fallback → 30-min `localStorage` → live (never reached).

### 2.3 Current public API (researched)

- `GET https://open.tiktokapis.com/v2/user/info/?fields=...` with `Authorization: Bearer <access_token>`; stats fields `follower_count`, `following_count`, `likes_count`, `video_count` need scope `user.info.stats`; response shape `data.user`.
- OAuth: `POST https://open.tiktokapis.com/v2/oauth/token/` (`application/x-www-form-urlencoded`) with `client_key`, `client_secret`, `code`, `grant_type=authorization_code`, `redirect_uri`; refresh with `grant_type=refresh_token`, `refresh_token`.
- Access token 2h; refresh token 180d; **refresh tokens rotate** — persist the returned `refresh_token` every time or the user must re-authorise.
- Sources: developers.tiktok.com Display API "Get User Info", "Manage OAuth Access Tokens", "Get a User Access Token", "Refresh a User Access Token" (fetched 2026-12-10).

---

## 3. Unused assets, files, dependencies

| Item | Evidence | Verdict |
| --- | --- | --- |
| `assets/svg/{server,project,plugin,menu,android,main,close}.svg` | No reference in any HTML/CSS/JS (grep for filenames and `assets/svg` = 0) | Unused (7 files) |
| `NguyenDevs/assets/js/main.js` | Not loaded by `NguyenDevs/index.html` | Unused |
| `NguyenDevs/assets/js/modules/**` (`WallpaperEngine`, `SceneManager`, `RingSystem`, `ParticleSystem`, `DebrisSystem`, `CoreSystem`, `InputController`, `Utils`, `core/*`) | No `<script>` or import references them; `index.html` loads only `core-block.js` + `endsky-bg.js` | Unused (legacy implementation superseded by `core-block.js`) |
| `.stats-bar`, `.stat`, `.stat-val`, `.stat-lbl`, `.stat-icon` (`style.css:520-552`) | No matching class in any HTML | Unused CSS |
| `.kofi-card`, `.kofi-icon`, `.kofi-text` (`style.css:783-812`) | No matching markup | Unused CSS |
| `.coming-soon` (root `style.css:1864-1897`) | Only used by `NguyenDevs/index.html`, which loads its own `style.css`; unused by root pages | Unused in root |
| `.clock-page` | `clock.html:171` empty div, no CSS/JS references | Unused markup |
| `window.app` (`assets/js/main.js:33-36`) | Never referenced | Debug dead code |
| `package.json` `main: "index.js"` | No `index.js` | Naming/dead |
| `package.json` `test` script | Stub that always exits 1 | Placeholder |
| `node_modules/` (28 files) | Tracked in git (`git ls-files node_modules`) | Must be ignored, not tracked |
| `.idea/{workspace,vcs,discord}.xml` | Tracked | IDE metadata, should be ignored |

Dependency check: `@upstash/redis` is used by `api/tiktok-stats.js`; `uncrypto` is its transitive dep. No other npm dependencies.

---

## 4. Duplicated logic / naming / SOLID

- **Player markup duplicated** in `index.html` (twice), `clock.html`, `projects.html`, producing duplicate IDs (`#player-track-name`, `#player-current-time`, `#player-duration`, `#player-play-pause`, `#player-next`, `#player-prev`, `#player-volume`, `#vol-icon`, `#player-playlist`, …). Invalid HTML; `player.js` works around it with `querySelectorAll` (`cacheDuplicateEls`) and ad-hoc per-element updates.
- **Playlist default duplicated:** hardcoded list in `player.js:1-10` duplicates what `/api/music` derives from the directory; it is missing `Txmy - Ethereal.mp3` and uses `VØJ` while the file is `VOJ` (see section 6).
- **WebGL logic duplicated:** `assets/js/core-block.js` reimplements the `NguyenDevs/assets/js/modules/**` classes inline. Two sources of truth for the same scene.
- **CSS duplication:** `.playlist-item` block defined twice (`style.css:1276-1295` and `1304-1327`); `html { scroll-behavior }` repeated (`33-34`, `275`); `.coming-soon` defined twice (`1864-1897`).
- **API style inconsistency:** `api/music.js` uses CommonJS `res.status().json()`; `api/tiktok-stats.js` uses Web `Request`/`Response`; both use ESM `import` while `package.json` sets `"type": "commonjs"` (unverified on Vercel — see section 6).
- **SOLID violations:** `api/tiktok-stats.js` mixes transport, scraping, parsing, caching and fallback in one function; `player.js` mixes state, persistence, DOM querying and event delegation; `core-block.js` is a single IIFE containing engine, systems and UI wiring.
- **Magic values:** repeated `768`, `1024`, colours, durations, keys (`music_*`, `latest_follower`), status strings (`tiktok`/`cached`/`fallback`) scattered.
- **Naming:** mixed conventions (`d*`/`m*` element prefixes, `autoCollapse` vs `mobilePlayerExpanded`, `latest_follower` vs a stats object), and Vietnamese comments mixed with English.

---

## 5. Dynamic-reference check (before declaring anything unused)

Checked and confirmed as live/used:
- `/api/music` → `assets/js/components/player.js:24`; directory filenames are the real source of track order/names (including `Txmy - Ethereal.mp3`, which is absent from the hardcoded fallback).
- `assets/music/*.mp3` → loaded via `assets/music/${track.file}` (`player.js:217`) from API filenames.
- `assets/project_icon/*.webp` (4 files) → `projects.html` `<img src>`.
- `assets/link/*.webp` (7 files) → `index.html` link icons.
- `assets/images/cover.webp`, `assets/images/og-image.png`, `assets/avatar/avatar.webp` → HTML/OG/avatar/TikTok card.
- `assets/favicon/*` → HTML `<link>`s; `site.webmanifest` → manifest.
- `assets/css/core-block.css` and `assets/js/core-block.js` → `clock.html` and `NguyenDevs/index.html`.
- `NguyenDevs/preview.gif` → `project.json` `preview`.
- `vercel.json` `functions.includeFiles: assets/music/**` is required for `api/music.js` to see MP3s.
- Wallpaper Engine: `project.json` property keys are the dynamic contract WE reads.

Not dynamically referenced: the SVG icon set, `NguyenDevs` modules/main.js, the CSS selectors and `.clock-page` listed in section 3.

---

## 6. Bugs found during audit (reported, not silently changed)

1. **TikTok counts are not live and can hang** (sections 2.1–2.3).
2. **Filename mismatch:** `player.js:9`/`:178` use `VØJ x Narvent - Memory Reboot.mp3`; on-disk file is `VOJ x Narvent - Memory Reboot.mp3`. Failure mode: hardcoded fallback track 404s and default-track lookup misses when the API is unavailable.
3. **Manifest broken:** `assets/favicon/site.webmanifest` points to root `/android-chrome-*.png` (files are under `assets/favicon/`), has empty `name`/`short_name`, and white `theme_color`/`background_color` instead of the dark theme.
4. **Duplicate IDs** from copied player markup (invalid HTML; fragile DOM access).
5. **`node_modules/` + `.idea/` tracked; no `.gitignore`** — violates the stated requirement.
6. **`NguyenDevs/` is not self-contained:** `index.html:15,32` reference `../assets/css/core-block.css` and `../assets/js/core-block.js`.
7. **Wallpaper Engine properties are inert:** no `wallpaperPropertyListener`/`applyUserProperties` exists anywhere, so none of the `project.json` sliders/bools/text inputs reach `window.wallpaperConfig`; only `__coreBlockConfig` (clock page) feeds `core-block.js`.
8. **Clock SPA link:** from `index.html`/`projects.html` the Clock nav link lacks `data-no-spa`, so the router fetches `clock.html`, finds no swappable container, then hard-reloads — a wasted fetch + loader flash.
9. **Serverless config uncertainty:** ESM `import` in `.js` with `"type": "commonjs"`, and mixed handler styles, need verification on a preview deployment.
10. **`cf: { cacheEverything: false }`** is a Cloudflare-only fetch option, ignored on Vercel.
11. **Comments:** code contains comments and one Vietnamese comment (`tiktok.js:3`); to be removed in the refactor per rules.
12. **Third-party script without SRI:** Three.js r128 loaded from cdnjs (`clock.html`, `NguyenDevs/index.html`).

---

## 7. Proposed target architecture

Stack decision (approved): **vanilla ES modules + Vercel serverless now**, migrated to **Vite (multi-page)** during Phase 2; Phase 3 may add motion/WebGL libraries as needed. Reasons: Vite gives bundling, hashing and asset handling without changing public URLs; keeping pages as separate HTML entries preserves SEO/OG and `cleanUrls`.

```
assets/js/
  main.js
  config/        site.js        constants: selectors, storage keys, breakpoints
                 player.js      playlist fallback, storage keys, defaults
                 tiktok.js      API path, cache TTL, fallback constants
  core/          dom.js         null-safe query helpers
                 router.js      SPA navigation
                 nav.js         bottom nav
                 background.js  gradient + strip
                 projectSlider.js
  components/    player.js      one player component, no duplicate IDs
                 tiktokCard.js  rendering + formatting
  services/      musicApi.js    fetch adapter (injectable)
                 tiktokApi.js   fetch adapter (injectable, timeout)
assets/css/      tokens.css, base.css, components/*.css, pages/*.css
api/
  _lib/          http.js        response helpers + CORS + cache headers
                 redis.js       Upstash client + typed get/set
                 logger.js      structured logging (no secrets)
                 tiktokOauth.js OAuth URL, code exchange, refresh+rotation lock
                 tiktokApi.js   Display API client
                 tiktokParse.js hardened scraper parser (fallback path)
                 cache.js       last-known-good read/write
  tiktok-stats.js
  tiktok/authorize.js
  tiktok/callback.js
  music.js
NguyenDevs/
  assets/js/core-block.js        vendored copy (self-contained)
  assets/css/core-block.css      vendored copy
  config bridge → window.wallpaperPropertyListener → wallpaperConfig
```

SOLID application that has a real purpose: single-responsibility server modules; injectable `fetch`/cache for testability; UI components isolated from data access and configuration; no framework or abstraction without a concrete consumer.

---

## 8. Roadmap

- **Phase 1 (approved: hybrid):** harden scraper (timeout, nested parse, last-known-good, logs) **and** add official Display API (`/v2/user/info/`, `user.info.stats`) with OAuth + Upstash token rotation as the authoritative source; stop for preview verification.
- **Phase 2:** Vite multi-page migration; module/CSS split; remove confirmed dead code/assets; merge duplication; fix reported bugs; `.gitignore`; before/after check of every section-1 item.
- **Phase 3:** 2–3 design directions, then implementation preserving features/URLs/SEO/OG, responsiveness, `prefers-reduced-motion`, and `NguyenDevs/` standalone WE support.

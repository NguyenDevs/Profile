export const TIKTOK_PROFILE_URL = 'https://www.tiktok.com/@nguyendevs'

export const SCRAPE_TIMEOUT_MS = 5000
export const REQUEST_TIMEOUT_MS = 8000
export const REDIS_TIMEOUT_MS = 3000
export const STATS_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60
export const STATS_REFRESH_AFTER_MS = 30 * 60 * 1000
export const RATE_LIMIT_WINDOW_SECONDS = 60
export const RATE_LIMIT_MAX_REQUESTS = 30

export const FALLBACK_STATS = {
  followers: 113799,
  likes: 4082986,
}

export const REDIS_KEYS = {
  stats: 'tiktok:stats:latest',
  rateLimit: 'tiktok:ratelimit',
}

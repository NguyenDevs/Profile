export const TIKTOK_AUTHORIZE_URL = 'https://www.tiktok.com/v2/auth/authorize/'
export const TIKTOK_TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/'
export const TIKTOK_USER_INFO_URL = 'https://open.tiktokapis.com/v2/user/info/'
export const TIKTOK_PROFILE_URL = 'https://www.tiktok.com/@nguyendevs'

export const TIKTOK_SCOPES = ['user.info.basic', 'user.info.profile', 'user.info.stats']
export const TIKTOK_USER_FIELDS = [
  'open_id',
  'union_id',
  'avatar_url',
  'display_name',
  'username',
  'follower_count',
  'following_count',
  'likes_count',
  'video_count',
]

export const ACCESS_TOKEN_SKEW_MS = 5 * 60 * 1000
export const REFRESH_LOCK_TTL_SECONDS = 30
export const REFRESH_WAIT_ATTEMPTS = 6
export const REFRESH_WAIT_INTERVAL_MS = 400
export const OAUTH_STATE_TTL_SECONDS = 10 * 60
export const STATS_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60
export const REQUEST_TIMEOUT_MS = 8000
export const SCRAPE_TIMEOUT_MS = 5000
export const REDIS_TIMEOUT_MS = 3000
export const TOKEN_FLOW_TIMEOUT_MS = 12000

export const FALLBACK_STATS = {
  followers: 113799,
  likes: 4082986,
}

export const REDIS_KEYS = {
  oauthToken: 'tiktok:oauth:token',
  refreshLock: 'tiktok:oauth:refresh-lock',
  stats: 'tiktok:stats:latest',
  oauthState: (state) => `tiktok:oauth:state:${state}`,
}

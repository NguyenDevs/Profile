const STATS_URL = '/api/tiktok-stats'
const CACHE_KEY = 'tt_stats_cache'
const CACHE_TTL_MS = 30 * 60 * 1000
const REQUEST_TIMEOUT_MS = 8000
const FALLBACK_FOLLOWERS = 113799
const FALLBACK_LIKES = 4082986

const FOLLOWERS_ELEMENT_ID = 'tt-followers'
const LIKES_ELEMENT_ID = 'tt-likes'

function trimDecimal(value) {
  return value.toFixed(1).replace(/\.0$/, '')
}

function formatShort(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) return '0'
  if (num >= 1_000_000_000) return `${trimDecimal(num / 1_000_000_000)}B`
  if (num >= 1_000_000) return `${trimDecimal(num / 1_000_000)}M`
  if (num >= 1_000) return `${trimDecimal(num / 1_000)}K`
  return num.toLocaleString('en-US')
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeCache(followers, likes) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ followers, likes, timestamp: Date.now() }))
  } catch {
    return
  }
}

function render(followerEl, likesEl, followers, likes) {
  followerEl.textContent = formatShort(followers)
  likesEl.textContent = formatShort(likes)
}

async function requestStats() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(STATS_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`stats_http_${response.status}`)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchTikTokStats() {
  const followerEl = document.getElementById(FOLLOWERS_ELEMENT_ID)
  const likesEl = document.getElementById(LIKES_ELEMENT_ID)
  if (!followerEl || !likesEl) return

  const cached = readCache()
  if (cached) {
    render(followerEl, likesEl, cached.followers, cached.likes)
    if (Date.now() - cached.timestamp < CACHE_TTL_MS) return
  }

  try {
    const data = await requestStats()
    const followers = Number(data.followers_raw) || FALLBACK_FOLLOWERS
    const likes = Number(data.likes_raw) || FALLBACK_LIKES
    render(followerEl, likesEl, followers, likes)
    writeCache(followers, likes)
  } catch (error) {
    console.warn('[TikTok] stats unavailable:', error.message)
    if (!cached) render(followerEl, likesEl, FALLBACK_FOLLOWERS, FALLBACK_LIKES)
  }
}

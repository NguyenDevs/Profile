import { fetchJson } from './http.js'
import {
  TIKTOK_STATS_ENDPOINT,
  TIKTOK_CACHE_KEY,
  TIKTOK_CACHE_TTL_MS,
  TIKTOK_REQUEST_TIMEOUT_MS,
  TIKTOK_FOLLOWERS_ELEMENT_ID,
  TIKTOK_LIKES_ELEMENT_ID,
  TIKTOK_FALLBACK,
} from '../config/tiktok.js'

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
    const raw = localStorage.getItem(TIKTOK_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeCache(followers, likes, source, updatedAt) {
  try {
    localStorage.setItem(
      TIKTOK_CACHE_KEY,
      JSON.stringify({ followers, likes, source, updatedAt, timestamp: Date.now() }),
    )
  } catch {
    return
  }
}

function render(followerEl, likesEl, followers, likes, source) {
  followerEl.textContent = formatShort(followers)
  likesEl.textContent = formatShort(likes)
  followerEl.classList.remove('is-loading')
  likesEl.classList.remove('is-loading')

  const stats = document.getElementById('tiktok-stats')
  if (stats) {
    stats.setAttribute('aria-busy', 'false')
    stats.dataset.source = source
    if (source === 'fallback') {
      stats.title = 'Showing offline estimate'
    } else {
      stats.removeAttribute('title')
    }
  }
}

export async function fetchTikTokStats() {
  const followerEl = document.getElementById(TIKTOK_FOLLOWERS_ELEMENT_ID)
  const likesEl = document.getElementById(TIKTOK_LIKES_ELEMENT_ID)
  if (!followerEl || !likesEl) return

  const cached = readCache()
  if (cached) {
    render(followerEl, likesEl, cached.followers, cached.likes, cached.source || 'cached')
    if (Date.now() - cached.timestamp < TIKTOK_CACHE_TTL_MS) return
  }

  try {
    const data = await fetchJson(TIKTOK_STATS_ENDPOINT, { timeoutMs: TIKTOK_REQUEST_TIMEOUT_MS })
    const followers = Number(data.followers_raw) || TIKTOK_FALLBACK.followers
    const likes = Number(data.likes_raw) || TIKTOK_FALLBACK.likes
    const source = typeof data.source === 'string' ? data.source : 'unknown'
    render(followerEl, likesEl, followers, likes, source)
    writeCache(followers, likes, source, data.updated_at)
  } catch (error) {
    console.warn('[TikTok] stats unavailable:', error.message)
    if (!cached) render(followerEl, likesEl, TIKTOK_FALLBACK.followers, TIKTOK_FALLBACK.likes, 'fallback')
  }
}

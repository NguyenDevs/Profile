import { sendJson } from '../lib/http.js'
import { withTimeout } from '../lib/timeout.js'
import { getRedis } from '../lib/redis.js'
import { logError } from '../lib/logger.js'
import { scrapeProfileStats } from '../lib/tiktok/scraper.js'
import { readCachedStats, writeCachedStats } from '../lib/tiktok/cache.js'
import { isRateLimited } from '../lib/tiktok/rateLimit.js'
import {
  FALLBACK_STATS,
  REDIS_TIMEOUT_MS,
  STATS_REFRESH_AFTER_MS,
} from '../lib/tiktok/constants.js'

const FRESH_CACHE_CONTROL = 's-maxage=21600, stale-while-revalidate=86400'
const STALE_CACHE_CONTROL = 's-maxage=3600'

function statsPayload(stats, source, updatedAt) {
  return {
    followers_raw: stats.followers,
    likes_raw: stats.likes,
    source,
    updated_at: updatedAt || new Date().toISOString(),
  }
}

function isFresh(cached) {
  if (!cached || !cached.updatedAt) return false
  const updated = Date.parse(cached.updatedAt)
  if (!Number.isFinite(updated)) return false
  return Date.now() - updated < STATS_REFRESH_AFTER_MS
}

function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim()
  }
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || ''
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    sendJson(res, { error: 'method_not_allowed' }, { status: 405 })
    return
  }

  let redis = null
  try {
    redis = getRedis()
  } catch (error) {
    logError('tiktok.redis_init', error)
  }

  if (redis) {
    try {
      const limited = await isRateLimited(redis, getClientIp(req))
      if (limited) {
        sendJson(res, { error: 'rate_limited' }, { status: 429, cacheControl: 'no-store' })
        return
      }
    } catch (error) {
      logError('tiktok.ratelimit', error)
    }
  }

  let cached = null
  if (redis) {
    try {
      cached = await withTimeout(() => readCachedStats(redis), REDIS_TIMEOUT_MS, 'redis_cache_read')
    } catch (error) {
      logError('tiktok.cache_read', error)
    }
  }

  if (cached && cached.followers > 0 && isFresh(cached)) {
    sendJson(res, statsPayload(cached, 'cached', cached.updatedAt), { cacheControl: FRESH_CACHE_CONTROL })
    return
  }

  let live = null
  try {
    live = await scrapeProfileStats()
  } catch (error) {
    logError('tiktok.scrape', error)
  }

  if (live) {
    let updatedAt = new Date().toISOString()
    if (redis) {
      try {
        const written = await withTimeout(() => writeCachedStats(redis, live), REDIS_TIMEOUT_MS, 'redis_cache_write')
        if (written?.updatedAt) updatedAt = written.updatedAt
      } catch (error) {
        logError('tiktok.cache_write', error)
      }
    }
    sendJson(res, statsPayload(live, 'scraped', updatedAt), { cacheControl: FRESH_CACHE_CONTROL })
    return
  }

  if (cached && cached.followers > 0) {
    sendJson(res, statsPayload(cached, 'cached', cached.updatedAt), { cacheControl: STALE_CACHE_CONTROL })
    return
  }

  sendJson(res, statsPayload(FALLBACK_STATS, 'fallback'), { cacheControl: STALE_CACHE_CONTROL })
}

import { sendEmpty, sendJson } from '../lib/http.js'
import { withTimeout } from '../lib/timeout.js'
import { getRedis } from '../lib/redis.js'
import { logError } from '../lib/logger.js'
import { getValidAccessToken } from '../lib/tiktok/oauth.js'
import { fetchDisplayStats } from '../lib/tiktok/api.js'
import { scrapeProfileStats } from '../lib/tiktok/scraper.js'
import { readCachedStats, writeCachedStats } from '../lib/tiktok/cache.js'
import {
  FALLBACK_STATS,
  REDIS_TIMEOUT_MS,
  TOKEN_FLOW_TIMEOUT_MS,
} from '../lib/tiktok/constants.js'

const FRESH_CACHE_CONTROL = 's-maxage=21600, stale-while-revalidate=86400'
const STALE_CACHE_CONTROL = 's-maxage=3600'

async function resolveLiveStats(redis) {
  if (redis) {
    try {
      const accessToken = await withTimeout(
        () => getValidAccessToken(redis),
        TOKEN_FLOW_TIMEOUT_MS,
        'tiktok_token',
      )
      if (accessToken) {
        const stats = await fetchDisplayStats(accessToken)
        return { ...stats, source: 'display_api' }
      }
    } catch (error) {
      logError('tiktok.display_api', error)
    }
  }

  try {
    const stats = await scrapeProfileStats()
    if (stats) return { ...stats, source: 'scraped' }
  } catch (error) {
    logError('tiktok.scrape', error)
  }

  return null
}

function statsPayload(stats, source, updatedAt) {
  return {
    followers_raw: stats.followers,
    likes_raw: stats.likes,
    source,
    updated_at: updatedAt || new Date().toISOString(),
  }
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    sendEmpty(res, 204)
    return
  }

  let redis = null
  try {
    redis = getRedis()
  } catch (error) {
    logError('tiktok.redis_init', error)
  }

  const live = await resolveLiveStats(redis)
  if (live) {
    if (redis) {
      try {
        await withTimeout(() => writeCachedStats(redis, live), REDIS_TIMEOUT_MS, 'redis_cache_write')
      } catch (error) {
        logError('tiktok.cache_write', error)
      }
    }
    sendJson(res, statsPayload(live, live.source), { cacheControl: FRESH_CACHE_CONTROL })
    return
  }

  if (redis) {
    try {
      const cached = await withTimeout(() => readCachedStats(redis), REDIS_TIMEOUT_MS, 'redis_cache_read')
      if (cached) {
        sendJson(res, statsPayload(cached, 'cached', cached.updatedAt), { cacheControl: STALE_CACHE_CONTROL })
        return
      }
    } catch (error) {
      logError('tiktok.cache_read', error)
    }
  }

  sendJson(res, statsPayload(FALLBACK_STATS, 'fallback'), { cacheControl: STALE_CACHE_CONTROL })
}

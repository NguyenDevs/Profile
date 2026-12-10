import { CORS_HEADERS, jsonResponse } from '../lib/http.js'
import { getRedis } from '../lib/redis.js'
import { logError } from '../lib/logger.js'
import { getValidAccessToken } from '../lib/tiktok/oauth.js'
import { fetchDisplayStats } from '../lib/tiktok/api.js'
import { scrapeProfileStats } from '../lib/tiktok/scraper.js'
import { readCachedStats, writeCachedStats } from '../lib/tiktok/cache.js'
import { FALLBACK_STATS } from '../lib/tiktok/constants.js'

const FRESH_CACHE_CONTROL = 's-maxage=21600, stale-while-revalidate=86400'
const STALE_CACHE_CONTROL = 's-maxage=3600'

async function resolveLiveStats(redis) {
  if (redis) {
    try {
      const accessToken = await getValidAccessToken(redis)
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

function statsPayload(stats, source) {
  return {
    followers_raw: stats.followers,
    likes_raw: stats.likes,
    source,
    updated_at: new Date().toISOString(),
  }
}

export default async function handler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS })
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
        await writeCachedStats(redis, live)
      } catch (error) {
        logError('tiktok.cache_write', error)
      }
    }
    return jsonResponse(statsPayload(live, live.source), { cacheControl: FRESH_CACHE_CONTROL })
  }

  if (redis) {
    try {
      const cached = await readCachedStats(redis)
      if (cached) {
        return jsonResponse(
          { ...statsPayload(cached, 'cached'), updated_at: cached.updatedAt },
          { cacheControl: STALE_CACHE_CONTROL },
        )
      }
    } catch (error) {
      logError('tiktok.cache_read', error)
    }
  }

  return jsonResponse(statsPayload(FALLBACK_STATS, 'fallback'), { cacheControl: STALE_CACHE_CONTROL })
}

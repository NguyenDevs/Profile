import { REDIS_KEYS, STATS_CACHE_TTL_SECONDS } from './constants.js'

export async function readCachedStats(redis) {
  return redis.get(REDIS_KEYS.stats)
}

export async function writeCachedStats(redis, stats) {
  const value = {
    followers: stats.followers,
    likes: stats.likes,
    updatedAt: new Date().toISOString(),
  }
  await redis.set(REDIS_KEYS.stats, value, { ex: STATS_CACHE_TTL_SECONDS })
  return value
}

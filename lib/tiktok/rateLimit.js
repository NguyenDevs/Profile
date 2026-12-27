import { withTimeout } from '../timeout.js'
import { REDIS_KEYS, REDIS_TIMEOUT_MS, RATE_LIMIT_WINDOW_SECONDS, RATE_LIMIT_MAX_REQUESTS } from './constants.js'

export const RATE_LIMIT_SCRIPT =
  "local current = redis.call('INCR', KEYS[1]) if current == 1 or redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return current"

export async function isRateLimited(redis, ip) {
  if (!redis || !ip) return false
  const key = `${REDIS_KEYS.rateLimit}:${ip}`
  const count = await withTimeout(
    () => redis.eval(RATE_LIMIT_SCRIPT, [key], [String(RATE_LIMIT_WINDOW_SECONDS)]),
    REDIS_TIMEOUT_MS,
    'redis_ratelimit',
  )
  return Number(count) > RATE_LIMIT_MAX_REQUESTS
}

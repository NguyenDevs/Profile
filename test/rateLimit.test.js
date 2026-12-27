import test from 'node:test'
import assert from 'node:assert/strict'
import { RATE_LIMIT_SCRIPT, isRateLimited } from '../lib/tiktok/rateLimit.js'
import { RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_SECONDS } from '../lib/tiktok/constants.js'

test('rate limit script increments and always ensures a ttl', () => {
  assert.match(RATE_LIMIT_SCRIPT, /INCR/)
  assert.match(RATE_LIMIT_SCRIPT, /TTL/)
  assert.match(RATE_LIMIT_SCRIPT, /EXPIRE/)
})

test('isRateLimited allows requests at or below the limit', async () => {
  let captured = null
  const redis = {
    async eval(script, keys, args) {
      captured = { script, keys, args }
      return RATE_LIMIT_MAX_REQUESTS
    },
  }
  assert.equal(await isRateLimited(redis, '1.2.3.4'), false)
  assert.deepEqual(captured.keys, ['tiktok:ratelimit:1.2.3.4'])
  assert.deepEqual(captured.args, [String(RATE_LIMIT_WINDOW_SECONDS)])
})

test('isRateLimited blocks requests over the limit', async () => {
  const redis = { async eval() { return RATE_LIMIT_MAX_REQUESTS + 1 } }
  assert.equal(await isRateLimited(redis, '1.2.3.4'), true)
})

test('isRateLimited skips when redis or ip is missing', async () => {
  assert.equal(await isRateLimited(null, '1.2.3.4'), false)
  assert.equal(await isRateLimited({ async eval() { throw new Error('should not run') } }, ''), false)
})

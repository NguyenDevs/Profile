import { randomUUID } from 'node:crypto'
import { sendEmpty, sendJson, redirect } from '../../lib/http.js'
import { withTimeout } from '../../lib/timeout.js'
import { getRedis } from '../../lib/redis.js'
import { logError } from '../../lib/logger.js'
import { readTikTokCredentials } from '../../lib/env.js'
import { buildAuthorizeUrl } from '../../lib/tiktok/oauth.js'
import {
  REDIS_KEYS,
  OAUTH_STATE_TTL_SECONDS,
  REDIS_TIMEOUT_MS,
} from '../../lib/tiktok/constants.js'

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    sendEmpty(res, 204)
    return
  }

  const credentials = readTikTokCredentials()
  if (!credentials.isConfigured) {
    sendJson(res, { error: 'tiktok_not_configured' }, { status: 500 })
    return
  }

  try {
    const redis = getRedis()
    const state = randomUUID()
    await withTimeout(
      () => redis.set(REDIS_KEYS.oauthState(state), '1', { ex: OAUTH_STATE_TTL_SECONDS }),
      REDIS_TIMEOUT_MS,
      'redis_state_write',
    )
    redirect(
      res,
      buildAuthorizeUrl({
        clientKey: credentials.clientKey,
        redirectUri: credentials.redirectUri,
        state,
      }),
    )
  } catch (error) {
    logError('tiktok.authorize', error)
    sendJson(res, { error: 'tiktok_authorize_failed' }, { status: 500 })
  }
}

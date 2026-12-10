import { randomUUID } from 'node:crypto'
import { jsonResponse, redirectResponse } from '../../lib/http.js'
import { getRedis } from '../../lib/redis.js'
import { logError } from '../../lib/logger.js'
import { readTikTokCredentials } from '../../lib/env.js'
import { buildAuthorizeUrl } from '../../lib/tiktok/oauth.js'
import { REDIS_KEYS, OAUTH_STATE_TTL_SECONDS } from '../../lib/tiktok/constants.js'

export default async function handler() {
  const credentials = readTikTokCredentials()
  if (!credentials.isConfigured) {
    return jsonResponse({ error: 'tiktok_not_configured' }, { status: 500 })
  }

  try {
    const redis = getRedis()
    const state = randomUUID()
    await redis.set(REDIS_KEYS.oauthState(state), '1', { ex: OAUTH_STATE_TTL_SECONDS })
    return redirectResponse(
      buildAuthorizeUrl({
        clientKey: credentials.clientKey,
        redirectUri: credentials.redirectUri,
        state,
      }),
    )
  } catch (error) {
    logError('tiktok.authorize', error)
    return jsonResponse({ error: 'tiktok_authorize_failed' }, { status: 500 })
  }
}

import { sendEmpty, sendHtml } from '../../lib/http.js'
import { withTimeout } from '../../lib/timeout.js'
import { getRedis } from '../../lib/redis.js'
import { logError } from '../../lib/logger.js'
import { exchangeAuthorizationCode, persistToken } from '../../lib/tiktok/oauth.js'
import {
  REDIS_KEYS,
  REDIS_TIMEOUT_MS,
  TOKEN_FLOW_TIMEOUT_MS,
} from '../../lib/tiktok/constants.js'

const PAGE_STYLE =
  'margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0b0f;color:#f0edf7;font-family:system-ui,sans-serif;text-align:center;padding:24px'

function page(title, detail) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="${PAGE_STYLE}"><main><h1>${title}</h1><p>${detail}</p></main></body></html>`
}

function readParams(req) {
  try {
    return new URL(req.url, `https://${req.headers?.host || 'localhost'}`).searchParams
  } catch {
    return new URLSearchParams()
  }
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    sendEmpty(res, 204)
    return
  }

  const params = readParams(req)
  const state = params.get('state')
  const code = params.get('code')
  const oauthError = params.get('error')

  if (oauthError) {
    sendHtml(res, page('TikTok connection failed', 'Authorization was denied or cancelled.'), 400)
    return
  }
  if (!code || !state) {
    sendHtml(res, page('TikTok connection failed', 'Missing authorization code or state.'), 400)
    return
  }

  try {
    const redis = getRedis()
    const expectedState = await withTimeout(
      () => redis.get(REDIS_KEYS.oauthState(state)),
      REDIS_TIMEOUT_MS,
      'redis_state_read',
    )
    if (!expectedState) {
      sendHtml(res, page('TikTok connection failed', 'Invalid or expired state.'), 400)
      return
    }
    await withTimeout(
      () => redis.del(REDIS_KEYS.oauthState(state)),
      REDIS_TIMEOUT_MS,
      'redis_state_delete',
    )

    const token = await withTimeout(
      () => exchangeAuthorizationCode(code),
      TOKEN_FLOW_TIMEOUT_MS,
      'tiktok_token_exchange',
    )
    await withTimeout(() => persistToken(redis, token), REDIS_TIMEOUT_MS, 'redis_token_write')

    sendHtml(res, page('TikTok connected', 'You can close this tab; follower stats will now use the official API.'))
  } catch (error) {
    logError('tiktok.callback', error)
    sendHtml(res, page('TikTok connection failed', 'Token exchange failed. Check server logs.'), 500)
  }
}

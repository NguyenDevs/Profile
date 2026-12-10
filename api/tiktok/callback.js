import { htmlResponse } from '../../lib/http.js'
import { getRedis } from '../../lib/redis.js'
import { logError } from '../../lib/logger.js'
import { exchangeAuthorizationCode, persistToken } from '../../lib/tiktok/oauth.js'
import { REDIS_KEYS } from '../../lib/tiktok/constants.js'

const PAGE_STYLE =
  'margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0b0f;color:#f0edf7;font-family:system-ui,sans-serif;text-align:center;padding:24px'

function page(title, detail) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="${PAGE_STYLE}"><main><h1>${title}</h1><p>${detail}</p></main></body></html>`
}

export default async function handler(request) {
  const url = new URL(request.url)
  const state = url.searchParams.get('state')
  const code = url.searchParams.get('code')
  const oauthError = url.searchParams.get('error')

  if (oauthError) {
    return htmlResponse(page('TikTok connection failed', 'Authorization was denied or cancelled.'), 400)
  }
  if (!code || !state) {
    return htmlResponse(page('TikTok connection failed', 'Missing authorization code or state.'), 400)
  }

  try {
    const redis = getRedis()
    const expectedState = await redis.get(REDIS_KEYS.oauthState(state))
    if (!expectedState) {
      return htmlResponse(page('TikTok connection failed', 'Invalid or expired state.'), 400)
    }
    await redis.del(REDIS_KEYS.oauthState(state))

    const token = await exchangeAuthorizationCode(code)
    await persistToken(redis, token)
    return htmlResponse(page('TikTok connected', 'You can close this tab; follower stats will now use the official API.'))
  } catch (error) {
    logError('tiktok.callback', error)
    return htmlResponse(page('TikTok connection failed', 'Token exchange failed. Check server logs.'), 500)
  }
}

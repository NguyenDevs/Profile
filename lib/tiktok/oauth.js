import { randomUUID } from 'node:crypto'
import {
  TIKTOK_AUTHORIZE_URL,
  TIKTOK_TOKEN_URL,
  TIKTOK_SCOPES,
  ACCESS_TOKEN_SKEW_MS,
  REFRESH_LOCK_TTL_SECONDS,
  REFRESH_WAIT_ATTEMPTS,
  REFRESH_WAIT_INTERVAL_MS,
  REQUEST_TIMEOUT_MS,
  REDIS_KEYS,
} from './constants.js'
import { fetchWithTimeout } from '../http.js'
import { readTikTokCredentials } from '../env.js'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isFresh(token) {
  return Boolean(token?.accessToken) && token.accessExpiresAt - ACCESS_TOKEN_SKEW_MS > Date.now()
}

function toStoredToken(payload) {
  const now = Date.now()
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    openId: payload.open_id,
    scope: payload.scope,
    accessExpiresAt: now + Number(payload.expires_in || 0) * 1000,
    refreshExpiresAt: now + Number(payload.refresh_expires_in || 0) * 1000,
  }
}

async function requestToken(params) {
  const { clientKey, clientSecret } = readTikTokCredentials()
  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    ...params,
  })
  const response = await fetchWithTimeout(
    TIKTOK_TOKEN_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
    REQUEST_TIMEOUT_MS,
  )
  const payload = await response.json()
  if (!response.ok || !payload?.access_token) {
    throw new Error(payload?.error_description || payload?.error || `tiktok_token_failed_${response.status}`)
  }
  return toStoredToken(payload)
}

export function buildAuthorizeUrl({ clientKey, redirectUri, state }) {
  const url = new URL(TIKTOK_AUTHORIZE_URL)
  url.searchParams.set('client_key', clientKey)
  url.searchParams.set('scope', TIKTOK_SCOPES.join(','))
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('state', state)
  return url.toString()
}

export async function exchangeAuthorizationCode(code) {
  const { redirectUri } = readTikTokCredentials()
  return requestToken({ code, grant_type: 'authorization_code', redirect_uri: redirectUri })
}

export async function refreshAccessToken(refreshToken) {
  return requestToken({ grant_type: 'refresh_token', refresh_token: refreshToken })
}

export async function persistToken(redis, token) {
  await redis.set(REDIS_KEYS.oauthToken, token)
}

export async function readToken(redis) {
  return redis.get(REDIS_KEYS.oauthToken)
}

async function refreshWithLock(redis, staleToken) {
  const lockValue = randomUUID()
  const acquired = await redis.set(REDIS_KEYS.refreshLock, lockValue, {
    nx: true,
    ex: REFRESH_LOCK_TTL_SECONDS,
  })

  if (!acquired) {
    for (let attempt = 0; attempt < REFRESH_WAIT_ATTEMPTS; attempt += 1) {
      await sleep(REFRESH_WAIT_INTERVAL_MS)
      const latest = await readToken(redis)
      if (isFresh(latest)) return latest.accessToken
    }
    const latest = await readToken(redis)
    return latest?.accessToken ?? null
  }

  try {
    const current = await readToken(redis)
    if (isFresh(current)) return current.accessToken
    const refreshed = await refreshAccessToken(current?.refreshToken ?? staleToken.refreshToken)
    await persistToken(redis, refreshed)
    return refreshed.accessToken
  } finally {
    const held = await redis.get(REDIS_KEYS.refreshLock)
    if (held === lockValue) await redis.del(REDIS_KEYS.refreshLock)
  }
}

export async function getValidAccessToken(redis) {
  const token = await readToken(redis)
  if (!token?.accessToken) return null
  if (isFresh(token)) return token.accessToken
  if (!token.refreshToken || token.refreshExpiresAt <= Date.now()) return null
  return refreshWithLock(redis, token)
}

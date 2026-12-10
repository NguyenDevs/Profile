import { TIKTOK_USER_INFO_URL, TIKTOK_USER_FIELDS } from './constants.js'
import { fetchWithTimeout } from '../http.js'

export async function fetchDisplayStats(accessToken) {
  const url = new URL(TIKTOK_USER_INFO_URL)
  url.searchParams.set('fields', TIKTOK_USER_FIELDS.join(','))
  const response = await fetchWithTimeout(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const payload = await response.json()
  const code = payload?.error?.code
  if (!response.ok || (code && code !== 'ok')) {
    throw new Error(`tiktok_user_info_${code || response.status}`)
  }
  const user = payload?.data?.user
  const followers = Number(user?.follower_count)
  if (!Number.isFinite(followers) || followers <= 0) {
    throw new Error('tiktok_user_info_missing_stats')
  }
  const likes = Number(user?.likes_count)
  return { followers, likes: Number.isFinite(likes) ? likes : 0 }
}

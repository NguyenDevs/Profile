export const DISCORD_USER_ID = '883689446422220821'
export const DISCORD_STATUS_ENDPOINT = `https://api.lanyard.rest/v1/users/${DISCORD_USER_ID}`
export const DISCORD_STATUS_CACHE_KEY = 'discord_status_cache'
export const DISCORD_STATUS_CACHE_TTL_MS = 60 * 1000
export const DISCORD_STATUS_TIMEOUT_MS = 5000

export const DISCORD_STATUS_LABELS = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do not disturb',
  offline: 'Offline',
}

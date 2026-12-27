import { fetchJson } from './http.js'
import {
  DISCORD_STATUS_ENDPOINT,
  DISCORD_STATUS_CACHE_KEY,
  DISCORD_STATUS_CACHE_TTL_MS,
  DISCORD_STATUS_TIMEOUT_MS,
  DISCORD_STATUS_LABELS,
} from '../config/discord.js'

const VALID_STATUSES = new Set(Object.keys(DISCORD_STATUS_LABELS))

let started = false
let inFlight = false

function readCache() {
  try {
    const raw = localStorage.getItem(DISCORD_STATUS_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !VALID_STATUSES.has(parsed.status)) return null
    return parsed
  } catch {
    return null
  }
}

function writeCache(status) {
  try {
    localStorage.setItem(DISCORD_STATUS_CACHE_KEY, JSON.stringify({ status, timestamp: Date.now() }))
  } catch {
    return
  }
}

function applyStatus(status) {
  const element = document.querySelector('.avatar-status')
  if (!element) return
  const safe = VALID_STATUSES.has(status) ? status : 'offline'
  const label = `Discord: ${DISCORD_STATUS_LABELS[safe]}`
  element.dataset.status = safe
  element.title = label
  element.setAttribute('aria-label', label)
}

function isFresh(cached) {
  return Boolean(cached) && Date.now() - cached.timestamp < DISCORD_STATUS_CACHE_TTL_MS
}

async function loadStatus(force) {
  const cached = readCache()
  if (!force && isFresh(cached)) return
  if (document.hidden || inFlight) return
  inFlight = true
  try {
    const payload = await fetchJson(DISCORD_STATUS_ENDPOINT, { timeoutMs: DISCORD_STATUS_TIMEOUT_MS })
    const status = payload?.data?.discord_status
    if (!payload?.success || !VALID_STATUSES.has(status)) throw new Error('invalid_discord_status')
    writeCache(status)
    applyStatus(status)
  } catch (error) {
    console.warn('[Discord] status unavailable:', error.message)
    if (!cached) applyStatus('offline')
  } finally {
    inFlight = false
  }
}

export function initDiscordStatus() {
  if (!document.querySelector('.avatar-status')) return
  const cached = readCache()
  applyStatus(cached ? cached.status : 'offline')

  if (started) {
    loadStatus(false)
    return
  }
  started = true

  loadStatus(false)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadStatus(false)
  })
  setInterval(() => {
    if (!document.hidden) loadStatus(false)
  }, DISCORD_STATUS_CACHE_TTL_MS)
}

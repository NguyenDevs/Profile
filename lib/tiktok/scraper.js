import { TIKTOK_PROFILE_URL, SCRAPE_TIMEOUT_MS } from './constants.js'
import { fetchWithTimeout } from '../http.js'

const REHYDRATION_PATTERN = /<script\s+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
const SIGI_PATTERN = /window\['SIGI_STATE'\]\s*=\s*({[\s\S]*?});\s*window/
const FOLLOWER_PATTERN = /"followerCount"\s*:\s*(\d+)/
const HEART_PATTERN = /"heartCount"\s*:\s*(\d+)/

const PROFILE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
}

function deepFind(node, predicate, depth = 0, visited = new Set()) {
  if (depth > 12 || node === null || typeof node !== 'object' || visited.has(node)) return null
  visited.add(node)
  if (predicate(node)) return node
  for (const key of Object.keys(node)) {
    const found = deepFind(node[key], predicate, depth + 1, visited)
    if (found) return found
  }
  return null
}

function readStats(node) {
  if (!node) return null
  const followers = Number(node.followerCount ?? node.fans)
  if (!Number.isFinite(followers) || followers <= 0) return null
  const likes = Number(node.heartCount ?? node.heart ?? node.diggCount ?? 0)
  return { followers, likes: Number.isFinite(likes) ? likes : 0 }
}

function fromRehydrationJson(html) {
  const match = html.match(REHYDRATION_PATTERN)
  if (!match) return null
  try {
    const json = JSON.parse(match[1])
    return readStats(deepFind(json, (node) => 'followerCount' in node || 'fans' in node))
  } catch {
    return null
  }
}

function fromRegex(html) {
  const followerMatch = html.match(FOLLOWER_PATTERN)
  if (!followerMatch) return null
  const heartMatch = html.match(HEART_PATTERN)
  return { followers: Number(followerMatch[1]), likes: heartMatch ? Number(heartMatch[1]) : 0 }
}

function fromSigiState(html) {
  const match = html.match(SIGI_PATTERN)
  if (!match) return null
  try {
    const json = JSON.parse(match[1])
    return readStats(deepFind(json, (node) => 'followerCount' in node))
  } catch {
    return null
  }
}

export function parseProfileHtml(html) {
  return fromRehydrationJson(html) ?? fromRegex(html) ?? fromSigiState(html)
}

export async function scrapeProfileStats() {
  const response = await fetchWithTimeout(
    TIKTOK_PROFILE_URL,
    { headers: PROFILE_HEADERS, redirect: 'follow' },
    SCRAPE_TIMEOUT_MS,
  )
  if (!response.ok) throw new Error(`tiktok_profile_http_${response.status}`)
  const html = await response.text()
  return parseProfileHtml(html)
}

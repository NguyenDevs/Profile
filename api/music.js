import fs from 'fs'
import path from 'path'
import { logError } from '../lib/logger.js'

const OEMBED = 'https://www.youtube.com/oembed?format=json&url='
const MAX_TRACKS = 50
const LONG_CACHE = 's-maxage=86400, stale-while-revalidate=604800'
const SHORT_CACHE = 's-maxage=300, stale-while-revalidate=3600'

function readUrls() {
  const file = path.join(process.cwd(), 'public', 'assets', 'music', 'urls.json')
  if (!fs.existsSync(file)) return []
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    const list = Array.isArray(data) ? data : Array.isArray(data?.tracks) ? data.tracks : []
    return list.filter((url) => typeof url === 'string' && url.trim())
  } catch {
    return []
  }
}

async function fetchTrack(url) {
  try {
    const response = await fetch(OEMBED + encodeURIComponent(url), { signal: AbortSignal.timeout(6000) })
    if (!response.ok) throw new Error('oembed_failed')
    const data = await response.json()
    return {
      ok: true,
      track: {
        name: data.title || 'YouTube video',
        artist: data.author_name || 'YouTube',
        url,
      },
    }
  } catch {
    return { ok: false, track: { name: 'YouTube video', artist: 'YouTube', url } }
  }
}

export function selectMusicCacheControl(results) {
  const cacheable = results.length > 0 && results.every((result) => result.ok)
  return cacheable ? LONG_CACHE : SHORT_CACHE
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.status(405).json({ error: 'method_not_allowed' })
    return
  }
  try {
    const urls = readUrls().slice(0, MAX_TRACKS)
    const results = await Promise.all(urls.map(fetchTrack))
    const tracks = results.map((result) => result.track)
    res.setHeader('Cache-Control', selectMusicCacheControl(results))
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.status(200).json(tracks)
  } catch (error) {
    logError('music.playlist', error)
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.status(500).json({ error: 'server_error' })
  }
}

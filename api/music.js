import fs from 'fs'
import path from 'path'

const OEMBED = 'https://www.youtube.com/oembed?format=json&url='
const MAX_TRACKS = 50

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
      name: data.title || 'YouTube video',
      artist: data.author_name || 'YouTube',
      url,
    }
  } catch {
    return { name: 'YouTube video', artist: 'YouTube', url }
  }
}

export default async function handler(req, res) {
  try {
    const urls = readUrls().slice(0, MAX_TRACKS)
    const tracks = await Promise.all(urls.map(fetchTrack))
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800')
    res.status(200).json(tracks)
  } catch (error) {
    res.status(500).json({ error: 'Server error', details: error.message })
  }
}

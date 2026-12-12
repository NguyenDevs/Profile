import { fetchJson } from './http.js'

const MUSIC_ENDPOINT = '/api/music'
const URLS_FILE = '/assets/music/urls.json'

export async function fetchPlaylist() {
  try {
    const data = await fetchJson(MUSIC_ENDPOINT)
    if (Array.isArray(data) && data.length > 0) return data
  } catch {
    // fall through to raw url list
  }

  try {
    const data = await fetchJson(URLS_FILE)
    const list = Array.isArray(data) ? data : Array.isArray(data?.tracks) ? data.tracks : []
    return list.filter((url) => typeof url === 'string' && url.trim()).map((url) => ({
      name: url,
      artist: 'YouTube',
      url,
    }))
  } catch {
    return []
  }
}

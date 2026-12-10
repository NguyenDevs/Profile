import { fetchJson } from './http.js'
import { FALLBACK_PLAYLIST } from '../config/player.js'

const MUSIC_ENDPOINT = '/api/music'

export async function fetchPlaylist() {
  try {
    const data = await fetchJson(MUSIC_ENDPOINT)
    return Array.isArray(data) && data.length > 0 ? data : FALLBACK_PLAYLIST
  } catch {
    return FALLBACK_PLAYLIST
  }
}

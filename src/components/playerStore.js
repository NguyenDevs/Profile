import { DEFAULT_VOLUME, STORAGE_KEYS } from '../config/player.js'

function safeGet(storage, key) {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value)
  } catch {
    return
  }
}

export function createPlayerStore(storage = window.localStorage) {
  let manuallyPaused = safeGet(storage, STORAGE_KEYS.paused) === 'true'
  let volume = parseFloat(safeGet(storage, STORAGE_KEYS.volume))
  if (!Number.isFinite(volume)) volume = DEFAULT_VOLUME
  volume = Math.max(0, Math.min(1, volume))

  return {
    get manuallyPaused() {
      return manuallyPaused
    },
    setManuallyPaused(paused) {
      manuallyPaused = Boolean(paused)
      safeSet(storage, STORAGE_KEYS.paused, String(manuallyPaused))
    },
    get volume() {
      return volume
    },
    setVolume(value) {
      const next = Number(value)
      volume = Number.isFinite(next) ? Math.max(0, Math.min(1, next)) : DEFAULT_VOLUME
      safeSet(storage, STORAGE_KEYS.volume, String(volume))
      return volume
    },
    saveTrack(index, track) {
      safeSet(storage, STORAGE_KEYS.trackIndex, String(index))
      if (track?.url) safeSet(storage, STORAGE_KEYS.trackUrl, track.url)
    },
    getSavedTrackSelection() {
      return {
        url: safeGet(storage, STORAGE_KEYS.trackUrl),
        index: parseInt(safeGet(storage, STORAGE_KEYS.trackIndex), 10),
      }
    },
    getSavedTime() {
      const time = parseFloat(safeGet(storage, STORAGE_KEYS.currentTime))
      return Number.isFinite(time) && time > 0 ? time : 0
    },
    saveCurrentTime(seconds) {
      const time = Number(seconds)
      if (!Number.isFinite(time) || time < 0) return
      safeSet(storage, STORAGE_KEYS.currentTime, String(time))
    },
  }
}

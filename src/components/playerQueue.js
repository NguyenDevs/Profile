export function nextIndex(current, length) {
  if (!length) return 0
  return (current + 1) % length
}

export function prevIndex(current, length) {
  if (!length) return 0
  return (current - 1 + length) % length
}

export function resolveSavedTrackIndex(playlist, selection) {
  const { url, index } = selection || {}
  if (url) {
    const found = playlist.findIndex((track) => track?.url === url)
    if (found >= 0) return found
  }
  if (Number.isInteger(index) && index >= 0 && index < playlist.length) return index
  return 0
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`
}

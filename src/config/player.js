function toTrack(file) {
  const base = file.replace(/\.mp3$/i, '')
  const dashIndex = base.indexOf(' - ')
  if (dashIndex >= 0) {
    return { name: base.slice(dashIndex + 3).trim(), artist: base.slice(0, dashIndex).trim(), file }
  }
  const crossIndex = base.indexOf(' x ')
  if (crossIndex >= 0) {
    return { name: base.slice(crossIndex + 3).trim(), artist: base.slice(0, crossIndex).trim(), file }
  }
  return { name: base, artist: 'Unknown', file }
}

export const FALLBACK_MUSIC_FILES = [
  'Instupendo - Comfort Chain.mp3',
  'Lazer Boomerang - Time To Pretend.mp3',
  'Lonely Lies, GOLDKID - Interlinked.mp3',
  'Relaxing Medieval - Deep Focus for Study.mp3',
  'The Stranglers - Golden Brown.mp3',
  'Tranquility - Deep Healing Relaxing Music.mp3',
  'Txmy - Ethereal.mp3',
  'Valley of Dreams - Study Ambience.mp3',
  'VØJ x Narvent - Memory Reboot.mp3',
]

export const FALLBACK_PLAYLIST = FALLBACK_MUSIC_FILES.map(toTrack)

export const DEFAULT_TRACK_FILE = 'VØJ x Narvent - Memory Reboot.mp3'
export const DEFAULT_VOLUME = 0.5

export const STORAGE_KEYS = {
  trackIndex: 'music_track_index',
  trackFile: 'music_track_file',
  currentTime: 'music_current_time',
  paused: 'music_paused',
  volume: 'music_volume',
}

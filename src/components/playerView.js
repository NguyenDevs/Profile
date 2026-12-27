import { all } from '../utils/dom.js'
import { formatTime } from './playerQueue.js'

const VOLUME_ICONS = {
  muted:
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
  low: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
  high: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
}

export function renderPlaylistMessage(message) {
  all('.playlist-inner').forEach((container) => {
    container.textContent = ''
    const item = document.createElement('div')
    item.className = 'playlist-item playlist-empty'
    item.textContent = message
    container.appendChild(item)
  })
  const modalList = document.getElementById('mobile-playlist-list')
  if (modalList) {
    modalList.textContent = ''
    const item = document.createElement('div')
    item.className = 'm-playlist-item playlist-empty'
    item.textContent = message
    modalList.appendChild(item)
  }
}

export function renderPlaylists(playlist) {
  if (!playlist.length) return

  all('.playlist-inner').forEach((container) => {
    container.textContent = ''
    playlist.forEach((track, index) => {
      const item = document.createElement('div')
      item.className = 'playlist-item'
      item.dataset.trackIndex = String(index)
      item.setAttribute('role', 'button')
      item.tabIndex = 0
      item.textContent = track.name
      container.appendChild(item)
    })
  })

  const modalList = document.getElementById('mobile-playlist-list')
  if (!modalList) return
  modalList.textContent = ''
  playlist.forEach((track, index) => {
    const item = document.createElement('div')
    item.className = 'm-playlist-item'
    item.dataset.trackIndex = String(index)
    item.setAttribute('role', 'button')
    item.tabIndex = 0

    const number = document.createElement('div')
    number.className = 'm-item-index'
    number.textContent = (index + 1).toString().padStart(2, '0')

    const info = document.createElement('div')
    info.className = 'm-item-info'
    const name = document.createElement('div')
    name.className = 'm-item-name'
    name.textContent = track.name
    const artist = document.createElement('div')
    artist.className = 'm-item-artist'
    artist.textContent = track.artist || 'YouTube'
    info.appendChild(name)
    info.appendChild(artist)

    const playing = document.createElement('div')
    playing.className = 'm-item-playing'
    playing.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" width="12" height="12"><path d="M8 5v14l11-7z"/></svg>'

    item.appendChild(number)
    item.appendChild(info)
    item.appendChild(playing)
    modalList.appendChild(item)
  })
}

export function updateTrackLabels(track) {
  if (!track) return
  all('[data-player-track]').forEach((el) => {
    el.textContent = `${track.name} — ${track.artist || 'YouTube'}`
  })
}

export function showTrackError() {
  all('[data-player-track]').forEach((el) => {
    el.textContent = 'Playback unavailable'
  })
}

export function updatePlaylistActiveStates(currentIndex) {
  all('.playlist-item[data-track-index], .m-playlist-item[data-track-index]').forEach((item) => {
    const active = Number(item.dataset.trackIndex) === currentIndex
    item.classList.toggle('active', active)
    item.setAttribute('aria-current', active ? 'true' : 'false')
  })
}

export function renderPlayerState({ paused, duration, currentTime, volume, track }) {
  const musicButton = document.getElementById('music-btn')
  if (musicButton) {
    musicButton.classList.toggle('muted', paused)
    musicButton.classList.toggle('playing', !paused)
  }

  all('#music-btn, [data-player-action="toggle"]').forEach((btn) => {
    const playIcon = btn.querySelector('.icon-play')
    const pauseIcon = btn.querySelector('.icon-pause')
    if (playIcon) playIcon.style.display = paused ? 'block' : 'none'
    if (pauseIcon) pauseIcon.style.display = paused ? 'none' : 'block'
  })

  if (track) updateTrackLabels(track)

  if (duration > 0) {
    const perc = Math.min(100, Math.max(0, (currentTime / duration) * 100))
    all('.progress-bar').forEach((bar) => {
      bar.style.width = `${perc}%`
    })
    all('[data-player-current]').forEach((el) => {
      el.textContent = formatTime(currentTime)
    })
    all('[data-player-duration]').forEach((el) => {
      el.textContent = formatTime(duration)
    })
  }

  all('[data-player-volume]').forEach((slider) => {
    slider.value = volume
  })
  const iconKey = volume === 0 ? 'muted' : volume < 0.5 ? 'low' : 'high'
  all('.vol-icon').forEach((icon) => {
    if (icon.dataset.volumeState !== iconKey) {
      icon.dataset.volumeState = iconKey
      icon.innerHTML = VOLUME_ICONS[iconKey]
    }
  })
}

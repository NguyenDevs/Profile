import { fetchPlaylist } from '../services/musicApi.js'
import { syncMusicPlayerMode } from '../app/playerMode.js'
import { DEFAULT_VOLUME, STORAGE_KEYS } from '../config/player.js'
import { YouTubeMedia } from './youtubeEngine.js'

let media = null
let playlist = []
let currentTrackIndex = 0
let isManuallyPaused = localStorage.getItem(STORAGE_KEYS.paused) === 'true'
let lastVolume = parseFloat(localStorage.getItem(STORAGE_KEYS.volume)) || DEFAULT_VOLUME
let lastSavedPaused = isManuallyPaused
let autoCollapseTimer = null

const PLAYER_SELECTOR = '#mobile-music-player, .sidebar-wrapper .player-container'
const VOLUME_ICONS = {
  muted:
    '<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>',
  low: '<path d="M7 9v6h4l5 5V4L11 9H7zm11.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/>',
  high: '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>',
}

function all(selector, root = document) {
  return Array.from(root.querySelectorAll(selector))
}

export function getMedia() {
  return media
}

export function initMusicPlayer({ loadPlaylist = fetchPlaylist } = {}) {
  if (media) return
  if (!document.getElementById('bg-music')) return

  media = new YouTubeMedia()
  syncPlayerElements(true)

  Promise.resolve()
    .then(loadPlaylist)
    .then((tracks) => {
      playlist = Array.isArray(tracks) ? tracks.filter((track) => track && track.url) : []
      if (playlist.length === 0) {
        renderPlaylistMessage('No tracks available')
        updateUI()
        return
      }
      renderPlaylists()
      restoreSavedTrack()
      updateUI()
    })
    .catch(() => {
      playlist = []
      renderPlaylistMessage('No tracks available')
      updateUI()
    })

  document.addEventListener('click', handleGlobalClick)
  document.addEventListener('input', handleGlobalInput)

  let lastTimeupdate = 0
  media.addEventListener('timeupdate', () => {
    const now = performance.now()
    if (now - lastTimeupdate < 200) return
    lastTimeupdate = now
    updateUI()
    localStorage.setItem(STORAGE_KEYS.currentTime, media.currentTime)
  })

  media.addEventListener('loadedmetadata', () => {
    if (media.duration) {
      all('[data-player-duration]').forEach((el) => {
        el.textContent = formatTime(media.duration)
      })
    }
  })

  media.addEventListener('ended', nextTrack)
  media.addEventListener('play', updateUI)
  media.addEventListener('pause', updateUI)
  media.addEventListener('error', handlePlaybackError)

  const tryAutoPlay = () => {
    if (isManuallyPaused) {
      stopAutoPlay()
      return
    }
    if (!playlist.length) {
      stopAutoPlay()
      return
    }
    media.play().then((ok) => {
      if (ok || media.error) stopAutoPlay()
    })
  }
  const stopAutoPlay = () => {
    window.removeEventListener('click', tryAutoPlay)
    window.removeEventListener('touchstart', tryAutoPlay)
  }
  window.addEventListener('click', tryAutoPlay)
  window.addEventListener('touchstart', tryAutoPlay)

  const savedVol = localStorage.getItem(STORAGE_KEYS.volume)
  media.volume = (savedVol !== null && Number.isFinite(parseFloat(savedVol))) ? parseFloat(savedVol) : DEFAULT_VOLUME

  window.addEventListener('resize', () => {
    if (!document.body.classList.contains('playlist-is-expanded')) return
    const section = document.querySelector('.sidebar-section')
    if (section) section.style.setProperty('--cover-expand-h', `${Math.round(section.clientHeight)}px`)
  })
}

export function syncPlayerElements(isInitialLoad) {
  if (!media) return
  syncMusicPlayerMode()
  renderPlaylists()
  if (isInitialLoad) {
    restoreSavedTrack()
  } else {
    updateTrackLabels()
    updatePlaylistActiveStates()
  }
  updateUI()
}

function renderPlaylistMessage(message) {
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

function renderPlaylists() {
  if (playlist.length === 0) return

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

function restoreSavedTrack() {
  if (playlist.length === 0) return
  const savedTrack = localStorage.getItem(STORAGE_KEYS.trackIndex)
  const savedUrl = localStorage.getItem(STORAGE_KEYS.trackUrl)
  let index = savedUrl ? playlist.findIndex((track) => track.url === savedUrl) : -1
  if (index < 0 && savedTrack !== null) index = parseInt(savedTrack, 10)
  if (!(index >= 0 && index < playlist.length)) index = 0
  currentTrackIndex = index
  const track = playlist[currentTrackIndex]
  if (!track) return
  if (!media.src || media.error) {
    loadTrack(currentTrackIndex)
    const savedTime = parseFloat(localStorage.getItem(STORAGE_KEYS.currentTime))
    if (Number.isFinite(savedTime) && savedTime > 0) media.currentTime = savedTime
  } else {
    updateTrackLabels()
    updatePlaylistActiveStates()
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`
}

function updateTrackLabels() {
  const track = playlist[currentTrackIndex]
  if (!track) return
  all('[data-player-track]').forEach((el) => {
    el.textContent = `${track.name} — ${track.artist || 'YouTube'}`
  })
}

function loadTrack(index) {
  if (!media) return
  const track = playlist[index]
  if (!track) return
  currentTrackIndex = index
  localStorage.setItem(STORAGE_KEYS.trackIndex, index)
  localStorage.setItem(STORAGE_KEYS.trackUrl, track.url)
  media.src = track.url
  updateTrackLabels()
  updatePlaylistActiveStates()
}

function updatePlaylistActiveStates() {
  all('.playlist-item[data-track-index], .m-playlist-item[data-track-index]').forEach((item) => {
    const active = Number(item.dataset.trackIndex) === currentTrackIndex
    item.classList.toggle('active', active)
    item.setAttribute('aria-current', active ? 'true' : 'false')
  })
}

function handlePlaybackError() {
  console.warn('[Music] Error loading track, skipping to next')
  if (!playlist.length) {
    updateUI()
    return
  }
  if (currentTrackIndex < playlist.length - 1) {
    nextTrack()
    return
  }
  all('[data-player-track]').forEach((el) => {
    el.textContent = 'Playback unavailable'
  })
  updateUI()
}

export function updateUI() {
  if (!media) return

  const isPaused = media.paused
  if (isPaused !== lastSavedPaused) {
    localStorage.setItem(STORAGE_KEYS.paused, isPaused)
    lastSavedPaused = isPaused
  }

  const toggleButtons = all('#music-btn, [data-player-action="toggle"]')
  const musicButton = document.getElementById('music-btn')
  if (musicButton) {
    musicButton.classList.toggle('muted', isPaused)
    musicButton.classList.toggle('playing', !isPaused)
  }

  toggleButtons.forEach((btn) => {
    const playIcon = btn.querySelector('.icon-play')
    const pauseIcon = btn.querySelector('.icon-pause')
    if (playIcon) playIcon.style.display = isPaused ? 'block' : 'none'
    if (pauseIcon) pauseIcon.style.display = isPaused ? 'none' : 'block'
  })

  const track = playlist[currentTrackIndex]
  if (track) {
    all('[data-player-track]').forEach((el) => {
      el.textContent = `${track.name} — ${track.artist || 'YouTube'}`
    })
  }

  if (media.duration > 0) {
    const perc = Math.min(100, Math.max(0, (media.currentTime / media.duration) * 100))
    all('.progress-bar').forEach((bar) => {
      bar.style.width = `${perc}%`
    })
    all('[data-player-current]').forEach((el) => {
      el.textContent = formatTime(media.currentTime)
    })
    all('[data-player-duration]').forEach((el) => {
      el.textContent = formatTime(media.duration)
    })
  }

  const vol = media.volume
  all('[data-player-volume]').forEach((slider) => {
    slider.value = vol
  })
  const iconKey = vol === 0 ? 'muted' : vol < 0.5 ? 'low' : 'high'
  all('.vol-icon').forEach((icon) => {
    if (icon.dataset.volumeState !== iconKey) {
      icon.dataset.volumeState = iconKey
      icon.innerHTML = VOLUME_ICONS[iconKey]
    }
  })
}

function playPause() {
  if (!media) return
  if (!playlist.length) return
  if (media.paused) {
    media.play()
  } else {
    media.pause()
  }
}

function nextTrack() {
  if (!media || playlist.length === 0) return
  const next = (currentTrackIndex + 1) % playlist.length
  loadTrack(next)
  media.play()
}

function prevTrack() {
  if (!media || playlist.length === 0) return
  const prev = (currentTrackIndex - 1 + playlist.length) % playlist.length
  loadTrack(prev)
  media.play()
}

function selectTrack(index) {
  if (!media || !playlist[index]) return
  loadTrack(index)
  media.play()
}

function openMobilePlaylist() {
  const modal = document.getElementById('mobile-playlist-modal')
  if (!modal) return
  modal.classList.add('active')
  modal.setAttribute('aria-hidden', 'false')
  modal.inert = false
  document.body.classList.add('modal-is-open')
  document.body.style.overflow = 'hidden'
}

function closeMobilePlaylist() {
  const modal = document.getElementById('mobile-playlist-modal')
  if (!modal) return
  modal.classList.remove('active')
  modal.setAttribute('aria-hidden', 'true')
  modal.inert = true
  document.body.classList.remove('modal-is-open')
  document.body.style.overflow = ''
}

function startAutoCollapse(delay = 2500) {
  if (autoCollapseTimer) clearTimeout(autoCollapseTimer)
  autoCollapseTimer = setTimeout(() => {
    const mobilePlayer = document.getElementById('mobile-music-player')
    const desktopPlayer = document.querySelector('.sidebar-wrapper .player-container')
    const isHovering = (mobilePlayer && mobilePlayer.matches(':hover')) ||
      (desktopPlayer && desktopPlayer.matches(':hover'))

    if (isHovering) {
      startAutoCollapse()
      return
    }

    const desktopPlaylist = document.querySelector('.sidebar-wrapper .player-playlist')
    if (desktopPlaylist?.classList.contains('expanded')) {
      desktopPlaylist.classList.remove('expanded')
      document.body.classList.remove('playlist-is-expanded')
      startAutoCollapse(800)
      return
    }

    if (mobilePlayer?.classList.contains('expanded')) {
      mobilePlayer.classList.remove('expanded')
      document.body.classList.remove('mobile-player-expanded')
      const musicButton = document.getElementById('music-btn')
      if (musicButton) musicButton.setAttribute('aria-expanded', 'false')
    }
  }, delay)
}

function stopAutoCollapse() {
  if (autoCollapseTimer) clearTimeout(autoCollapseTimer)
}

function handleGlobalClick(e) {
  if (!media) return
  const target = e.target

  const musicBtn = target.closest('#music-btn')
  if (musicBtn) {
    stopAutoCollapse()
    const mobilePlayer = document.getElementById('mobile-music-player')
    if (mobilePlayer) {
      const expanded = mobilePlayer.classList.toggle('expanded')
      document.body.classList.toggle('mobile-player-expanded', expanded)
      musicBtn.setAttribute('aria-expanded', String(expanded))
      if (expanded) startAutoCollapse()
    }
    return
  }

  const actionEl = target.closest('[data-player-action]')
  const progressEl = target.closest('[data-player-progress]')
  const trackEl = target.closest('[data-track-index]')
  const insidePlayer = target.closest(PLAYER_SELECTOR) || target.closest('.mobile-playlist-modal')

  if (!actionEl && !progressEl && !trackEl) {
    if (insidePlayer) return
    const mobilePlayer = document.getElementById('mobile-music-player')
    if (mobilePlayer?.classList.contains('expanded')) {
      const desktopPlaylist = document.querySelector('.sidebar-wrapper .player-playlist')
      if (desktopPlaylist?.classList.contains('expanded')) {
        desktopPlaylist.classList.remove('expanded')
        document.body.classList.remove('playlist-is-expanded')
        setTimeout(() => {
          mobilePlayer.classList.remove('expanded')
          document.body.classList.remove('mobile-player-expanded')
          const musicButton = document.getElementById('music-btn')
          if (musicButton) musicButton.setAttribute('aria-expanded', 'false')
        }, 800)
      } else {
        mobilePlayer.classList.remove('expanded')
        document.body.classList.remove('mobile-player-expanded')
        const musicButton = document.getElementById('music-btn')
        if (musicButton) musicButton.setAttribute('aria-expanded', 'false')
      }
    }
    return
  }

  if (trackEl) {
    const index = Number(trackEl.dataset.trackIndex)
    if (Number.isFinite(index)) {
      selectTrack(index)
      if (trackEl.classList.contains('m-playlist-item')) closeMobilePlaylist()
    }
    return
  }

  if (progressEl) {
    if (!Number.isFinite(media.duration) || media.duration <= 0) return
    const rect = progressEl.getBoundingClientRect()
    if (!rect.width) return
    media.currentTime = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * media.duration
    return
  }

  if (target.closest('#modal-overlay')) {
    closeMobilePlaylist()
    return
  }

  const action = actionEl.dataset.playerAction
  if (action === 'toggle') {
    playPause()
  } else if (action === 'next') {
    nextTrack()
  } else if (action === 'prev') {
    prevTrack()
  } else if (action === 'playlist-modal') {
    openMobilePlaylist()
    const mobilePlayer = document.getElementById('mobile-music-player')
    if (mobilePlayer) {
      mobilePlayer.classList.remove('expanded')
      document.body.classList.remove('mobile-player-expanded')
    }
  } else if (action === 'close-modal') {
    closeMobilePlaylist()
  } else if (action === 'mute') {
    if (media.volume > 0) {
      lastVolume = media.volume
      media.volume = 0
    } else {
      media.volume = lastVolume || DEFAULT_VOLUME
    }
    localStorage.setItem(STORAGE_KEYS.volume, media.volume)
    updateUI()
  } else if (action === 'playlist') {
    const container = actionEl.closest('.player-container')
    const list = container?.querySelector('.player-playlist')
    if (list) {
      const willExpand = !list.classList.contains('expanded')
      const section = document.querySelector('.sidebar-section')
      if (willExpand && section) {
        const html = document.documentElement
        html.classList.add('measuring')
        list.classList.add('expanded')
        document.body.classList.add('playlist-is-expanded')
        const target = Math.round(section.clientHeight)
        list.classList.remove('expanded')
        document.body.classList.remove('playlist-is-expanded')
        void section.offsetHeight
        section.style.setProperty('--cover-expand-h', `${target}px`)
        html.classList.remove('measuring')
        void section.offsetHeight
      }
      list.classList.toggle('expanded')
      document.body.classList.toggle('playlist-is-expanded')
      if (list.classList.contains('expanded')) startAutoCollapse()
    }
  }
}

function handleGlobalInput(e) {
  if (!media) return
  if (e.target.matches('[data-player-volume]')) {
    media.volume = Number(e.target.value)
    localStorage.setItem(STORAGE_KEYS.volume, media.volume)
    if (media.volume > 0) lastVolume = media.volume
    updateUI()
  }
}

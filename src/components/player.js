import { fetchPlaylist } from '../services/musicApi.js'
import { syncMusicPlayerMode } from '../app/playerMode.js'
import { DEFAULT_VOLUME, STORAGE_KEYS } from '../config/player.js'
import { YouTubeMedia } from './youtubeEngine.js'
import { all } from '../utils/dom.js'

let media = null
let playlist = []
let currentTrackIndex = 0
let isManuallyPaused = localStorage.getItem(STORAGE_KEYS.paused) === 'true'
let lastVolume = parseFloat(localStorage.getItem(STORAGE_KEYS.volume)) || DEFAULT_VOLUME
let autoCollapseTimer = null
let playlistLoaded = false

function setUserPaused(paused) {
  isManuallyPaused = paused
  localStorage.setItem(STORAGE_KEYS.paused, String(paused))
}

const PLAYER_SELECTOR = '#mobile-music-player, .sidebar-wrapper .player-container'
const VOLUME_ICONS = {
  muted:
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
  low: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
  high: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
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
      playlistLoaded = true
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
      playlistLoaded = true
      playlist = []
      renderPlaylistMessage('No tracks available')
      updateUI()
    })

  document.addEventListener('click', handleGlobalClick)
  document.addEventListener('input', handleGlobalInput)
  document.addEventListener('keydown', handlePlaylistKeydown)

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
    if (!playlistLoaded) return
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
    setUserPaused(false)
    media.play()
  } else {
    setUserPaused(true)
    media.pause()
  }
}

function nextTrack() {
  if (!media || playlist.length === 0) return
  const next = (currentTrackIndex + 1) % playlist.length
  setUserPaused(false)
  loadTrack(next)
  media.play()
}

function prevTrack() {
  if (!media || playlist.length === 0) return
  const prev = (currentTrackIndex - 1 + playlist.length) % playlist.length
  setUserPaused(false)
  loadTrack(prev)
  media.play()
}

function selectTrack(index) {
  if (!media || !playlist[index]) return
  setUserPaused(false)
  loadTrack(index)
  media.play()
}

function handlePlaylistKeydown(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  const item = event.target.closest && event.target.closest('[data-track-index]')
  if (!item) return
  event.preventDefault()
  item.click()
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
      return
    }

    document.body.classList.remove('playlist-is-expanded', 'mobile-player-expanded')
  }, delay)
}

export function resetTransientPlayerUi() {
  if (autoCollapseTimer) {
    clearTimeout(autoCollapseTimer)
    autoCollapseTimer = null
  }
  document.documentElement.classList.remove('measuring')
  document.body.classList.remove('playlist-is-expanded', 'mobile-player-expanded')
  all('.player-playlist.expanded').forEach((list) => list.classList.remove('expanded'))
  const mobilePlayer = document.getElementById('mobile-music-player')
  if (mobilePlayer) mobilePlayer.classList.remove('expanded')
  const musicButton = document.getElementById('music-btn')
  if (musicButton) musicButton.setAttribute('aria-expanded', 'false')
  const modal = document.getElementById('mobile-playlist-modal')
  if (modal) {
    modal.classList.remove('active')
    modal.setAttribute('aria-hidden', 'true')
    modal.inert = true
  }
  if (!document.querySelector('.mobile-playlist-modal.active')) {
    document.body.classList.remove('modal-is-open')
    document.body.style.overflow = ''
  }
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

  if (target.closest('#modal-overlay')) {
    closeMobilePlaylist()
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

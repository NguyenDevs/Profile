import { fetchPlaylist } from '../services/musicApi.js'
import { syncMusicPlayerMode } from '../app/playerMode.js'
import { DEFAULT_VOLUME } from '../config/player.js'
import { YouTubeMedia } from './youtubeEngine.js'
import { all } from '../utils/dom.js'
import { createPlayerStore } from './playerStore.js'
import { nextIndex, prevIndex, resolveSavedTrackIndex } from './playerQueue.js'
import {
  renderPlaylistMessage,
  renderPlaylists,
  updateTrackLabels,
  showTrackError,
  updatePlaylistActiveStates,
  renderPlayerState,
} from './playerView.js'

let media = null
let store = null
let playlist = []
let currentTrackIndex = 0
let lastVolume = DEFAULT_VOLUME
let autoCollapseTimer = null
let playlistLoaded = false

const PLAYER_SELECTOR = '#mobile-music-player, .sidebar-wrapper .player-container'

export function getMedia() {
  return media
}

export function initMusicPlayer({ loadPlaylist = fetchPlaylist } = {}) {
  if (media) return
  if (!document.getElementById('bg-music')) return

  store = createPlayerStore()
  lastVolume = store.volume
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
      renderPlaylists(playlist)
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
    store.saveCurrentTime(media.currentTime)
  })

  media.addEventListener('loadedmetadata', () => {
    updateUI()
  })

  media.addEventListener('ended', nextTrack)
  media.addEventListener('play', updateUI)
  media.addEventListener('pause', updateUI)
  media.addEventListener('error', handlePlaybackError)

  const stopAutoPlay = () => {
    window.removeEventListener('click', tryAutoPlay)
    window.removeEventListener('touchstart', tryAutoPlay)
  }
  const tryAutoPlay = () => {
    if (store.manuallyPaused) {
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
  window.addEventListener('click', tryAutoPlay)
  window.addEventListener('touchstart', tryAutoPlay)

  media.volume = store.volume

  window.addEventListener('resize', () => {
    if (!document.body.classList.contains('playlist-is-expanded')) return
    const section = document.querySelector('.sidebar-section')
    if (section) section.style.setProperty('--cover-expand-h', `${Math.round(section.clientHeight)}px`)
  })
}

export function syncPlayerElements(isInitialLoad) {
  if (!media) return
  syncMusicPlayerMode()
  renderPlaylists(playlist)
  if (isInitialLoad) {
    restoreSavedTrack()
  } else {
    updateTrackLabels(playlist[currentTrackIndex])
    updatePlaylistActiveStates(currentTrackIndex)
  }
  updateUI()
}

function restoreSavedTrack() {
  if (!store || playlist.length === 0) return
  currentTrackIndex = resolveSavedTrackIndex(playlist, store.getSavedTrackSelection())
  const track = playlist[currentTrackIndex]
  if (!track) return
  if (!media.src || media.error) {
    loadTrack(currentTrackIndex)
    const savedTime = store.getSavedTime()
    if (savedTime > 0) media.currentTime = savedTime
  } else {
    updateTrackLabels(track)
    updatePlaylistActiveStates(currentTrackIndex)
  }
}

function loadTrack(index) {
  if (!media || !store) return
  const track = playlist[index]
  if (!track) return
  currentTrackIndex = index
  store.saveTrack(index, track)
  media.src = track.url
  updateTrackLabels(track)
  updatePlaylistActiveStates(currentTrackIndex)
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
  showTrackError()
  updateUI()
}

export function updateUI() {
  if (!media) return
  renderPlayerState({
    paused: media.paused,
    duration: media.duration,
    currentTime: media.currentTime,
    volume: media.volume,
    track: playlist[currentTrackIndex],
  })
}

function playPause() {
  if (!media || playlist.length === 0) return
  if (media.paused) {
    store.setManuallyPaused(false)
    media.play()
  } else {
    store.setManuallyPaused(true)
    media.pause()
  }
}

function nextTrack() {
  if (!media || playlist.length === 0) return
  loadTrack(nextIndex(currentTrackIndex, playlist.length))
  media.play()
}

function prevTrack() {
  if (!media || playlist.length === 0) return
  loadTrack(prevIndex(currentTrackIndex, playlist.length))
  media.play()
}

function selectTrack(index) {
  if (!media || !playlist[index]) return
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
      store.setManuallyPaused(false)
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
    store.setManuallyPaused(false)
    nextTrack()
  } else if (action === 'prev') {
    store.setManuallyPaused(false)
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
    store.setVolume(media.volume)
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
    media.volume = store.setVolume(e.target.value)
    if (media.volume > 0) lastVolume = media.volume
    updateUI()
  }
}

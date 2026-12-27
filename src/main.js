import { initRouting } from './app/router.js'
import { initMusicPlayer } from './components/player.js'
import { initNavigation, updateNavActiveState } from './app/nav.js'
import { initProjectSlider } from './app/projectSlider.js'
import { fetchTikTokStats } from './services/tiktokApi.js'
import { initDiscordStatus } from './services/discordStatus.js'
import { loadSettings, saveSettings } from './app/settings.js'
import { createAppearance } from './app/appearance.js'
import { initSettingsPanel, initMobileSettingsPanel } from './components/settingsPanel.js'
import { MOBILE_BREAKPOINT } from './config/site.js'
import './styles/main.css'
import './styles/glass.css'
import './styles/background.css'

const MOBILE_USER_AGENT = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i
const MOBILE_MEDIA = `(max-width: ${MOBILE_BREAKPOINT}px)`

function handleImageError(event) {
  const image = event.target
  if (!(image instanceof HTMLImageElement)) return
  const fallbackSrc = image.dataset.fallbackSrc
  if (fallbackSrc && image.dataset.fallbackApplied !== 'true') {
    image.dataset.fallbackApplied = 'true'
    image.src = fallbackSrc
    return
  }
  if (image.hasAttribute('data-fallback-cover')) {
    image.closest('.cover')?.classList.add('is-broken')
    return
  }
  image.classList.add('is-broken')
}

function initAppearance() {
  const settings = loadSettings()
  const appearance = createAppearance(settings)
  const state = { ...settings }
  const onChange = (next, persist) => {
    Object.assign(state, next)
    appearance.apply(state)
    if (persist) saveSettings(state)
  }
  initSettingsPanel({ settings: state, onChange })
  initMobileSettingsPanel({ settings: state, onChange })
}

function isMobileViewport() {
  return window.matchMedia(MOBILE_MEDIA).matches || MOBILE_USER_AGENT.test(navigator.userAgent)
}

function detectMobile() {
  document.body.classList.toggle('is-mobile', isMobileViewport())
}

function syncTabVisibility() {
  document.body.classList.toggle('tab-hidden', document.hidden)
}

function start() {
  detectMobile()
  initRouting()
  initAppearance()
  fetchTikTokStats()
  initDiscordStatus()
  initProjectSlider()
  updateNavActiveState()
  document.body.classList.add('loaded')
}

document.addEventListener('error', handleImageError, true)
initMusicPlayer()
initNavigation()
syncTabVisibility()
document.addEventListener('visibilitychange', syncTabVisibility)

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start)
} else {
  start()
}

window.addEventListener('resize', detectMobile)
window.matchMedia(MOBILE_MEDIA).addEventListener('change', detectMobile)

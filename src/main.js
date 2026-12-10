import { initRouting } from './core/router.js'
import { initMusicPlayer } from './components/player.js'
import { initNavigation, updateNavActiveState } from './core/nav.js'
import { initProjectSlider } from './core/projectSlider.js'
import { fetchTikTokStats } from './services/tiktokApi.js'
import { loadSettings, saveSettings } from './core/settings.js'
import { createAppearance } from './core/appearance.js'
import { initSettingsPanel, initMobileSettingsPanel } from './components/settingsPanel.js'
import { MOBILE_BREAKPOINT } from './config/site.js'
import './styles/main.css'
import './styles/glass.css'
import './styles/background.css'

const MOBILE_USER_AGENT = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i
const DESKTOP_MEDIA = '(min-width: 1025px)'

function initAppearance() {
  const settings = loadSettings()
  const appearance = createAppearance(settings)
  const onChange = (next, persist) => {
    appearance.apply(next)
    if (persist) saveSettings(next)
  }
  if (window.matchMedia(DESKTOP_MEDIA).matches) {
    initSettingsPanel({ settings, onChange })
  } else {
    initMobileSettingsPanel({ settings, onChange })
  }
}

function detectMobile() {
  const isMobile = window.innerWidth <= MOBILE_BREAKPOINT || MOBILE_USER_AGENT.test(navigator.userAgent)
  document.body.classList.toggle('is-mobile', isMobile)
}

function syncTabVisibility() {
  document.body.classList.toggle('tab-hidden', document.hidden)
}

function start() {
  detectMobile()
  initRouting()
  initAppearance()
  fetchTikTokStats()
  initProjectSlider()
  updateNavActiveState()
  document.body.classList.add('loaded')
}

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

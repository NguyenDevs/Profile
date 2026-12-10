import { initRouting } from './core/router.js'
import { initDynamicBackground, initBgTextStrip } from './core/background.js'
import { initMusicPlayer } from './components/player.js'
import { initNavigation, updateNavActiveState } from './core/nav.js'
import { initProjectSlider } from './core/projectSlider.js'
import { fetchTikTokStats } from './services/tiktokApi.js'
import { MOBILE_BREAKPOINT } from './config/site.js'
import './styles/main.css'
import './styles/aurora.css'

const MOBILE_USER_AGENT = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i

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
  initDynamicBackground()
  initBgTextStrip()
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

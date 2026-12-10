import { fetchTikTokStats } from '../services/tiktokApi.js'
import { initProjectSlider } from './projectSlider.js'
import { updateNavActiveState } from './nav.js'
import { syncPlayerElements, updateUI } from '../components/player.js'
import { STORAGE_KEYS } from '../config/player.js'

const CONTENT_SELECTORS = ['.wrapper', '.projects-container', '.coming-soon']
const LOADER_STEP = 70
const LOADER_HIDE_DELAY = 500
const CONTENT_FADE_MS = '0.4s ease'

let isTransitioning = false
let currentFetchController = null

function findContent(root = document) {
  for (const selector of CONTENT_SELECTORS) {
    const element = root.querySelector(selector)
    if (element) return element
  }
  return null
}

function normalizeUrl(url) {
  return url.replace(/\/index\.html$/, '/').replace(/\.html$/, '')
}

function toFetchUrl(url) {
  if (url.endsWith('.html')) return url
  if (url.endsWith('/')) return `${url}index.html`
  return `${url}.html`
}

function isSameUrl(a, b) {
  return normalizeUrl(a) === normalizeUrl(b)
}

function getOrCreateLoader() {
  let loader = document.getElementById('page-loader')
  if (!loader) {
    loader = document.createElement('div')
    loader.id = 'page-loader'
    loader.className = 'page-loader'
    document.body.appendChild(loader)
  }
  return loader
}

function showLoader(loader) {
  loader.className = 'page-loader loading'
  loader.style.opacity = '1'
  loader.style.width = '0%'
  setTimeout(() => {
    loader.style.width = `${LOADER_STEP}%`
  }, 10)
}

function hideLoader(loader) {
  loader.className = 'page-loader finished'
  setTimeout(() => {
    loader.className = 'page-loader'
    loader.style.opacity = '0'
    loader.style.width = '0%'
  }, LOADER_HIDE_DELAY)
}

function saveMusicState(music) {
  if (!music) return
  localStorage.setItem(STORAGE_KEYS.currentTime, music.currentTime)
  localStorage.setItem(STORAGE_KEYS.paused, music.paused)
}

function isLocalLink(link) {
  if (link.hasAttribute('data-no-spa')) return false
  const href = link.getAttribute('href')
  if (!href) return false
  if (href.includes('://') || href.startsWith('mailto:') || href.startsWith('tel:')) return false
  if (link.hasAttribute('download') || link.target) return false
  return href.endsWith('.html') || href.startsWith('./') || href.startsWith('/') || !href.includes('.')
}

export function initRouting() {
  window.addEventListener('popstate', () => {
    loadPage(window.location.pathname, false)
  })

  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
      const link = event.target.nodeName === 'A' ? event.target : event.target.closest('a')
      if (!link || !isLocalLink(link)) return

      const targetUrl = link.href.replace(/\.html$/, '')
      if (isSameUrl(targetUrl, window.location.href)) return

      event.preventDefault()
      event.stopPropagation()
      loadPage(targetUrl, true)
    },
    true,
  )

  document.addEventListener('forceMusicPlay', (event) => {
    const music = document.getElementById('bg-music')
    if (music && event.detail.wasPlaying && music.paused) {
      music.play().catch(() => {})
    }
    updateUI()
  })
}

export function loadPage(url, push) {
  if (isTransitioning) return

  if (currentFetchController) currentFetchController.abort()
  currentFetchController = new AbortController()
  isTransitioning = true

  const music = document.getElementById('bg-music')
  const wasPlaying = music ? !music.paused : false
  saveMusicState(music)

  const loader = getOrCreateLoader()
  showLoader(loader)

  const content = findContent()
  if (content) content.style.opacity = '0'

  fetch(toFetchUrl(url), { signal: currentFetchController.signal })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.text()
    })
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, 'text/html')
      document.title = doc.title

      const newContent = findContent(doc)
      const liveContent = findContent()
      if (!newContent || !liveContent) {
        window.location.href = url
        return
      }

      if (push) history.pushState(null, '', normalizeUrl(url))

      liveContent.parentElement.replaceChild(newContent, liveContent)
      newContent.style.opacity = '0'
      newContent.offsetHeight
      newContent.style.transition = `opacity ${CONTENT_FADE_MS}`
      newContent.style.opacity = '1'
      window.scrollTo(0, 0)

      if (newContent.querySelector('.projects-grid')) initProjectSlider()
      if (newContent.querySelector('#tiktok-card')) fetchTikTokStats()

      const player = document.getElementById('mobile-music-player')
      if (player) {
        const isMini = newContent.classList.contains('projects-container') || newContent.classList.contains('coming-soon')
        player.classList.toggle('mini-player-mode', isMini)
      }

      updateNavActiveState()
      syncPlayerElements(false)
      hideLoader(loader)

      document.dispatchEvent(new CustomEvent('forceMusicPlay', { detail: { wasPlaying, url } }))
    })
    .catch((error) => {
      if (error.name === 'AbortError') {
        isTransitioning = false
        return
      }
      console.error('[SPA] Navigation Error:', error)
      window.location.href = url
    })
    .finally(() => {
      isTransitioning = false
      currentFetchController = null
    })
}

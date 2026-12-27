import { fetchTikTokStats } from '../services/tiktokApi.js'
import { initProjectSlider } from './projectSlider.js'
import { updateNavActiveState } from './nav.js'
import { syncPlayerElements, updateUI, getMedia, resetTransientPlayerUi } from '../components/player.js'
import { STORAGE_KEYS } from '../config/player.js'
import { normalizePath } from '../utils/url.js'
import { initDiscordStatus } from '../services/discordStatus.js'

const CONTENT_SELECTORS = ['.wrapper', '.projects-container', '.coming-soon']
const LOADER_STEP = 70
const LOADER_HIDE_DELAY = 500
const CONTENT_FADE_MS = '0.4s ease'

const USE_CLEAN_URLS = import.meta.env.PROD && !['localhost', '127.0.0.1'].includes(window.location.hostname)

let activeRequestId = 0
let currentFetchController = null

function findContent(root = document) {
  for (const selector of CONTENT_SELECTORS) {
    const element = root.querySelector(selector)
    if (element) return element
  }
  return null
}

function syncHeadMeta(doc) {
  const metaSelectors = [
    'meta[name="description"]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[property="og:url"]',
    'meta[property="og:image"]',
    'meta[property="og:image:width"]',
    'meta[property="og:image:height"]',
    'meta[property="og:image:alt"]',
    'meta[name="twitter:card"]',
    'meta[name="twitter:title"]',
    'meta[name="twitter:description"]',
    'meta[name="twitter:image"]',
    'meta[name="twitter:image:alt"]',
  ]
  for (const selector of metaSelectors) {
    const source = doc.head.querySelector(selector)
    const target = document.head.querySelector(selector)
    if (!source || !target) continue
    target.setAttribute('content', source.getAttribute('content') || '')
  }
  const sourceCanonical = doc.head.querySelector('link[rel="canonical"]')
  const targetCanonical = document.head.querySelector('link[rel="canonical"]')
  if (sourceCanonical && targetCanonical) {
    targetCanonical.setAttribute('href', sourceCanonical.getAttribute('href') || '')
  }
}

function toFetchUrl(url) {
  const path = normalizePath(url)
  if (!USE_CLEAN_URLS) return path === '/' ? '/index.html' : `${path}.html`
  return path === '/' ? '/' : path
}

function isSamePath(a, b) {
  return normalizePath(a) === normalizePath(b)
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
}

function isLocalLink(link) {
  if (link.hasAttribute('data-no-spa')) return false
  const href = link.getAttribute('href')
  if (!href) return false
  if (href.startsWith('#')) return false
  if (href.includes('://') || href.startsWith('mailto:') || href.startsWith('tel:')) return false
  if (link.hasAttribute('download') || link.target) return false
  return href.endsWith('.html') || href.startsWith('./') || href.startsWith('/') || !href.includes('.')
}

export function initRouting() {
  window.addEventListener('popstate', () => {
    loadPage(window.location.href, false)
  })

  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
      const link = event.target.nodeName === 'A' ? event.target : event.target.closest('a')
      if (!link || !isLocalLink(link)) return

      const targetUrl = normalizePath(link.href)
      if (isSamePath(targetUrl, window.location.href)) return

      event.preventDefault()
      loadPage(targetUrl, true)
    },
    true,
  )

  document.addEventListener('forceMusicPlay', (event) => {
    const music = getMedia()
    if (music && event.detail.wasPlaying && music.paused) {
      music.play().catch(() => {})
    }
    updateUI()
  })
}

export function loadPage(url, push) {
  if (currentFetchController) currentFetchController.abort()
  const controller = new AbortController()
  currentFetchController = controller
  const requestId = ++activeRequestId
  const isCurrent = () => requestId === activeRequestId

  const music = getMedia()
  const wasPlaying = music ? !music.paused : false
  saveMusicState(music)

  const loader = getOrCreateLoader()
  showLoader(loader)

  const content = findContent()
  if (content) content.style.opacity = '0'

  fetch(toFetchUrl(url), { signal: controller.signal })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.text()
    })
    .then((html) => {
      if (!isCurrent()) return
      const doc = new DOMParser().parseFromString(html, 'text/html')
      document.title = doc.title
      syncHeadMeta(doc)

      const newContent = findContent(doc)
      const liveContent = findContent()
      if (!newContent || !liveContent) {
        window.location.href = url
        return
      }

      const nextPath = normalizePath(url)
      if (push) history.pushState(null, '', nextPath)

      liveContent.parentElement.replaceChild(newContent, liveContent)
      resetTransientPlayerUi()
      newContent.style.opacity = '0'
      newContent.offsetHeight
      newContent.style.transition = `opacity ${CONTENT_FADE_MS}`
      newContent.style.opacity = '1'
      window.scrollTo(0, 0)

      if (newContent.querySelector('.projects-grid')) initProjectSlider()
      if (newContent.querySelector('#tiktok-card')) fetchTikTokStats()
      if (newContent.querySelector('.avatar-status')) initDiscordStatus()

      updateNavActiveState()
      syncPlayerElements(false)
      hideLoader(loader)

      document.dispatchEvent(new CustomEvent('forceMusicPlay', { detail: { wasPlaying, url: nextPath } }))
    })
    .catch((error) => {
      if (error.name === 'AbortError' || !isCurrent()) return
      console.error('[SPA] Navigation Error:', error)
      window.location.href = url
    })
    .finally(() => {
      if (isCurrent()) currentFetchController = null
    })
}

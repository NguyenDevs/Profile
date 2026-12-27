import { all } from '../utils/dom.js'
import { normalizePath } from '../utils/url.js'

export function initNavigation() {
  const nav = document.getElementById('bottom-nav')
  const toggle = document.getElementById('nav-toggle')
  if (!nav || !toggle) return

  toggle.addEventListener('click', (event) => {
    event.stopPropagation()
    nav.classList.toggle('expanded')
  })

  document.addEventListener('click', () => {
    nav.classList.remove('expanded')
  })

  nav.addEventListener('click', (event) => {
    event.stopPropagation()
  })
}

export function updateNavActiveState() {
  const current = normalizePath(window.location.href)
  all('.nav-item').forEach((item) => {
    const href = item.getAttribute('href')
    if (!href) {
      item.classList.remove('active')
      return
    }
    const target = normalizePath(new URL(href, window.location.href).href)
    item.classList.toggle('active', target === current)
  })
}

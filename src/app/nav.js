import { all } from '../utils/dom.js'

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

  all('.nav-item', nav).forEach((item) => {
    item.addEventListener('click', () => {
      nav.classList.remove('expanded')
    })
  })

  nav.addEventListener('click', (event) => {
    event.stopPropagation()
  })
}

export function updateNavActiveState() {
  const path = window.location.pathname
  let filename = path.split('/').pop() || 'index.html'
  if (filename === '') filename = 'index.html'

  all('.nav-item').forEach((item) => {
    const href = item.getAttribute('href')
    const isActive = href === filename || (filename === 'index.html' && (href === './' || href === 'index.html'))
    item.classList.toggle('active', isActive)
  })
}

import { MOBILE_BREAKPOINT } from '../config/site.js'
import { pointer, updatePointer } from './pointer.js'

const STRIP_FONTS = ['Kablammo', 'Bungee', 'Rubik Glitch', 'Tiny5 Duo', 'Permanent Marker', 'Griffy', 'Rubik Maze']

const STRIP_PATHS = [
  { rotate: -30, startX: -250, endX: 250, left: '0', bottom: '15%', top: 'auto', right: 'auto' },
  { rotate: 25, startX: -250, endX: 250, left: '0', top: '12%', bottom: 'auto', right: 'auto' },
  { rotate: -25, startX: 250, endX: -250, right: '0', bottom: '15%', left: 'auto', top: 'auto' },
  { rotate: 35, startX: 250, endX: -250, left: '50%', top: '10%', bottom: 'auto', right: 'auto' },
]

function pickFont() {
  if (Math.random() < 0.5) return ''
  return STRIP_FONTS[Math.floor(Math.random() * STRIP_FONTS.length)]
}

function pickPath(exclude) {
  const pool = exclude >= 0 ? STRIP_PATHS.filter((_, index) => index !== exclude) : STRIP_PATHS
  return pool[Math.floor(Math.random() * pool.length)]
}

function runSingle(element, path, duration, font) {
  if (element._anim) element._anim.cancel()
  element.style.left = path.left
  element.style.right = path.right
  element.style.top = path.top
  element.style.bottom = path.bottom
  element.style.transform = `rotate(${path.rotate}deg) translateX(${path.startX}%)`
  element.style.opacity = '1'
  element.style.fontFamily = font ? `'${font}', sans-serif` : ''
  element.classList.add('active')
  element.offsetHeight
  element._anim = element.animate(
    [
      { transform: `rotate(${path.rotate}deg) translateX(${path.startX}%)` },
      { transform: `rotate(${path.rotate}deg) translateX(${path.endX}%)` },
    ],
    { duration, easing: 'linear', fill: 'forwards' },
  )
}

export function createAuroraCursor() {
  const bubble = document.querySelector('.interactive')
  const container = document.querySelector('.gradients-container')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let running = false
  let frame = 0
  let lastTime = 0
  let offsetX = 0
  let offsetY = 0

  function move(now) {
    if (!running) {
      frame = 0
      return
    }
    if (document.hidden) {
      frame = 0
      return
    }
    const dt = Math.min((now - lastTime) / 1000, 0.05)
    lastTime = now
    updatePointer(dt)

    const targetX = pointer.enabled ? -pointer.nx * 12 : 0
    const targetY = pointer.enabled ? -pointer.ny * 9 : 0
    const ease = 1 - Math.exp(-dt * 5)
    offsetX += (targetX - offsetX) * ease
    offsetY += (targetY - offsetY) * ease
    if (container) {
      container.style.transform = `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0)`
    }
    if (bubble) {
      bubble.style.transform = `translate(${Math.round(pointer.x)}px, ${Math.round(pointer.y)}px)`
      bubble.style.opacity = (pointer.presence * 0.7).toFixed(3)
    }
    frame = requestAnimationFrame(move)
  }

  function onVisibility() {
    if (!running) return
    if (document.hidden) {
      cancelAnimationFrame(frame)
      frame = 0
    } else if (!frame) {
      lastTime = performance.now()
      frame = requestAnimationFrame(move)
    }
  }

  function start() {
    if (running) return
    if (reducedMotion.matches) {
      if (bubble) bubble.style.opacity = '0'
      if (container) container.style.transform = 'translate3d(0, 0, 0)'
      return
    }
    running = true
    lastTime = performance.now()
    document.addEventListener('visibilitychange', onVisibility)
    frame = requestAnimationFrame(move)
  }

  function stop() {
    running = false
    cancelAnimationFrame(frame)
    frame = 0
    document.removeEventListener('visibilitychange', onVisibility)
    if (bubble) bubble.style.opacity = '0'
    if (container) container.style.transform = 'translate3d(0, 0, 0)'
  }

  return { setActive: (active, motion) => (active && motion ? start() : stop()) }
}

export function createTextStrip() {
  const mainElement = document.querySelector('.bg-text-strip-inner')
  const shadowElement = mainElement?.nextElementSibling
  let active = false
  let startTimer = 0
  const pendingTimers = new Set()

  function schedule(callback, delay) {
    const id = setTimeout(() => {
      pendingTimers.delete(id)
      callback()
    }, delay)
    pendingTimers.add(id)
    return id
  }

  function runStrip() {
    if (!active || !mainElement || !shadowElement) return
    const mainPath = pickPath(-1)
    const shadowPath = pickPath(STRIP_PATHS.indexOf(mainPath))
    const mainSweep = 6000 + Math.random() * 9000
    const shadowSweep = mainSweep * 1.3
    const longest = shadowSweep + 500
    const cooldown = Math.max(8000, 30000 - longest)
    const font = pickFont()

    runSingle(mainElement, mainPath, mainSweep, font)
    schedule(() => runSingle(shadowElement, shadowPath, shadowSweep, font), 500)
    schedule(runStrip, longest + cooldown)
  }

  function onVisibility() {
    for (const element of [mainElement, shadowElement]) {
      const animation = element?._anim
      if (!animation) continue
      if (document.hidden) animation.pause()
      else animation.play()
    }
  }

  function start() {
    if (active || !mainElement || window.innerWidth <= MOBILE_BREAKPOINT) return
    active = true
    document.addEventListener('visibilitychange', onVisibility)
    startTimer = schedule(runStrip, Math.random() * 10000)
  }

  function stop() {
    active = false
    document.removeEventListener('visibilitychange', onVisibility)
    clearTimeout(startTimer)
    pendingTimers.forEach((id) => clearTimeout(id))
    pendingTimers.clear()
    for (const element of [mainElement, shadowElement]) {
      if (!element) continue
      if (element._anim) element._anim.cancel()
      element.classList.remove('active')
      element.style.opacity = '0'
    }
  }

  return { setActive: (value) => (value ? start() : stop()) }
}

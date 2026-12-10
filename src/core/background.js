import { MOBILE_BREAKPOINT } from '../config/site.js'

const STRIP_FONTS = ['Kablammo', 'Bungee', 'Rubik Glitch', 'Jersey 10 Charted', 'Griffy', 'Rubik Maze']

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
  let running = false
  let frame = 0
  let curX = 0
  let curY = 0
  let targetX = 0
  let targetY = 0

  function move() {
    if (!running) return
    curX += (targetX - curX) / 20
    curY += (targetY - curY) / 20
    if (bubble) bubble.style.transform = `translate(${Math.round(curX)}px, ${Math.round(curY)}px)`
    frame = requestAnimationFrame(move)
  }

  function onPointer(event) {
    targetX = event.clientX
    targetY = event.clientY
  }

  function start() {
    if (running || !bubble) return
    running = true
    window.addEventListener('mousemove', onPointer)
    frame = requestAnimationFrame(move)
  }

  function stop() {
    running = false
    cancelAnimationFrame(frame)
    window.removeEventListener('mousemove', onPointer)
  }

  return { setActive: (active) => (active ? start() : stop()) }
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

  function start() {
    if (active || !mainElement || window.innerWidth <= MOBILE_BREAKPOINT) return
    active = true
    startTimer = schedule(runStrip, Math.random() * 10000)
  }

  function stop() {
    active = false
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

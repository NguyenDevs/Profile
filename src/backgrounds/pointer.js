const FINE_POINTER_QUERY = window.matchMedia('(hover: hover) and (pointer: fine)')
const TOUCH_SUPPRESS_MS = 900
const EASE = 10

export const pointer = {
  x: 0,
  y: 0,
  nx: 0,
  ny: 0,
  presence: 0,
  enabled: false,
}

let targetX = 0
let targetY = 0
let targetPresence = 0
let hasPosition = false
let touchUntil = 0
let fine = FINE_POINTER_QUERY.matches

function onPointerMove(event) {
  if (event.pointerType === 'touch') {
    touchUntil = performance.now() + TOUCH_SUPPRESS_MS
    targetPresence = 0
    return
  }
  if (event.pointerType !== 'mouse' || !fine || performance.now() < touchUntil) return
  targetX = event.clientX
  targetY = event.clientY
  targetPresence = 1
  if (!hasPosition) {
    pointer.x = targetX
    pointer.y = targetY
    hasPosition = true
  }
}

function onPointerDown(event) {
  if (event.pointerType === 'touch') {
    touchUntil = performance.now() + TOUCH_SUPPRESS_MS
    targetPresence = 0
  }
}

function onPointerLeave(event) {
  if (event.pointerType && event.pointerType !== 'mouse') return
  targetPresence = 0
}

function onBlur() {
  targetPresence = 0
}

function onVisibility() {
  if (document.hidden) targetPresence = 0
}

function onFinePointerChange() {
  fine = FINE_POINTER_QUERY.matches
  if (!fine) targetPresence = 0
}

function onMouseOut(event) {
  if (!event.relatedTarget) targetPresence = 0
}

window.addEventListener('pointermove', onPointerMove, { passive: true })
window.addEventListener('pointerdown', onPointerDown, { passive: true })
document.addEventListener('pointerleave', onPointerLeave, { passive: true })
window.addEventListener('mouseout', onMouseOut, { passive: true })
window.addEventListener('blur', onBlur)
document.addEventListener('visibilitychange', onVisibility)
if (FINE_POINTER_QUERY.addEventListener) FINE_POINTER_QUERY.addEventListener('change', onFinePointerChange)

export function updatePointer(dt) {
  const step = 1 - Math.exp(-Math.max(0, Math.min(dt, 0.1)) * EASE)
  if (hasPosition) {
    pointer.x += (targetX - pointer.x) * step
    pointer.y += (targetY - pointer.y) * step
  }
  pointer.presence += (targetPresence - pointer.presence) * step
  if (pointer.presence < 0.001) pointer.presence = 0
  const width = window.innerWidth || 1
  const height = window.innerHeight || 1
  pointer.nx = (pointer.x / width - 0.5) * 2 * pointer.presence
  pointer.ny = (pointer.y / height - 0.5) * 2 * pointer.presence
  pointer.enabled = fine && pointer.presence > 0.002
  return pointer
}

export function pointerRepel(x, y, radius, strength, out) {
  out.x = 0
  out.y = 0
  if (!pointer.enabled) return out
  const dx = x - pointer.x
  const dy = y - pointer.y
  const square = dx * dx + dy * dy
  if (square >= radius * radius || square < 0.0001) return out
  const distance = Math.sqrt(square)
  const falloff = 1 - distance / radius
  const force = falloff * falloff * pointer.presence * strength
  out.x = (dx / distance) * force
  out.y = (dy / distance) * force
  return out
}

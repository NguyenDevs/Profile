const CHARSET = ' .,:;+*#%@'

export function createAsciiBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'ascii-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const pointer = { x: -9999, y: -9999 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let active = false
  let motion = true
  let intensity = 0.6
  let color = '#c4b5fd'
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function draw() {
    if (!width || !height) return
    const cell = Math.max(15, Math.round(width / 90))
    const columns = Math.ceil(width / cell)
    const rows = Math.ceil(height / cell)
    context.clearRect(0, 0, width, height)
    context.font = `${cell - 2}px "DM Mono", ui-monospace, monospace`
    context.textBaseline = 'top'
    context.fillStyle = color

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const x = column * cell
        const y = row * cell
        const field =
          Math.sin(column * 0.18 + elapsed) +
          Math.cos(row * 0.22 - elapsed * 0.8) +
          Math.sin((column + row) * 0.12 + elapsed * 0.5)
        const distance = Math.hypot(x - pointer.x, y - pointer.y)
        const boost = Math.max(0, 1 - distance / 220)
        const value = Math.max(0, (field + 3) / 6) * (0.35 + intensity * 0.65) + boost * 0.5
        if (value < 0.3) continue
        const character = CHARSET[Math.min(CHARSET.length - 1, Math.floor(value * CHARSET.length))]
        context.globalAlpha = Math.min(0.85, 0.06 + value * 0.5 * intensity + boost * 0.3)
        context.fillText(character, x, y)
      }
    }
    context.globalAlpha = 1
  }

  function tick(now) {
    if (!active) {
      frame = 0
      return
    }
    frame = requestAnimationFrame(tick)
    if (document.hidden) return
    if (now - lastTime < 66) return
    lastTime = now
    elapsed += 0.08
    draw()
  }

  function cancelLoop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }

  function syncLoop() {
    if (!active) {
      cancelLoop()
      return
    }
    if (!motion || reducedMotion) {
      cancelLoop()
      draw()
      return
    }
    if (!frame) {
      lastTime = 0
      frame = requestAnimationFrame(tick)
    }
  }

  function onPointer(event) {
    pointer.x = event.clientX
    pointer.y = event.clientY
  }

  function onResize() {
    if (!active) return
    resize()
    syncLoop()
    if (!motion || reducedMotion) draw()
  }

  function onVisibility() {
    if (active && !document.hidden) syncLoop()
  }

  window.addEventListener('mousemove', onPointer)
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', onVisibility)

  return {
    setActive(isActive, isMotion, nextIntensity, nextColor) {
      active = isActive
      motion = isMotion
      intensity = nextIntensity
      color = nextColor
      canvas.classList.toggle('is-active', active)
      if (active) {
        resize()
        syncLoop()
      } else {
        cancelLoop()
        context.clearRect(0, 0, width, height)
      }
    },
    setColor(nextColor) {
      color = nextColor
      if (active && (!motion || reducedMotion)) draw()
    },
  }
}

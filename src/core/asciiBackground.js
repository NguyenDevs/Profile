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
  let cell = 16
  let frame = 0
  let lastTime = 0
  let elapsed = 0
  let streams = []

  function makeStreams() {
    const count = Math.max(6, Math.min(18, Math.round(width / 130)))
    const columns = Math.ceil(width / cell)
    streams = Array.from({ length: count }, () => {
      const trail = 5 + Math.floor(Math.random() * 9)
      return {
        x: Math.floor(Math.random() * columns) * cell,
        y: Math.random() * height,
        speed: cell * (0.18 + Math.random() * 0.55),
        trail,
        seed: Math.random() * 1000,
      }
    })
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    cell = Math.max(15, Math.round(width / 90))
    makeStreams()
  }

  function drawAura() {
    if (pointer.x < -1000) return
    const aura = context.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 300)
    aura.addColorStop(0, color)
    aura.addColorStop(1, 'transparent')
    context.globalAlpha = 0.04 + intensity * 0.06
    context.fillStyle = aura
    context.fillRect(0, 0, width, height)
    context.globalAlpha = 1
  }

  function drawField() {
    const columns = Math.ceil(width / cell)
    const rows = Math.ceil(height / cell)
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
        context.globalAlpha = Math.min(0.7, 0.05 + value * 0.38 * intensity + boost * 0.24)
        context.fillText(character, x, y)
      }
    }
  }

  function drawStreams() {
    context.font = `${cell - 2}px "DM Mono", ui-monospace, monospace`
    context.textBaseline = 'top'
    context.fillStyle = color
    for (const stream of streams) {
      for (let index = 0; index < stream.trail; index += 1) {
        const y = stream.y - index * cell
        if (y < -cell || y > height) continue
        const charIndex = (Math.floor(stream.seed) + index * 5) % CHARSET.length
        const character = CHARSET[Math.max(1, charIndex)]
        const falloff = 1 - index / stream.trail
        context.globalAlpha = falloff * (0.1 + intensity * 0.32)
        context.fillText(character, stream.x, y)
      }
      if (stream.y >= 0 && stream.y <= height) {
        context.globalAlpha = 0.42 + intensity * 0.32
        context.fillText(CHARSET[CHARSET.length - 1], stream.x, stream.y)
      }
    }
    context.globalAlpha = 1
  }

  function drawOverlay() {
    context.fillStyle = 'rgba(0, 0, 0, 0.06)'
    for (let y = 0; y < height; y += 4) context.fillRect(0, y, width, 1)

    const vignette = context.createRadialGradient(width / 2, height * 0.48, Math.min(width, height) * 0.25, width / 2, height * 0.48, Math.max(width, height) * 0.8)
    vignette.addColorStop(0, 'transparent')
    vignette.addColorStop(1, 'rgba(4, 4, 8, 0.66)')
    context.fillStyle = vignette
    context.fillRect(0, 0, width, height)
  }

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    drawAura()
    drawField()
    drawStreams()
    drawOverlay()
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
    for (const stream of streams) {
      stream.y += stream.speed
      if (stream.y - stream.trail * cell > height) {
        stream.y = -cell * Math.random() * 6
        stream.x = Math.floor(Math.random() * Math.ceil(width / cell)) * cell
      }
    }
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

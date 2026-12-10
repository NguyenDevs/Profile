export function createTopoBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'topo-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5, y: 0.5 }
  const palette = { accent: '#a78bfa', accent3: '#c4b5fd' }
  const hills = [
    { x: 0.28, y: 0.36, scale: 0.36, rings: 10, phase: 0, rotation: 0.25, key: 'accent3' },
    { x: 0.72, y: 0.3, scale: 0.28, rings: 8, phase: 1.7, rotation: -0.4, key: 'accent' },
    { x: 0.58, y: 0.74, scale: 0.42, rings: 11, phase: 3.2, rotation: 0.55, key: 'accent3' },
    { x: 0.16, y: 0.8, scale: 0.22, rings: 7, phase: 4.6, rotation: -0.2, key: 'accent' },
    { x: 0.86, y: 0.68, scale: 0.24, rings: 7, phase: 5.4, rotation: 0.3, key: 'accent3' },
  ]
  const segments = 96

  let active = false
  let motion = true
  let intensity = 0.6
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0

  function readPalette() {
    const styles = getComputedStyle(document.documentElement)
    palette.accent = styles.getPropertyValue('--accent').trim() || palette.accent3
    palette.accent3 = styles.getPropertyValue('--accent3').trim() || palette.accent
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
  }

  function drawHill(hill, index) {
    const base = Math.min(width, height) * hill.scale
    const parallax = 0.035
    const centerX = width * (hill.x + (pointer.x - 0.5) * parallax)
    const centerY = height * (hill.y + (pointer.y - 0.5) * parallax)
    const color = hill.key === 'accent' ? palette.accent : palette.accent3
    const cosRotation = Math.cos(hill.rotation + Math.sin(elapsed * 0.08 + hill.phase) * 0.1)
    const sinRotation = Math.sin(hill.rotation + Math.sin(elapsed * 0.08 + hill.phase) * 0.1)

    const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, base)
    glow.addColorStop(0, color)
    glow.addColorStop(1, 'transparent')
    context.globalAlpha = 0.025 + intensity * 0.04
    context.fillStyle = glow
    context.fillRect(centerX - base, centerY - base, base * 2, base * 2)

    context.strokeStyle = color
    const spacing = base / hill.rings
    for (let ring = 0; ring < hill.rings; ring += 1) {
      const radius = spacing * (ring + 1) * (1 + Math.sin(elapsed * 0.25 + hill.phase + ring * 0.4) * 0.02)
      const isIndex = ring % 3 === 0
      context.globalAlpha = (isIndex ? 0.26 : 0.12) * (0.4 + intensity * 0.85) * (1 - (ring / hill.rings) * 0.35)
      context.lineWidth = isIndex ? 1.15 : 0.7
      context.beginPath()
      for (let step = 0; step <= segments; step += 1) {
        const angle = (step / segments) * Math.PI * 2
        const wobble =
          1 +
          Math.sin(angle * 3 + elapsed * 0.45 + ring * 0.35 + hill.phase) * 0.09 +
          Math.sin(angle * 5 - elapsed * 0.32 + ring * 0.2 + index) * 0.05
        const radiusX = Math.cos(angle) * radius * wobble * 1.08
        const radiusY = Math.sin(angle) * radius * wobble * 0.92
        const x = centerX + radiusX * cosRotation - radiusY * sinRotation
        const y = centerY + radiusX * sinRotation + radiusY * cosRotation
        if (step === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      }
      context.closePath()
      context.stroke()
    }
  }

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    hills.forEach((hill, index) => drawHill(hill, index))
    context.globalAlpha = 1

    const vignette = context.createRadialGradient(width / 2, height * 0.48, Math.min(width, height) * 0.3, width / 2, height * 0.48, Math.max(width, height) * 0.82)
    vignette.addColorStop(0, 'transparent')
    vignette.addColorStop(1, 'rgba(4, 4, 8, 0.55)')
    context.fillStyle = vignette
    context.fillRect(0, 0, width, height)
  }

  function tick(now) {
    if (!active) {
      frame = 0
      return
    }
    frame = requestAnimationFrame(tick)
    if (document.hidden) return
    if (now - lastTime < 33) return
    lastTime = now
    elapsed += 0.033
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
    pointer.x = event.clientX / window.innerWidth
    pointer.y = event.clientY / window.innerHeight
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
      if (nextColor) palette.accent3 = nextColor
      readPalette()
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
      palette.accent3 = nextColor
      readPalette()
      if (active && (!motion || reducedMotion)) draw()
    },
  }
}

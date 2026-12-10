export function createGridBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'grid-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5 }
  const palette = { accent: '#a78bfa', accent2: '#7c3aed', accent3: '#c4b5fd' }

  let active = false
  let motion = true
  let intensity = 0.6
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0
  let stars = []

  function readPalette() {
    const styles = getComputedStyle(document.documentElement)
    palette.accent = styles.getPropertyValue('--accent').trim() || palette.accent3
    palette.accent2 = styles.getPropertyValue('--accent2').trim() || palette.accent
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
    const count = Math.max(40, Math.min(140, Math.round(width / 12)))
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.5,
      size: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
    }))
  }

  function drawStars(horizon) {
    for (const star of stars) {
      if (star.y > horizon - 30) continue
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 1.1 + star.phase))
      context.globalAlpha = (0.15 + intensity * 0.5) * twinkle
      context.fillStyle = star.phase > 3.6 ? palette.accent3 : '#f4f2fb'
      context.beginPath()
      context.arc(star.x, star.y, star.size, 0, Math.PI * 2)
      context.fill()
    }
  }

  function drawSun(sunX, sunY, radius) {
    const glow = context.createRadialGradient(sunX, sunY, 0, sunX, sunY, radius * 3.4)
    glow.addColorStop(0, palette.accent3)
    glow.addColorStop(0.38, palette.accent)
    glow.addColorStop(1, 'transparent')
    context.globalAlpha = 0.08 + intensity * 0.14
    context.fillStyle = glow
    context.fillRect(0, 0, width, height * 0.7)
    context.globalAlpha = 1

    context.save()
    context.beginPath()
    context.arc(sunX, sunY, radius, 0, Math.PI * 2)
    context.clip()
    const sunGradient = context.createLinearGradient(0, sunY - radius, 0, sunY + radius)
    sunGradient.addColorStop(0, palette.accent3)
    sunGradient.addColorStop(0.5, palette.accent)
    sunGradient.addColorStop(1, palette.accent2)
    context.fillStyle = sunGradient
    context.fillRect(sunX - radius, sunY - radius, radius * 2, radius * 2)
    context.fillStyle = 'rgba(5, 5, 10, 0.92)'
    for (let index = 0; index < 8; index += 1) {
      const stripeY = sunY - radius * 0.05 + index * (radius * 0.15)
      const stripeHeight = 1 + index * 0.85
      context.fillRect(sunX - radius, stripeY, radius * 2, stripeHeight)
    }
    context.restore()

    context.globalAlpha = 0.5 + intensity * 0.4
    context.strokeStyle = palette.accent3
    context.shadowColor = palette.accent3
    context.shadowBlur = 22
    context.lineWidth = 1.5
    context.beginPath()
    context.arc(sunX, sunY, radius, 0, Math.PI * 2)
    context.stroke()
    context.shadowBlur = 0
    context.globalAlpha = 1
  }

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    const horizon = height * 0.58
    const vanishX = width * (0.5 + (pointer.x - 0.5) * 0.06)
    const sunRadius = Math.min(width, height) * 0.13
    const sunY = horizon - sunRadius * 0.35

    drawStars(horizon)
    drawSun(vanishX, sunY, sunRadius)

    const haze = context.createLinearGradient(0, horizon - 90, 0, horizon + 40)
    haze.addColorStop(0, 'transparent')
    haze.addColorStop(0.55, palette.accent3)
    haze.addColorStop(1, 'transparent')
    context.globalAlpha = 0.08 + intensity * 0.14
    context.fillStyle = haze
    context.fillRect(0, horizon - 90, width, 130)
    context.globalAlpha = 1

    context.strokeStyle = palette.accent3
    context.shadowColor = palette.accent3
    context.shadowBlur = 26 * (0.4 + intensity)
    context.globalAlpha = 0.35 + intensity * 0.45
    context.beginPath()
    context.moveTo(0, horizon)
    context.lineTo(width, horizon)
    context.stroke()
    context.shadowBlur = 0

    const columns = 26
    const spread = width / columns
    context.strokeStyle = palette.accent
    for (let index = -columns; index <= columns; index += 1) {
      const bottomX = vanishX + index * spread
      context.globalAlpha = (0.05 + intensity * 0.16) * (1 - (Math.abs(index) / columns) * 0.45)
      context.beginPath()
      context.moveTo(vanishX, horizon)
      context.lineTo(bottomX, height)
      context.stroke()
    }

    const rows = 20
    for (let index = 0; index < rows; index += 1) {
      const progress = ((index / rows) + elapsed) % 1
      const y = horizon + Math.pow(progress, 2.4) * (height - horizon)
      context.globalAlpha = (0.04 + intensity * 0.22) * (0.2 + progress * 0.8)
      context.beginPath()
      context.moveTo(0, y)
      context.lineTo(width, y)
      context.stroke()
    }

    const vignette = context.createRadialGradient(width / 2, height * 0.52, Math.min(width, height) * 0.28, width / 2, height * 0.52, Math.max(width, height) * 0.78)
    vignette.addColorStop(0, 'transparent')
    vignette.addColorStop(1, 'rgba(5, 5, 10, 0.6)')
    context.globalAlpha = 1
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
    const delta = Math.min((now - lastTime) / 16.667, 2)
    lastTime = now
    elapsed = (elapsed + delta * 0.0016) % 1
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
      lastTime = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }

  function onPointer(event) {
    pointer.x = event.clientX / window.innerWidth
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

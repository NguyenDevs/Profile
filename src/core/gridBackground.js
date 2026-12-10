export function createGridBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'grid-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5 }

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
    context.clearRect(0, 0, width, height)
    const horizon = height * 0.56
    const vanishX = width * (0.5 + (pointer.x - 0.5) * 0.08)

    context.strokeStyle = color
    context.shadowColor = color
    context.shadowBlur = 26 * (0.4 + intensity)
    context.globalAlpha = 0.35 + intensity * 0.45
    context.beginPath()
    context.moveTo(0, horizon)
    context.lineTo(width, horizon)
    context.stroke()
    context.shadowBlur = 0

    const columns = 26
    const spread = width / columns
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

    context.globalAlpha = 1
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
      if (nextColor) color = nextColor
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

export function createRainBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'rain-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5 }
  const slant = 0.16

  let active = false
  let motion = true
  let intensity = 0.6
  let color = '#c4b5fd'
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let drops = []

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    const count = Math.max(80, Math.min(220, Math.round((width * height) / 11000)))
    drops = Array.from({ length: count }, () => {
      const depth = Math.random()
      return {
        x: Math.random() * (width + 120) - 60,
        y: Math.random() * height,
        depth,
        length: 8 + depth * 26,
        speed: 2 + depth * 6,
      }
    })
  }

  function step(delta) {
    for (const drop of drops) {
      drop.y += drop.speed * delta
      drop.x += drop.speed * slant * delta
      if (drop.y > height + drop.length || drop.x > width + 60) {
        drop.y = -drop.length
        drop.x = Math.random() * (width + 120) - 60
      }
    }
  }

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    context.strokeStyle = color
    const offsetX = (pointer.x - 0.5) * 24
    for (const drop of drops) {
      const x = drop.x + offsetX * drop.depth
      context.globalAlpha = (0.06 + intensity * 0.3) * (0.3 + drop.depth * 0.7)
      context.lineWidth = 0.6 + drop.depth * 0.9
      context.beginPath()
      context.moveTo(x, drop.y)
      context.lineTo(x - drop.length * slant, drop.y - drop.length)
      context.stroke()
    }
    context.globalAlpha = 1
    context.lineWidth = 1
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
    step(delta)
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

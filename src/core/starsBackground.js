export function createStarsBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'stars-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const pointer = { x: 0.5, y: 0.5 }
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
  let stars = []

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    const count = Math.max(90, Math.min(220, Math.round((width * height) / 8000)))
    stars = Array.from({ length: count }, () => {
      const depth = Math.random()
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        depth,
        size: 0.4 + depth * 1.4,
        speed: 0.12 + depth * 0.5,
        phase: Math.random() * Math.PI * 2,
      }
    })
  }

  function step(delta) {
    for (const star of stars) {
      star.y += star.speed * delta * 0.4
      if (star.y > height) {
        star.y = 0
        star.x = Math.random() * width
      }
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height)
    context.fillStyle = color
    const offsetX = (pointer.x - 0.5) * 26
    const offsetY = (pointer.y - 0.5) * 18
    for (const star of stars) {
      const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * (0.6 + star.depth * 1.6) + star.phase), 2)
      context.globalAlpha = Math.min(0.95, twinkle * (0.25 + intensity * 0.7))
      context.beginPath()
      context.arc(star.x - offsetX * star.depth, star.y - offsetY * star.depth, star.size, 0, Math.PI * 2)
      context.fill()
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
    elapsed += delta * 0.016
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

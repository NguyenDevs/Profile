export function createRainBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'rain-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const sprite = document.createElement('canvas')
  sprite.width = 36
  sprite.height = 120
  const spriteContext = sprite.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5 }
  const palette = { accent: '#a78bfa', accent3: '#c4b5fd' }
  const slant = 0.18
  const headX = 28
  const headY = 116

  let active = false
  let motion = true
  let intensity = 0.6
  let color = '#c4b5fd'
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let drops = []
  let ripples = []

  function readPalette() {
    const styles = getComputedStyle(document.documentElement)
    palette.accent = styles.getPropertyValue('--accent').trim() || color
    palette.accent3 = styles.getPropertyValue('--accent3').trim() || color
  }

  function buildSprite() {
    spriteContext.clearRect(0, 0, sprite.width, sprite.height)
    const gradient = spriteContext.createLinearGradient(8, 4, headX, headY)
    gradient.addColorStop(0, 'transparent')
    gradient.addColorStop(0.55, color)
    gradient.addColorStop(1, color)
    spriteContext.strokeStyle = gradient
    spriteContext.lineWidth = 2.4
    spriteContext.lineCap = 'round'
    spriteContext.shadowColor = color
    spriteContext.shadowBlur = 9
    spriteContext.beginPath()
    spriteContext.moveTo(8, 4)
    spriteContext.lineTo(headX, headY)
    spriteContext.stroke()
    spriteContext.shadowBlur = 0
    spriteContext.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    spriteContext.lineWidth = 0.9
    spriteContext.beginPath()
    spriteContext.moveTo(headX - 3, headY - 14)
    spriteContext.lineTo(headX, headY)
    spriteContext.stroke()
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
    const count = Math.max(110, Math.min(260, Math.round((width * height) / 9500)))
    drops = Array.from({ length: count }, () => {
      const depth = Math.random()
      return {
        x: Math.random() * (width + 160) - 80,
        y: Math.random() * (height + 160) - 160,
        depth,
        speed: 2.4 + depth * 7,
        scale: 0.45 + depth * 0.85,
      }
    })
    ripples = []
  }

  function spawnRipple(x, depth) {
    if (ripples.length > 22) return
    ripples.push({ x, y: height - 3, radius: 0, max: 10 + depth * 30, life: 1 })
  }

  function step(delta) {
    for (const drop of drops) {
      drop.y += drop.speed * delta
      drop.x += drop.speed * slant * delta
      if (drop.y > height + 40 || drop.x > width + 100) {
        if (Math.random() < 0.35) spawnRipple(drop.x - 20, drop.depth)
        drop.y = -40 - Math.random() * 120
        drop.x = Math.random() * (width + 160) - 80
      }
    }
    for (let index = ripples.length - 1; index >= 0; index -= 1) {
      ripples[index].life -= delta * 0.022
      ripples[index].radius = ripples[index].max * (1 - ripples[index].life)
      if (ripples[index].life <= 0) ripples.splice(index, 1)
    }
  }

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    const offsetX = (pointer.x - 0.5) * 26

    for (const drop of drops) {
      const x = drop.x + offsetX * drop.depth
      const scale = drop.scale
      context.globalAlpha = (0.07 + intensity * 0.3) * (0.3 + drop.depth * 0.7)
      context.drawImage(sprite, x - headX * scale, drop.y - headY * scale, sprite.width * scale, sprite.height * scale)
    }

    const mist = context.createLinearGradient(0, height * 0.55, 0, height)
    mist.addColorStop(0, 'transparent')
    mist.addColorStop(1, 'rgba(4, 4, 9, 0.62)')
    context.globalAlpha = 1
    context.fillStyle = mist
    context.fillRect(0, height * 0.55, width, height * 0.45)

    context.strokeStyle = palette.accent3
    for (const ripple of ripples) {
      context.globalAlpha = ripple.life * (0.18 + intensity * 0.3)
      context.lineWidth = 1
      context.beginPath()
      context.ellipse(ripple.x, ripple.y, ripple.radius, ripple.radius * 0.28, 0, 0, Math.PI * 2)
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
      color = nextColor
      readPalette()
      buildSprite()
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
      readPalette()
      buildSprite()
      if (active && (!motion || reducedMotion)) draw()
    },
  }
}

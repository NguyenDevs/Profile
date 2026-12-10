export function createStarsBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'stars-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const pointer = { x: 0.5, y: 0.5 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
  let shooting = []
  let nextShooting = 4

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
    const count = Math.max(180, Math.min(900, Math.round((width * height) / 2200)))
    stars = Array.from({ length: count }, () => {
      const depth = Math.random()
      const large = Math.random() < 0.015
      const size = large ? 1.9 + Math.random() * 1.1 : 0.3 + Math.pow(Math.random(), 1.7) * 1.6
      const tintRoll = Math.random()
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size,
        depth,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.25 + Math.random() * 1.8,
        twinkleAmount: 0.18 + Math.random() * 0.82,
        bright: 0.4 + Math.random() * 0.6,
        tint: tintRoll < 0.55 ? '#ffffff' : tintRoll < 0.82 ? '#f4f2fb' : tintRoll < 0.94 ? 'accent' : '#dbe6ff',
      }
    })
    shooting = []
  }

  function spawnShooting() {
    if (shooting.length >= 4) return
    const count = Math.random() < 0.25 ? 2 + Math.floor(Math.random() * 3) : 1
    const baseX = width * (0.05 + Math.random() * 0.7)
    const baseY = height * (0.05 + Math.random() * 0.3)
    const baseSpeed = 7 + Math.random() * 6
    const baseAngle = Math.PI * (0.14 + Math.random() * 0.12)
    const available = Math.min(count, 4 - shooting.length)
    for (let index = 0; index < available; index += 1) {
      const speed = baseSpeed * (0.86 + Math.random() * 0.28)
      const angle = baseAngle + (Math.random() - 0.5) * 0.08
      shooting.push({
        x: baseX + (Math.random() - 0.5) * 90,
        y: baseY + (Math.random() - 0.5) * 45,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.9 + Math.random() * 0.7,
        length: 70 + Math.random() * 100,
      })
    }
  }

  function stepShooting(delta) {
    for (let index = shooting.length - 1; index >= 0; index -= 1) {
      const meteor = shooting[index]
      meteor.x += meteor.vx * delta
      meteor.y += meteor.vy * delta
      meteor.life -= delta * 0.016
      if (meteor.life <= 0 || meteor.x > width + 100 || meteor.y > height + 100) shooting.splice(index, 1)
    }
  }

  function drawStars() {
    const offsetX = (pointer.x - 0.5) * 10
    const offsetY = (pointer.y - 0.5) * 7
    for (const star of stars) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * star.twinkleSpeed + star.phase)
      const shimmer = 0.5 + 0.5 * Math.sin(elapsed * star.twinkleSpeed * 2.6 + star.phase * 1.7)
      const twinkle = 1 - star.twinkleAmount + star.twinkleAmount * Math.pow(pulse, 2.2) * (0.82 + 0.18 * shimmer)
      context.globalAlpha = Math.min(0.95, twinkle * (0.3 + intensity * 0.62) * star.bright)
      context.fillStyle = star.tint === 'accent' ? palette.accent3 : star.tint
      context.beginPath()
      context.arc(star.x - offsetX * star.depth, star.y - offsetY * star.depth, star.size, 0, Math.PI * 2)
      context.fill()
    }
  }

  function drawShooting() {
    context.lineCap = 'round'
    for (const meteor of shooting) {
      const tailX = meteor.x - meteor.vx * (meteor.length / 10)
      const tailY = meteor.y - meteor.vy * (meteor.length / 10)
      const gradient = context.createLinearGradient(tailX, tailY, meteor.x, meteor.y)
      gradient.addColorStop(0, 'transparent')
      gradient.addColorStop(1, palette.accent3)
      context.globalAlpha = Math.min(1, meteor.life) * (0.5 + intensity * 0.5)
      context.strokeStyle = gradient
      context.lineWidth = 1.8
      context.beginPath()
      context.moveTo(tailX, tailY)
      context.lineTo(meteor.x, meteor.y)
      context.stroke()
      context.globalAlpha = Math.min(1, meteor.life)
      context.fillStyle = palette.accent3
      context.beginPath()
      context.arc(meteor.x, meteor.y, 1.7, 0, Math.PI * 2)
      context.fill()
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height)
    drawStars()
    drawShooting()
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
    if (elapsed > nextShooting) {
      spawnShooting()
      nextShooting = elapsed + 4 + Math.random() * 7
    }
    stepShooting(delta)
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

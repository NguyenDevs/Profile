export function createStarsBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'stars-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const pointer = { x: 0.5, y: 0.5 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const palette = { accent: '#a78bfa', accent2: '#7c3aed', accent3: '#c4b5fd' }
  const nebulae = [
    { x: 0.28, y: 0.32, r: 0.6, phase: 0, key: 'accent3' },
    { x: 0.72, y: 0.26, r: 0.52, phase: 2.1, key: 'accent' },
    { x: 0.52, y: 0.68, r: 0.64, phase: 4.2, key: 'accent2' },
    { x: 0.16, y: 0.74, r: 0.44, phase: 1.2, key: 'accent3' },
  ]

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
    const count = Math.max(90, Math.min(260, Math.round((width * height) / 7000)))
    stars = Array.from({ length: count }, () => {
      const depth = Math.random()
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        depth,
        size: 0.4 + depth * 1.6,
        speed: 0.12 + depth * 0.5,
        phase: Math.random() * Math.PI * 2,
        tint: Math.random() < 0.18 ? palette.accent3 : '#f4f2fb',
        bright: 0.55 + Math.random() * 0.45,
      }
    })
    shooting = []
  }

  function spawnShooting() {
    if (shooting.length > 2) return
    const speed = 7 + Math.random() * 6
    const angle = Math.PI * (0.14 + Math.random() * 0.12)
    shooting.push({
      x: width * (0.05 + Math.random() * 0.7),
      y: height * (0.05 + Math.random() * 0.3),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.9 + Math.random() * 0.7,
      maxLife: 1.6,
      length: 70 + Math.random() * 100,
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
    if (elapsed > nextShooting) {
      spawnShooting()
      nextShooting = elapsed + 4 + Math.random() * 7
    }
    for (let index = shooting.length - 1; index >= 0; index -= 1) {
      const meteor = shooting[index]
      meteor.x += meteor.vx * delta
      meteor.y += meteor.vy * delta
      meteor.life -= delta * 0.016
      if (meteor.life <= 0 || meteor.x > width + 100 || meteor.y > height + 100) shooting.splice(index, 1)
    }
  }

  function drawBand() {
    context.save()
    context.globalCompositeOperation = 'lighter'
    context.translate(width / 2, height / 2)
    context.rotate(-0.4)
    const band = context.createLinearGradient(0, -height * 0.22, 0, height * 0.22)
    band.addColorStop(0, 'transparent')
    band.addColorStop(0.5, palette.accent3)
    band.addColorStop(1, 'transparent')
    context.globalAlpha = 0.03 + intensity * 0.05
    context.fillStyle = band
    context.fillRect(-width, -height * 0.22, width * 2, height * 0.44)
    context.restore()
  }

  function drawNebulae() {
    context.save()
    context.globalCompositeOperation = 'lighter'
    for (const nebula of nebulae) {
      const centerX = width * (nebula.x + Math.sin(elapsed * 0.05 + nebula.phase) * 0.025)
      const centerY = height * (nebula.y + Math.cos(elapsed * 0.04 + nebula.phase) * 0.02)
      const radius = Math.min(width, height) * nebula.r
      const color = palette[nebula.key] || palette.accent3
      const gradient = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius)
      gradient.addColorStop(0, color)
      gradient.addColorStop(0.45, color)
      gradient.addColorStop(1, 'transparent')
      context.globalAlpha = (0.04 + intensity * 0.075) * (0.8 + 0.2 * Math.sin(elapsed * 0.3 + nebula.phase))
      context.fillStyle = gradient
      context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2)
    }
    context.restore()
  }

  function draw() {
    context.clearRect(0, 0, width, height)
    drawBand()
    drawNebulae()

    const offsetX = (pointer.x - 0.5) * 26
    const offsetY = (pointer.y - 0.5) * 18
    for (const star of stars) {
      const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * (0.6 + star.depth * 1.6) + star.phase), 2)
      const alpha = Math.min(0.95, twinkle * (0.25 + intensity * 0.7) * star.bright)
      const x = star.x - offsetX * star.depth
      const y = star.y - offsetY * star.depth
      context.fillStyle = star.tint
      context.globalAlpha = alpha
      context.beginPath()
      context.arc(x, y, star.size, 0, Math.PI * 2)
      context.fill()
      if (star.size > 1.35) {
        context.globalAlpha = alpha * 0.18
        context.beginPath()
        context.arc(x, y, star.size * 3, 0, Math.PI * 2)
        context.fill()
      }
    }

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

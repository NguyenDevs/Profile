export function createFlowBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'flow-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0 }
  const palette = { accent: '#a78bfa', accent3: '#c4b5fd' }

  let active = false
  let motion = true
  let intensity = 0.6
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0
  let particles = []

  function readPalette() {
    const styles = getComputedStyle(document.documentElement)
    palette.accent = styles.getPropertyValue('--accent').trim() || palette.accent3
    palette.accent3 = styles.getPropertyValue('--accent3').trim() || palette.accent
  }

  function spawn(particle) {
    const depth = 0.3 + Math.random() * 0.7
    particle.depth = depth
    particle.speed = 0.9 + depth * 2.6
    particle.x = Math.random() * width
    particle.y = Math.random() * height
    particle.prevX = particle.x
    particle.prevY = particle.y
    particle.life = 3 + Math.random() * 6
    particle.accent = Math.random() < 0.35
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
    const count = Math.max(120, Math.min(300, Math.round((width * height) / 5000)))
    particles = Array.from({ length: count }, () => {
      const particle = {}
      spawn(particle)
      return particle
    })
  }

  function fieldAngle(x, y) {
    let angle =
      Math.sin(x * 0.0021 + elapsed * 0.6) * 1.5 +
      Math.cos(y * 0.0026 - elapsed * 0.45) * 1.5 +
      Math.sin((x + y) * 0.0012 + elapsed * 0.3)
    const speed = Math.hypot(pointer.vx, pointer.vy)
    if (speed > 0.0001) {
      const centerX = pointer.x * width
      const centerY = pointer.y * height
      const distance = Math.hypot(x - centerX, y - centerY)
      if (distance < 380) {
        const influence = (1 - distance / 380) * Math.min(1, speed * 60) * 0.98
        const fieldX = Math.cos(angle)
        const fieldY = Math.sin(angle)
        const mouseX = pointer.vx / speed
        const mouseY = pointer.vy / speed
        angle = Math.atan2(fieldY * (1 - influence) + mouseY * influence, fieldX * (1 - influence) + mouseX * influence)
      }
    }
    return angle
  }

  function step(delta) {
    pointer.vx = pointer.vx * 0.7 + (pointer.x - pointer.px) * 0.3
    pointer.vy = pointer.vy * 0.7 + (pointer.y - pointer.py) * 0.3
    pointer.px = pointer.x
    pointer.py = pointer.y

    for (const particle of particles) {
      particle.prevX = particle.x
      particle.prevY = particle.y
      const angle = fieldAngle(particle.x, particle.y)
      particle.x += Math.cos(angle) * particle.speed * delta
      particle.y += Math.sin(angle) * particle.speed * delta

      particle.life -= delta * 0.016
      if (
        particle.life <= 0 ||
        particle.x < -40 ||
        particle.x > width + 40 ||
        particle.y < -40 ||
        particle.y > height + 40
      ) {
        spawn(particle)
      }
    }
  }

  function draw() {
    if (!width || !height) return
    context.globalCompositeOperation = 'destination-out'
    context.fillStyle = 'rgba(0, 0, 0, 0.13)'
    context.fillRect(0, 0, width, height)
    context.globalCompositeOperation = 'lighter'
    context.lineCap = 'round'

    for (const particle of particles) {
      const speedFactor = 0.3 + particle.depth * 0.7
      context.strokeStyle = particle.accent ? palette.accent : palette.accent3
      context.globalAlpha = (0.06 + intensity * 0.22) * speedFactor
      context.lineWidth = 0.5 + particle.depth * 1.2
      context.beginPath()
      context.moveTo(particle.prevX, particle.prevY)
      context.lineTo(particle.x, particle.y)
      context.stroke()
    }

    context.globalCompositeOperation = 'source-over'
    context.globalAlpha = 1
  }

  function drawStatic() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    context.globalCompositeOperation = 'lighter'
    context.lineCap = 'round'
    for (const particle of particles) {
      const angle = fieldAngle(particle.x, particle.y)
      const length = 8 + particle.depth * 18
      context.strokeStyle = particle.accent ? palette.accent : palette.accent3
      context.globalAlpha = (0.1 + intensity * 0.22) * (0.3 + particle.depth * 0.7)
      context.lineWidth = 0.5 + particle.depth * 1.2
      context.beginPath()
      context.moveTo(particle.x - Math.cos(angle) * length, particle.y - Math.sin(angle) * length)
      context.lineTo(particle.x, particle.y)
      context.stroke()
    }
    context.globalCompositeOperation = 'source-over'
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
      drawStatic()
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
        context.clearRect(0, 0, width, height)
        syncLoop()
      } else {
        cancelLoop()
        context.clearRect(0, 0, width, height)
      }
    },
    setColor(nextColor) {
      palette.accent3 = nextColor
      readPalette()
      if (active && (!motion || reducedMotion)) drawStatic()
    },
  }
}

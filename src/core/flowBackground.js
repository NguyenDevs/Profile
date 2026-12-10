export function createFlowBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'flow-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, ready: false }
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
    particle.trail = [particle.x, particle.y]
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
    if (pointer.ready && speed > 0.15) {
      const centerX = pointer.x
      const centerY = pointer.y
      const radius = 520
      const distance = Math.hypot(x - centerX, y - centerY)
      if (distance < radius) {
        const falloff = Math.pow(1 - distance / radius, 1.35)
        const influence = Math.min(1, falloff * Math.min(1, speed / 5) * 1.05)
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
    pointer.vx = pointer.vx * 0.78 + (pointer.x - pointer.px) * 0.22
    pointer.vy = pointer.vy * 0.78 + (pointer.y - pointer.py) * 0.22
    pointer.px = pointer.x
    pointer.py = pointer.y

    for (const particle of particles) {
      const angle = fieldAngle(particle.x, particle.y)
      particle.x += Math.cos(angle) * particle.speed * delta
      particle.y += Math.sin(angle) * particle.speed * delta
      particle.trail.push(particle.x, particle.y)
      const maxTrail = (8 + Math.round(particle.depth * 8)) * 2
      if (particle.trail.length > maxTrail) particle.trail.splice(0, particle.trail.length - maxTrail)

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
    context.clearRect(0, 0, width, height)
    context.globalCompositeOperation = 'lighter'
    context.lineCap = 'round'

    for (const particle of particles) {
      const trail = particle.trail
      const points = trail.length / 2
      if (points < 2) continue
      const speedFactor = 0.25 + particle.depth * 0.75
      const baseAlpha = (0.04 + intensity * 0.16) * speedFactor
      context.strokeStyle = particle.accent ? palette.accent : palette.accent3
      context.lineWidth = 0.5 + particle.depth * 1.2
      for (let index = 1; index < points; index += 1) {
        const progress = index / (points - 1)
        context.globalAlpha = baseAlpha * (0.08 + 0.92 * progress * progress)
        context.beginPath()
        context.moveTo(trail[(index - 1) * 2], trail[(index - 1) * 2 + 1])
        context.lineTo(trail[index * 2], trail[index * 2 + 1])
        context.stroke()
      }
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
    pointer.x = event.clientX
    pointer.y = event.clientY
    if (!pointer.ready) {
      pointer.px = pointer.x
      pointer.py = pointer.y
      pointer.ready = true
    }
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

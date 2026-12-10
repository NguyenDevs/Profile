export function createNetworkBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'network-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = 64
  glowCanvas.height = 64
  const glowContext = glowCanvas.getContext('2d')
  const pointer = { x: -9999, y: -9999 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const linkDistance = 150
  const pointerDistance = 180

  let active = false
  let motion = true
  let intensity = 0.6
  let color = '#c4b5fd'
  let accent = '#a78bfa'
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0
  let particles = []
  let pulses = []

  function readPalette() {
    const styles = getComputedStyle(document.documentElement)
    accent = styles.getPropertyValue('--accent').trim() || color
  }

  function buildGlow() {
    glowContext.clearRect(0, 0, 64, 64)
    const gradient = glowContext.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.35, color)
    gradient.addColorStop(1, 'transparent')
    glowContext.fillStyle = gradient
    glowContext.fillRect(0, 0, 64, 64)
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
    const count = Math.max(44, Math.min(140, Math.round((width * height) / 20000)))
    particles = Array.from({ length: count }, () => {
      const depth = 0.4 + Math.random() * 0.6
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45 * depth,
        vy: (Math.random() - 0.5) * 0.45 * depth,
        depth,
        size: 0.7 + depth * 1.6,
        phase: Math.random() * Math.PI * 2,
      }
    })
    pulses = []
  }

  function spawnPulse() {
    if (pulses.length > 9 || particles.length < 2) return
    const from = particles[Math.floor(Math.random() * particles.length)]
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const to = particles[Math.floor(Math.random() * particles.length)]
      const distance = Math.hypot(to.x - from.x, to.y - from.y)
      if (distance > 40 && distance < 160) {
        pulses.push({ from, to, progress: 0, speed: 0.012 + Math.random() * 0.02 })
        return
      }
    }
  }

  function step(delta) {
    for (const particle of particles) {
      particle.x += particle.vx * delta
      particle.y += particle.vy * delta
      if (particle.x < 0) {
        particle.x = 0
        particle.vx *= -1
      } else if (particle.x > width) {
        particle.x = width
        particle.vx *= -1
      }
      if (particle.y < 0) {
        particle.y = 0
        particle.vy *= -1
      } else if (particle.y > height) {
        particle.y = height
        particle.vy *= -1
      }
      const dx = particle.x - pointer.x
      const dy = particle.y - pointer.y
      const distance = Math.hypot(dx, dy)
      if (distance > 0.001 && distance < 130) {
        const force = ((130 - distance) / 130) * 0.55 * delta
        particle.x += (dx / distance) * force
        particle.y += (dy / distance) * force
      }
    }

    if (Math.random() < 0.03) spawnPulse()
    for (let index = pulses.length - 1; index >= 0; index -= 1) {
      pulses[index].progress += pulses[index].speed * delta
      if (pulses[index].progress >= 1) pulses.splice(index, 1)
    }
  }

  function drawLinks() {
    context.strokeStyle = color
    for (let i = 0; i < particles.length; i += 1) {
      const first = particles[i]
      for (let j = i + 1; j < particles.length; j += 1) {
        const second = particles[j]
        const distance = Math.hypot(first.x - second.x, first.y - second.y)
        if (distance < linkDistance) {
          context.globalAlpha = (1 - distance / linkDistance) * (0.04 + intensity * 0.16) * (0.5 + first.depth * 0.5)
          context.beginPath()
          context.moveTo(first.x, first.y)
          context.lineTo(second.x, second.y)
          context.stroke()
        }
      }
      const pointerDelta = Math.hypot(first.x - pointer.x, first.y - pointer.y)
      if (pointerDelta < pointerDistance) {
        context.globalAlpha = (1 - pointerDelta / pointerDistance) * (0.1 + intensity * 0.28)
        context.beginPath()
        context.moveTo(first.x, first.y)
        context.lineTo(pointer.x, pointer.y)
        context.stroke()
      }
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height)

    if (pointer.x > -1000) {
      const pointerGlow = 190
      context.globalAlpha = 0.05 + intensity * 0.08
      context.drawImage(glowCanvas, pointer.x - pointerGlow / 2, pointer.y - pointerGlow / 2, pointerGlow, pointerGlow)
    }

    drawLinks()

    context.strokeStyle = accent
    for (const pulse of pulses) {
      const position = pulse.progress
      const x = pulse.from.x + (pulse.to.x - pulse.from.x) * position
      const y = pulse.from.y + (pulse.to.y - pulse.from.y) * position
      const tailX = pulse.from.x + (pulse.to.x - pulse.from.x) * Math.max(0, position - 0.12)
      const tailY = pulse.from.y + (pulse.to.y - pulse.from.y) * Math.max(0, position - 0.12)
      context.globalAlpha = 0.5 * (1 - position) + 0.15
      context.lineWidth = 1.6
      context.beginPath()
      context.moveTo(tailX, tailY)
      context.lineTo(x, y)
      context.stroke()
      context.globalAlpha = 0.9 * (1 - position) + 0.1
      context.drawImage(glowCanvas, x - 11, y - 11, 22, 22)
    }
    context.lineWidth = 1

    for (const particle of particles) {
      const breath = 0.72 + 0.28 * Math.sin(elapsed * 1.4 + particle.phase)
      const glowSize = 14 + particle.depth * 20
      context.globalAlpha = Math.min(0.7, (0.1 + intensity * 0.26) * breath)
      context.drawImage(glowCanvas, particle.x - glowSize / 2, particle.y - glowSize / 2, glowSize, glowSize)
      context.globalAlpha = Math.min(0.95, 0.35 + intensity * 0.55)
      context.fillStyle = particle.depth > 0.75 ? accent : color
      context.beginPath()
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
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
    pointer.x = event.clientX
    pointer.y = event.clientY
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
      buildGlow()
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
      buildGlow()
      if (active && (!motion || reducedMotion)) draw()
    },
  }
}

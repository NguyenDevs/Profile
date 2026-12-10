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
  const redCanvas = document.createElement('canvas')
  redCanvas.width = 64
  redCanvas.height = 64
  const redContext = redCanvas.getContext('2d')
  const pointer = { x: -9999, y: -9999 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const linkDistance = 110
  const pointerDistance = 130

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
  const longLink = { a: null, b: null, progress: 0, flash: 0 }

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

  function buildRedGlow() {
    redContext.clearRect(0, 0, 64, 64)
    const gradient = redContext.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, '#ff4d6d')
    gradient.addColorStop(0.35, '#ff3355')
    gradient.addColorStop(1, 'transparent')
    redContext.fillStyle = gradient
    redContext.fillRect(0, 0, 64, 64)
  }

  function pickLongLink() {
    if (particles.length < 2) return
    let bestA = particles[0]
    let bestB = particles[1]
    let bestDistance = 0
    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const distance = Math.hypot(particles[i].x - particles[j].x, particles[i].y - particles[j].y)
        if (distance > bestDistance) {
          bestDistance = distance
          bestA = particles[i]
          bestB = particles[j]
        }
      }
    }
    longLink.a = bestA
    longLink.b = bestB
    longLink.progress = 0
    longLink.flash = 0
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
    pickLongLink()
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

    if (!longLink.a || !longLink.b) pickLongLink()
    if (longLink.a && longLink.b) {
      const distance = Math.hypot(longLink.a.x - longLink.b.x, longLink.a.y - longLink.b.y)
      if (distance < 200) pickLongLink()
      longLink.progress += delta * (0.003 + intensity * 0.002)
      if (longLink.progress >= 1) {
        longLink.progress = 0
        longLink.flash = 1
      }
      if (longLink.flash > 0) longLink.flash = Math.max(0, longLink.flash - delta * 0.018)
    }
  }

  function drawShortLinks() {
    context.strokeStyle = color
    for (let i = 0; i < particles.length; i += 1) {
      const first = particles[i]
      for (let j = i + 1; j < particles.length; j += 1) {
        const second = particles[j]
        const distance = Math.hypot(first.x - second.x, first.y - second.y)
        if (distance < linkDistance) {
          context.globalAlpha = (1 - distance / linkDistance) * (0.05 + intensity * 0.18) * (0.5 + first.depth * 0.5)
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

  function drawLongLink() {
    if (!longLink.a || !longLink.b) return
    const { a, b } = longLink
    context.strokeStyle = accent
    context.globalAlpha = 0.22 + intensity * 0.22
    context.lineWidth = 1.3
    context.beginPath()
    context.moveTo(a.x, a.y)
    context.lineTo(b.x, b.y)
    context.stroke()

    const progress = longLink.progress
    const headX = a.x + (b.x - a.x) * progress
    const headY = a.y + (b.y - a.y) * progress
    const tailT = Math.max(0, progress - 0.1)
    const tailX = a.x + (b.x - a.x) * tailT
    const tailY = a.y + (b.y - a.y) * tailT

    context.strokeStyle = color
    context.globalAlpha = 0.55 + intensity * 0.35
    context.lineWidth = 1.8
    context.beginPath()
    context.moveTo(tailX, tailY)
    context.lineTo(headX, headY)
    context.stroke()

    context.globalAlpha = 0.7 + intensity * 0.3
    context.drawImage(glowCanvas, headX - 16, headY - 16, 32, 32)
    context.globalAlpha = 0.9
    context.fillStyle = color
    context.beginPath()
    context.arc(headX, headY, 2, 0, Math.PI * 2)
    context.fill()
    context.lineWidth = 1
  }

  function drawNodes() {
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
  }

  function drawArrival() {
    if (!longLink.b || longLink.flash <= 0) return
    const life = longLink.flash
    const blink = Math.abs(Math.sin((1 - life) * Math.PI * 5))
    const size = 46 + (1 - life) * 90
    context.globalAlpha = blink * life * 0.95
    context.drawImage(redCanvas, longLink.b.x - size / 2, longLink.b.y - size / 2, size, size)
    context.globalAlpha = blink * life
    context.fillStyle = '#ff4d6d'
    context.beginPath()
    context.arc(longLink.b.x, longLink.b.y, 2.5 + (1 - life) * 2.5, 0, Math.PI * 2)
    context.fill()
  }

  function draw() {
    context.clearRect(0, 0, width, height)

    if (pointer.x > -1000) {
      const pointerGlow = 190
      context.globalAlpha = 0.05 + intensity * 0.08
      context.drawImage(glowCanvas, pointer.x - pointerGlow / 2, pointer.y - pointerGlow / 2, pointerGlow, pointerGlow)
    }

    drawShortLinks()
    drawLongLink()
    drawNodes()
    drawArrival()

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
      buildRedGlow()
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

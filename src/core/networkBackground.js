export function createNetworkBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'network-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const pointer = { x: -9999, y: -9999 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const linkDistance = 140
  const pointerDistance = 170

  let active = false
  let motion = true
  let intensity = 0.6
  let color = '#c4b5fd'
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let particles = []

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    const count = Math.max(36, Math.min(120, Math.round((width * height) / 24000)))
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
    }))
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
      if (distance > 0.001 && distance < 120) {
        const force = ((120 - distance) / 120) * 0.5 * delta
        particle.x += (dx / distance) * force
        particle.y += (dy / distance) * force
      }
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height)
    context.fillStyle = color
    context.strokeStyle = color

    for (const particle of particles) {
      context.globalAlpha = 0.25 + intensity * 0.55
      context.beginPath()
      context.arc(particle.x, particle.y, 1.5, 0, Math.PI * 2)
      context.fill()
    }

    for (let i = 0; i < particles.length; i += 1) {
      const first = particles[i]
      for (let j = i + 1; j < particles.length; j += 1) {
        const second = particles[j]
        const distance = Math.hypot(first.x - second.x, first.y - second.y)
        if (distance < linkDistance) {
          context.globalAlpha = (1 - distance / linkDistance) * (0.05 + intensity * 0.22)
          context.beginPath()
          context.moveTo(first.x, first.y)
          context.lineTo(second.x, second.y)
          context.stroke()
        }
      }
      const pointerDelta = Math.hypot(first.x - pointer.x, first.y - pointer.y)
      if (pointerDelta < pointerDistance) {
        context.globalAlpha = (1 - pointerDelta / pointerDistance) * (0.12 + intensity * 0.3)
        context.beginPath()
        context.moveTo(first.x, first.y)
        context.lineTo(pointer.x, pointer.y)
        context.stroke()
      }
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

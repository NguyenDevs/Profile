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
  const linkDistance = 140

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
  let nodes = []
  let farLink = null
  let idleTimer = 2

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
    const count = Math.max(50, Math.min(160, Math.round((width * height) / 12000)))
    nodes = Array.from({ length: count }, () => {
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
    farLink = null
    idleTimer = 1.6 + Math.random() * 1.8
  }

  function startFarLink() {
    if (nodes.length < 2) return
    let first = nodes[0]
    let second = nodes[1]
    let farthest = 0
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const distance = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y)
        if (distance > farthest) {
          farthest = distance
          first = nodes[i]
          second = nodes[j]
        }
      }
    }
    farLink = {
      a: first,
      b: second,
      packet: 0,
      speed: 480 + Math.random() * 220,
      state: 'travel',
      fade: 1,
      curve: (Math.random() < 0.5 ? 1 : -1) * (0.18 + Math.random() * 0.12),
    }
  }

  function step(delta) {
    for (const node of nodes) {
      node.x += node.vx * delta
      node.y += node.vy * delta
      if (node.x < 0) {
        node.x = 0
        node.vx *= -1
      } else if (node.x > width) {
        node.x = width
        node.vx *= -1
      }
      if (node.y < 0) {
        node.y = 0
        node.vy *= -1
      } else if (node.y > height) {
        node.y = height
        node.vy *= -1
      }
      const dx = node.x - pointer.x
      const dy = node.y - pointer.y
      const distance = Math.hypot(dx, dy)
      if (distance > 0.001 && distance < 130) {
        const force = ((130 - distance) / 130) * 0.5 * delta
        node.x += (dx / distance) * force
        node.y += (dy / distance) * force
      }
    }

    if (!farLink) {
      idleTimer -= delta * 0.016
      if (idleTimer <= 0) startFarLink()
      return
    }

    if (farLink.state === 'travel') {
      const distance = Math.hypot(farLink.a.x - farLink.b.x, farLink.a.y - farLink.b.y) || 1
      farLink.packet += ((farLink.speed / 60) / distance) * delta
      if (farLink.packet >= 1) {
        farLink.packet = 1
        farLink.state = 'fade'
      }
    } else {
      farLink.fade -= delta * 0.028
      if (farLink.fade <= 0) {
        farLink = null
        idleTimer = 1.8 + Math.random() * 3
      }
    }
  }

  function drawLocalLinks() {
    context.strokeStyle = accent
    context.lineWidth = 0.7
    for (let i = 0; i < nodes.length; i += 1) {
      const first = nodes[i]
      for (let j = i + 1; j < nodes.length; j += 1) {
        const second = nodes[j]
        const distance = Math.hypot(first.x - second.x, first.y - second.y)
        if (distance < linkDistance) {
          context.globalAlpha = (1 - distance / linkDistance) * (0.05 + intensity * 0.16) * (0.5 + first.depth * 0.5)
          context.beginPath()
          context.moveTo(first.x, first.y)
          context.lineTo(second.x, second.y)
          context.stroke()
        }
      }
    }
    context.lineWidth = 1
  }

  function farPoint(far, t) {
    const ax = far.a.x
    const ay = far.a.y
    const bx = far.b.x
    const by = far.b.y
    const dx = bx - ax
    const dy = by - ay
    const length = Math.hypot(dx, dy) || 1
    const offset = far.curve * length
    const cx = (ax + bx) / 2 + (-dy / length) * offset
    const cy = (ay + by) / 2 + (dx / length) * offset
    const inverse = 1 - t
    return {
      x: inverse * inverse * ax + 2 * inverse * t * cx + t * t * bx,
      y: inverse * inverse * ay + 2 * inverse * t * cy + t * t * by,
      cx,
      cy,
    }
  }

  function drawFarLink() {
    if (!farLink) return
    const alpha = farLink.state === 'fade' ? farLink.fade : 1
    const control = farPoint(farLink, 0.5)
    context.strokeStyle = color
    context.globalAlpha = (0.3 + intensity * 0.3) * alpha
    context.lineWidth = 0.9
    context.beginPath()
    context.moveTo(farLink.a.x, farLink.a.y)
    context.quadraticCurveTo(control.cx, control.cy, farLink.b.x, farLink.b.y)
    context.stroke()
    context.lineWidth = 1
  }

  function drawNodes() {
    for (const node of nodes) {
      const twinkle = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 1.6 + node.phase), 2)
      context.globalAlpha = (0.22 + intensity * 0.45) * twinkle
      context.fillStyle = node.depth > 0.75 ? accent : color
      context.beginPath()
      context.arc(node.x, node.y, node.size * (0.8 + twinkle * 0.4), 0, Math.PI * 2)
      context.fill()
    }
  }

  function drawPacket() {
    if (!farLink || farLink.state !== 'travel') return
    for (let trail = 2; trail >= 0; trail -= 1) {
      const t = Math.min(1, Math.max(0, farLink.packet - trail * 0.05))
      const position = farPoint(farLink, t)
      const size = trail === 0 ? 24 : 12
      context.globalAlpha = (trail === 0 ? 0.85 : 0.22) * (0.5 + intensity * 0.5)
      context.drawImage(glowCanvas, position.x - size / 2, position.y - size / 2, size, size)
      if (trail === 0) {
        context.globalAlpha = 0.95
        context.fillStyle = color
        context.beginPath()
        context.arc(position.x, position.y, 1.8, 0, Math.PI * 2)
        context.fill()
      }
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height)
    drawLocalLinks()
    drawFarLink()
    drawNodes()
    drawPacket()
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

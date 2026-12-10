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
  let route = null
  let trail = []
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
    route = null
    trail = []
    idleTimer = 1.6 + Math.random() * 1.8
  }

  function findRoute() {
    const count = nodes.length
    if (count < 3) return null
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const source = Math.floor(Math.random() * count)
      const distance = new Array(count).fill(Infinity)
      const previous = new Array(count).fill(-1)
      const hops = new Array(count).fill(0)
      const visited = new Array(count).fill(false)
      distance[source] = 0

      for (let step = 0; step < count; step += 1) {
        let current = -1
        let smallest = Infinity
        for (let i = 0; i < count; i += 1) {
          if (!visited[i] && distance[i] < smallest) {
            smallest = distance[i]
            current = i
          }
        }
        if (current < 0) break
        visited[current] = true
        const currentX = nodes[current].x
        const currentY = nodes[current].y

        for (let next = 0; next < count; next += 1) {
          if (visited[next] || next === current) continue
          const link = Math.hypot(currentX - nodes[next].x, currentY - nodes[next].y)
          if (link >= linkDistance) continue
          const candidate = distance[current] + link
          if (candidate < distance[next]) {
            distance[next] = candidate
            previous[next] = current
            hops[next] = hops[current] + 1
          }
        }
      }

      let target = -1
      let farthest = -1
      for (let i = 0; i < count; i += 1) {
        if (i === source || !Number.isFinite(distance[i]) || hops[i] < 2) continue
        const spread = Math.hypot(nodes[i].x - nodes[source].x, nodes[i].y - nodes[source].y)
        if (spread > farthest) {
          farthest = spread
          target = i
        }
      }
      if (target < 0) continue

      const path = [target]
      let current = target
      while (current !== source) {
        current = previous[current]
        if (current < 0) break
        path.push(current)
      }
      if (path[path.length - 1] !== source || path.length < 3) continue
      path.reverse()
      return path
    }
    return null
  }

  function startRoute() {
    const path = findRoute()
    if (!path) {
      idleTimer = 1.2
      return
    }
    route = {
      path,
      cursor: 0,
      progress: 0,
      speed: 320 + Math.random() * 200,
      state: 'travel',
      fade: 1,
    }
    trail = []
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

    if (!route) {
      idleTimer -= delta * 0.016
      if (idleTimer <= 0) startRoute()
      return
    }

    if (route.state === 'travel') {
      const from = nodes[route.path[route.cursor]]
      const to = nodes[route.path[route.cursor + 1]]
      if (!from || !to) {
        route.state = 'fade'
        return
      }
      const length = Math.hypot(from.x - to.x, from.y - to.y) || 1
      route.progress += ((route.speed / 60) / length) * delta
      if (route.progress >= 1) {
        route.cursor += 1
        route.progress = 0
        if (route.cursor >= route.path.length - 1) {
          route.cursor = route.path.length - 1
          route.progress = 1
          route.state = 'fade'
        }
      }
    } else {
      route.fade -= delta * 0.03
      if (route.fade <= 0) {
        route = null
        trail = []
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

  function packetPosition() {
    if (!route || route.state !== 'travel') return null
    const from = nodes[route.path[route.cursor]]
    const to = nodes[route.path[route.cursor + 1]]
    if (!from || !to) return null
    const t = route.progress
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
  }

  function drawTrail() {
    if (!route || trail.length < 2) return
    const alpha = route.state === 'fade' ? route.fade : 1
    context.strokeStyle = color
    context.lineCap = 'round'
    for (let index = 1; index < trail.length; index += 1) {
      const factor = index / (trail.length - 1)
      context.globalAlpha = (0.1 + intensity * 0.5) * Math.pow(factor, 1.5) * alpha
      context.lineWidth = 0.7 + factor * 0.9
      context.beginPath()
      context.moveTo(trail[index - 1].x, trail[index - 1].y)
      context.lineTo(trail[index].x, trail[index].y)
      context.stroke()
    }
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

  function drawPacket(position) {
    if (!position) return
    context.globalAlpha = 0.85 * (0.5 + intensity * 0.5)
    context.drawImage(glowCanvas, position.x - 12, position.y - 12, 24, 24)
    context.globalAlpha = 0.95
    context.fillStyle = color
    context.beginPath()
    context.arc(position.x, position.y, 1.8, 0, Math.PI * 2)
    context.fill()
  }

  function draw() {
    const position = packetPosition()
    if (position) {
      trail.push({ x: position.x, y: position.y })
      if (trail.length > 24) trail.shift()
    }
    context.clearRect(0, 0, width, height)
    drawLocalLinks()
    drawTrail()
    drawNodes()
    drawPacket(position)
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

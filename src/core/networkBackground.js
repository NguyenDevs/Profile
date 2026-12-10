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
  let edges = []
  let edgeOrder = []
  let spawnCursor = 0
  let adjacency = []
  let packets = []
  let flashes = []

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

  function addEdge(from, to, seen) {
    if (from === to) return
    const key = from < to ? `${from}-${to}` : `${to}-${from}`
    if (seen.has(key)) return
    seen.add(key)
    const curve = (((from * 31 + to * 17) % 2 === 0) ? 1 : -1) * (0.06 + ((from * 13 + to * 7) % 10) / 100)
    const edge = { a: from, b: to, curve }
    const index = edges.length
    edges.push(edge)
    adjacency[from].push({ to, edge: index })
    adjacency[to].push({ to: from, edge: index })
  }

  function buildGraph() {
    const count = nodes.length
    edges = []
    adjacency = Array.from({ length: count }, () => [])
    const seen = new Set()

    for (let i = 0; i < count; i += 1) {
      let bestA = -1
      let bestB = -1
      let distanceA = Infinity
      let distanceB = Infinity
      for (let j = 0; j < count; j += 1) {
        if (i === j) continue
        const distance = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y)
        if (distance < distanceA) {
          distanceB = distanceA
          bestB = bestA
          distanceA = distance
          bestA = j
        } else if (distance < distanceB) {
          distanceB = distance
          bestB = j
        }
      }
      if (bestA >= 0) addEdge(i, bestA, seen)
      if (bestB >= 0) addEdge(i, bestB, seen)
    }

    if (count > 1) {
      const inTree = new Array(count).fill(false)
      const best = new Array(count).fill(Infinity)
      const parent = new Array(count).fill(0)
      inTree[0] = true
      for (let j = 1; j < count; j += 1) {
        best[j] = Math.hypot(nodes[0].x - nodes[j].x, nodes[0].y - nodes[j].y)
        parent[j] = 0
      }
      for (let step = 1; step < count; step += 1) {
        let next = -1
        let smallest = Infinity
        for (let j = 0; j < count; j += 1) {
          if (!inTree[j] && best[j] < smallest) {
            smallest = best[j]
            next = j
          }
        }
        if (next < 0) break
        inTree[next] = true
        addEdge(parent[next], next, seen)
        for (let j = 0; j < count; j += 1) {
          if (inTree[j]) continue
          const distance = Math.hypot(nodes[next].x - nodes[j].x, nodes[next].y - nodes[j].y)
          if (distance < best[j]) {
            best[j] = distance
            parent[j] = next
          }
        }
      }
    }

    edgeOrder = edges.map((_, index) => index)
    for (let i = edgeOrder.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[edgeOrder[i], edgeOrder[j]] = [edgeOrder[j], edgeOrder[i]]
    }
    spawnCursor = 0
    packets = []
    flashes = []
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
    const count = Math.max(40, Math.min(120, Math.round((width * height) / 24000)))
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
    buildGraph()
  }

  function controlPoint(edge) {
    const ax = nodes[edge.a].x
    const ay = nodes[edge.a].y
    const bx = nodes[edge.b].x
    const by = nodes[edge.b].y
    const dx = bx - ax
    const dy = by - ay
    const length = Math.hypot(dx, dy) || 1
    const offset = edge.curve * length
    return {
      ax,
      ay,
      bx,
      by,
      cx: (ax + bx) / 2 + (-dy / length) * offset,
      cy: (ay + by) / 2 + (dx / length) * offset,
      length,
    }
  }

  function pointAt(curve, t) {
    const inverse = 1 - t
    return {
      x: inverse * inverse * curve.ax + 2 * inverse * t * curve.cx + t * t * curve.bx,
      y: inverse * inverse * curve.ay + 2 * inverse * t * curve.cy + t * t * curve.by,
    }
  }

  function spawnPacket() {
    if (!edgeOrder.length || packets.length >= 8) return
    const edgeIndex = edgeOrder[spawnCursor % edgeOrder.length]
    spawnCursor += 1
    const edge = edges[edgeIndex]
    if (!edge) return
    const reverse = Math.random() < 0.5
    const from = reverse ? edge.b : edge.a
    const to = reverse ? edge.a : edge.b
    const length = Math.hypot(nodes[edge.a].x - nodes[edge.b].x, nodes[edge.a].y - nodes[edge.b].y) || 1
    packets.push({ edge, reverse, from, to, progress: 0, speed: 220 + Math.random() * 200 })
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
        const force = ((130 - distance) / 130) * 0.55 * delta
        node.x += (dx / distance) * force
        node.y += (dy / distance) * force
      }
    }

    if (Math.random() < 0.08) spawnPacket()
    for (let index = packets.length - 1; index >= 0; index -= 1) {
      const packet = packets[index]
      const length = Math.hypot(nodes[packet.edge.a].x - nodes[packet.edge.b].x, nodes[packet.edge.a].y - nodes[packet.edge.b].y) || 1
      packet.progress += ((packet.speed / 60) / length) * delta
      if (packet.progress >= 1) {
        flashes.push({ node: packet.to, life: 1 })
        packets.splice(index, 1)
      }
    }
    for (let index = flashes.length - 1; index >= 0; index -= 1) {
      flashes[index].life -= delta * 0.02
      if (flashes[index].life <= 0) flashes.splice(index, 1)
    }
  }

  function drawEdges() {
    context.strokeStyle = color
    context.globalAlpha = 0.05 + intensity * 0.14
    context.lineWidth = 0.7
    context.beginPath()
    for (const edge of edges) {
      const curve = controlPoint(edge)
      context.moveTo(curve.ax, curve.ay)
      context.quadraticCurveTo(curve.cx, curve.cy, curve.bx, curve.by)
    }
    context.stroke()
    context.lineWidth = 1
  }

  function drawPackets() {
    for (const packet of packets) {
      const curve = controlPoint(packet.edge)
      const direction = packet.reverse ? -1 : 1
      const base = packet.reverse ? 1 - packet.progress : packet.progress
      for (let trail = 2; trail >= 0; trail -= 1) {
        const t = Math.min(1, Math.max(0, base - direction * trail * 0.045))
        const position = pointAt(curve, t)
        const size = trail === 0 ? 26 : 14
        context.globalAlpha = (trail === 0 ? 0.85 : 0.22) * (0.5 + intensity * 0.5)
        context.drawImage(glowCanvas, position.x - size / 2, position.y - size / 2, size, size)
        if (trail === 0) {
          context.globalAlpha = 0.95
          context.fillStyle = color
          context.beginPath()
          context.arc(position.x, position.y, 1.9, 0, Math.PI * 2)
          context.fill()
        }
      }
    }
  }

  function drawNodes() {
    for (const node of nodes) {
      const breath = 0.72 + 0.28 * Math.sin(elapsed * 1.4 + node.phase)
      const glowSize = 14 + node.depth * 20
      context.globalAlpha = Math.min(0.7, (0.1 + intensity * 0.26) * breath)
      context.drawImage(glowCanvas, node.x - glowSize / 2, node.y - glowSize / 2, glowSize, glowSize)
      context.globalAlpha = Math.min(0.95, 0.35 + intensity * 0.55)
      context.fillStyle = node.depth > 0.75 ? accent : color
      context.beginPath()
      context.arc(node.x, node.y, node.size, 0, Math.PI * 2)
      context.fill()
    }
  }

  function drawFlashes() {
    for (const flash of flashes) {
      const node = nodes[flash.node]
      if (!node) continue
      const blink = Math.abs(Math.sin((1 - flash.life) * Math.PI * 3))
      const size = 42 + (1 - flash.life) * 54
      context.globalAlpha = blink * flash.life * 0.95
      context.drawImage(redCanvas, node.x - size / 2, node.y - size / 2, size, size)
      context.globalAlpha = blink * flash.life
      context.fillStyle = '#ff4d6d'
      context.beginPath()
      context.arc(node.x, node.y, 2.4 + (1 - flash.life) * 2.2, 0, Math.PI * 2)
      context.fill()
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height)

    if (pointer.x > -1000) {
      const pointerGlow = 190
      context.globalAlpha = 0.05 + intensity * 0.08
      context.drawImage(glowCanvas, pointer.x - pointerGlow / 2, pointer.y - pointerGlow / 2, pointerGlow, pointerGlow)
    }

    drawEdges()
    drawNodes()
    drawPackets()
    drawFlashes()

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

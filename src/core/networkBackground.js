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
  let adjacency = []
  let route = null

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
    const count = Math.max(40, Math.min(110, Math.round((width * height) / 26000)))
    nodes = Array.from({ length: count }, () => {
      const depth = 0.4 + Math.random() * 0.6
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4 * depth,
        vy: (Math.random() - 0.5) * 0.4 * depth,
        depth,
        size: 0.7 + depth * 1.5,
        phase: Math.random() * Math.PI * 2,
      }
    })
    buildGraph()
    pickRoute()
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

  function pickRoute() {
    if (nodes.length < 2) {
      route = null
      return
    }
    const count = nodes.length
    const source = Math.floor(Math.random() * count)
    const distance = new Array(count).fill(-1)
    const parentNode = new Array(count).fill(-1)
    const parentEdge = new Array(count).fill(-1)
    const queue = [source]
    distance[source] = 0
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head]
      for (const link of adjacency[current]) {
        if (distance[link.to] === -1) {
          distance[link.to] = distance[current] + 1
          parentNode[link.to] = current
          parentEdge[link.to] = link.edge
          queue.push(link.to)
        }
      }
    }

    let target = -1
    let farthest = -1
    for (let i = 0; i < count; i += 1) {
      if (i === source || distance[i] < 2) continue
      const spread = Math.hypot(nodes[i].x - nodes[source].x, nodes[i].y - nodes[source].y)
      if (spread > farthest) {
        farthest = spread
        target = i
      }
    }
    if (target < 0) {
      let hops = -1
      for (let i = 0; i < count; i += 1) {
        if (i !== source && distance[i] > hops) {
          hops = distance[i]
          target = i
        }
      }
    }
    if (target < 0) {
      route = null
      return
    }

    const edgeSeq = []
    const nodeSeq = [target]
    let current = target
    while (current !== source) {
      const edgeIndex = parentEdge[current]
      if (edgeIndex < 0) break
      edgeSeq.push(edgeIndex)
      current = parentNode[current]
      nodeSeq.push(current)
    }
    if (!edgeSeq.length) {
      route = null
      return
    }
    edgeSeq.reverse()
    nodeSeq.reverse()
    route = {
      edges: edgeSeq,
      nodes: nodeSeq,
      cursor: 0,
      progress: 0,
      state: 'travel',
      disconnectIndex: 0,
      timer: 0,
      cooldown: 0,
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

    if (!route) {
      pickRoute()
      return
    }

    if (route.state === 'travel') {
      const edge = edges[route.edges[route.cursor]]
      if (!edge) {
        route.state = 'disconnect'
        return
      }
      const chord = Math.hypot(nodes[edge.a].x - nodes[edge.b].x, nodes[edge.a].y - nodes[edge.b].y) || 1
      const speed = 300 + intensity * 200
      route.progress += ((speed / 60) / chord) * delta
      if (route.progress >= 1) {
        route.cursor += 1
        route.progress = 0
        if (route.cursor >= route.edges.length) {
          route.cursor = route.edges.length - 1
          route.progress = 1
          route.state = 'disconnect'
          route.disconnectIndex = 0
          route.timer = 0
        }
      }
    } else if (route.state === 'disconnect') {
      route.timer += delta * 0.016
      const interval = 0.16
      while (route.timer >= interval && route.state === 'disconnect') {
        route.timer -= interval
        route.disconnectIndex += 1
        if (route.disconnectIndex >= route.edges.length) {
          route.state = 'cooldown'
          route.cooldown = 0.9
          break
        }
      }
    } else if (route.state === 'cooldown') {
      route.cooldown -= delta * 0.016
      if (route.cooldown <= 0) pickRoute()
    }
  }

  function drawBaseEdges() {
    context.strokeStyle = accent
    context.globalAlpha = 0.08 + intensity * 0.14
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

  function drawRoute() {
    if (!route || route.state === 'cooldown') return
    const start = route.state === 'disconnect' ? route.disconnectIndex : 0
    if (start >= route.edges.length) return
    context.beginPath()
    for (let index = start; index < route.edges.length; index += 1) {
      const edge = edges[route.edges[index]]
      if (!edge) continue
      const curve = controlPoint(edge)
      context.moveTo(curve.ax, curve.ay)
      context.quadraticCurveTo(curve.cx, curve.cy, curve.bx, curve.by)
    }
    context.strokeStyle = color
    context.globalAlpha = 0.1 + intensity * 0.12
    context.lineWidth = 5
    context.stroke()
    context.globalAlpha = 0.45 + intensity * 0.35
    context.lineWidth = 1.4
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
    if (!route || route.state !== 'travel') return
    const edge = edges[route.edges[route.cursor]]
    if (!edge) return
    const fromNode = route.nodes[route.cursor]
    const reverse = edge.a !== fromNode
    const curve = controlPoint(edge)
    const base = reverse ? 1 - route.progress : route.progress
    const direction = reverse ? -1 : 1
    for (let trail = 2; trail >= 0; trail -= 1) {
      const t = Math.min(1, Math.max(0, base - direction * trail * 0.05))
      const position = pointAt(curve, t)
      const size = trail === 0 ? 26 : 13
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

  function draw() {
    context.clearRect(0, 0, width, height)
    drawBaseEdges()
    drawRoute()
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

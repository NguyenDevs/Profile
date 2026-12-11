import { createBackgroundScene } from './backgroundRuntime.js'
import { createSparkleSet } from './sparkle.js'
import { pointer, pointerRepel } from './pointer.js'

const LINK_DISTANCE = 140
const LINK_SQUARE = LINK_DISTANCE * LINK_DISTANCE
const TRAIL_LENGTH = 24
const MAX_ROUTES = 4

function flareEnvelope(progress) {
  if (progress < 0.16) return progress / 0.16
  return Math.pow(1 - (progress - 0.16) / 0.84, 1.5)
}

function createRoute() {
  return {
    active: false,
    path: null,
    cursor: 0,
    progress: 0,
    speed: 0,
    state: 'idle',
    fade: 1,
    trailX: new Float32Array(TRAIL_LENGTH),
    trailY: new Float32Array(TRAIL_LENGTH),
    trailHead: 0,
    trailCount: 0,
    packet: { x: 0, y: 0, valid: false },
  }
}

function resetRoute(route) {
  route.active = false
  route.path = null
  route.cursor = 0
  route.progress = 0
  route.state = 'idle'
  route.fade = 1
  route.trailHead = 0
  route.trailCount = 0
  route.packet.valid = false
}

export function createNetworkBackground() {
  return createBackgroundScene({
    className: 'network-bg',

    create() {
      return {
        sparkles: createSparkleSet(),
        nodes: [],
        routes: Array.from({ length: MAX_ROUTES }, createRoute),
        idleTimer: 2,
        scratch: { x: 0, y: 0 },
      }
    },

    onColor(state, frame) {
      state.sparkles.build(frame.palette)
    },

    resize(state, frame, info) {
      if (!info.first && !info.widthChanged) return
      seedNodes(state, frame)
      for (const route of state.routes) resetRoute(route)
      state.idleTimer = 1.4 + Math.random() * 1.8
    },

    update(state, frame) {
      const dt = frame.dt
      const time = frame.time
      const scratch = state.scratch

      for (const node of state.nodes) {
        node.x += node.vx * dt
        node.y += node.vy * dt
        if (node.x < 0) {
          node.x = 0
          node.vx = Math.abs(node.vx)
        } else if (node.x > frame.width) {
          node.x = frame.width
          node.vx = -Math.abs(node.vx)
        }
        if (node.y < 0) {
          node.y = 0
          node.vy = Math.abs(node.vy)
        } else if (node.y > frame.height) {
          node.y = frame.height
          node.vy = -Math.abs(node.vy)
        }

        pointerRepel(node.x, node.y, LINK_DISTANCE, 26, scratch)
        node.ox = scratch.x
        node.oy = scratch.y

        if (time >= node.nextGlow) {
          node.target = 0.22 + Math.random() * 0.78
          node.nextGlow = time + 0.4 + Math.random() * 3.4
        }
        const ease = 1 - Math.exp(-dt * (1.3 + node.rate))
        node.glow += (node.target - node.glow) * ease

        if (!node.canFlare) continue
        if (!node.flaring && time >= node.flareAt) {
          node.flaring = true
          node.flareStart = time
          node.flareDur = 0.4 + Math.random() * 0.6
        }
        if (!node.flaring) {
          node.flare = 0
          continue
        }
        const progress = (time - node.flareStart) / node.flareDur
        if (progress >= 1) {
          node.flaring = false
          node.flare = 0
          node.flareAt = time + 3.5 + Math.random() * 8
        } else {
          node.flare = flareEnvelope(progress)
        }
      }

      for (const route of state.routes) {
        if (!route.active) continue
        if (route.state === 'travel') {
          advanceRoute(state, route, dt)
        } else {
          route.fade -= dt * 1.8
          if (route.fade <= 0) resetRoute(route)
        }
        updatePacket(state, route)
      }

      const hasActive = state.routes.some((route) => route.active)
      if (!hasActive) {
        state.idleTimer -= dt
        if (state.idleTimer <= 0) spawnBatch(state, frame)
      }
    },

    render(state, frame) {
      const { ctx, width, height } = frame
      ctx.clearRect(0, 0, width, height)
      drawLinks(state, frame)
      drawTrails(state, frame)
      drawNodes(state, frame)
      drawPackets(state, frame)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    },
  })
}

function seedNodes(state, frame) {
  const { width, height } = frame
  const count = Math.round(Math.max(36, Math.min(130, width / 14)))
  state.nodes = Array.from({ length: count }, () => {
    const depth = 0.35 + Math.random() * 0.65
    const large = Math.random() < 0.08
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 40 * depth,
      vy: (Math.random() - 0.5) * 40 * depth,
      depth,
      size: large ? 1.3 + Math.random() * 0.9 : 0.45 + Math.pow(Math.random(), 1.6) * 0.9,
      warm: Math.random() < 0.45,
      ox: 0,
      oy: 0,
      glow: Math.random(),
      target: Math.random(),
      nextGlow: Math.random() * 3,
      rate: 0.6 + Math.random() * 1.9,
      canFlare: large || Math.random() < 0.2,
      flaring: false,
      flare: 0,
      flareAt: 0.8 + Math.random() * 8,
      flareStart: 0,
      flareDur: 0.5,
    }
  })
}

function rollPacketCount() {
  const roll = Math.random()
  if (roll < 0.5) return 1
  if (roll < 0.75) return 2
  if (roll < 0.9) return 3
  return 4
}

function pickSources(count, total) {
  const allowShared = Math.random() < 0.05
  const sources = []
  for (let index = 0; index < count; index += 1) {
    let source = Math.floor(Math.random() * total)
    let attempts = 0
    while (!allowShared && sources.includes(source) && attempts < 12) {
      source = Math.floor(Math.random() * total)
      attempts += 1
    }
    sources.push(source)
  }
  return sources
}

function findRoute(state, source) {
  const nodes = state.nodes
  const count = nodes.length
  if (count < 3) return null

  const path = [source]
  let current = source
  let previous = -1
  for (let hop = 0; hop < 8; hop += 1) {
    let best = -1
    let bestScore = -Infinity
    for (let next = 0; next < count; next += 1) {
      if (next === current || next === previous || path.includes(next)) continue
      const dx = nodes[next].x - nodes[current].x
      const dy = nodes[next].y - nodes[current].y
      const square = dx * dx + dy * dy
      if (square > LINK_SQUARE) continue
      const spreadX = nodes[next].x - nodes[source].x
      const spreadY = nodes[next].y - nodes[source].y
      const score = (spreadX * spreadX + spreadY * spreadY + square * 0.2) * (0.85 + Math.random() * 0.3)
      if (score > bestScore) {
        bestScore = score
        best = next
      }
    }
    if (best < 0) break
    previous = current
    current = best
    path.push(current)
  }

  return path.length >= 3 ? path : null
}

function spawnBatch(state, frame) {
  const count = rollPacketCount()
  const sources = pickSources(count, state.nodes.length)
  for (const source of sources) {
    const route = state.routes.find((candidate) => !candidate.active)
    if (!route) break
    const path = findRoute(state, source)
    if (!path) continue
    route.active = true
    route.path = path
    route.cursor = 0
    route.progress = 0
    route.speed = 300 + Math.random() * 220
    route.state = 'travel'
    route.fade = 1
    route.trailHead = 0
    route.trailCount = 0
    route.packet.valid = false
  }
  state.idleTimer = 1.8 + Math.random() * 3
}

function advanceRoute(state, route, dt) {
  const from = state.nodes[route.path[route.cursor]]
  const to = state.nodes[route.path[route.cursor + 1]]
  if (!from || !to) {
    route.state = 'fade'
    return
  }
  const lengthX = to.x + to.ox - (from.x + from.ox)
  const lengthY = to.y + to.oy - (from.y + from.oy)
  const length = Math.hypot(lengthX, lengthY) || 1
  route.progress += (route.speed * dt) / length
  if (route.progress >= 1) {
    route.cursor += 1
    route.progress = 0
    if (route.cursor >= route.path.length - 1) {
      route.cursor = route.path.length - 1
      route.progress = 1
      route.state = 'fade'
    }
  }
}

function updatePacket(state, route) {
  const packet = route.packet
  packet.valid = false
  if (route.state !== 'travel' || !route.path) return
  const from = state.nodes[route.path[route.cursor]]
  const to = state.nodes[route.path[route.cursor + 1]]
  if (!from || !to) return
  const t = route.progress
  packet.x = from.x + from.ox + (to.x + to.ox - (from.x + from.ox)) * t
  packet.y = from.y + from.oy + (to.y + to.oy - (from.y + from.oy)) * t
  packet.valid = true
}

function pushTrail(route, x, y) {
  route.trailX[route.trailHead] = x
  route.trailY[route.trailHead] = y
  route.trailHead = (route.trailHead + 1) % TRAIL_LENGTH
  if (route.trailCount < TRAIL_LENGTH) route.trailCount += 1
}

function drawLinks(state, frame) {
  const { ctx, intensity } = frame
  const nodes = state.nodes
  const near = new Path2D()
  const mid = new Path2D()
  const far = new Path2D()

  for (let i = 0; i < nodes.length; i += 1) {
    const first = nodes[i]
    const firstX = first.x + first.ox
    const firstY = first.y + first.oy
    for (let j = i + 1; j < nodes.length; j += 1) {
      const second = nodes[j]
      const dx = firstX - (second.x + second.ox)
      const dy = firstY - (second.y + second.oy)
      const square = dx * dx + dy * dy
      if (square >= LINK_SQUARE) continue
      const strength = 1 - Math.sqrt(square) / LINK_DISTANCE
      const path = strength > 0.66 ? near : strength > 0.33 ? mid : far
      path.moveTo(firstX, firstY)
      path.lineTo(second.x + second.ox, second.y + second.oy)
    }
  }

  const base = 0.03 + intensity * 0.14
  ctx.strokeStyle = frame.palette.accent
  ctx.lineWidth = 0.7
  ctx.globalAlpha = base * 0.55
  ctx.stroke(far)
  ctx.globalAlpha = base
  ctx.stroke(mid)
  ctx.globalAlpha = Math.min(0.5, base * 1.6)
  ctx.stroke(near)
  ctx.globalAlpha = 1
}

function drawTrails(state, frame) {
  const { ctx, intensity } = frame
  ctx.strokeStyle = frame.palette.accent3
  ctx.lineCap = 'round'

  for (const route of state.routes) {
    if (!route.active || route.trailCount < 2) continue
    const alpha = route.state === 'fade' ? Math.max(0, route.fade) : 1
    const start = route.trailCount < TRAIL_LENGTH ? 0 : route.trailHead
    for (let index = 1; index < route.trailCount; index += 1) {
      const previous = (start + index - 1) % TRAIL_LENGTH
      const current = (start + index) % TRAIL_LENGTH
      const factor = index / (route.trailCount - 1)
      ctx.globalAlpha = (0.06 + intensity * 0.34) * Math.pow(factor, 1.5) * alpha
      ctx.lineWidth = 0.6 + factor * 0.9
      ctx.beginPath()
      ctx.moveTo(route.trailX[previous], route.trailY[previous])
      ctx.lineTo(route.trailX[current], route.trailY[current])
      ctx.stroke()
    }
  }

  ctx.lineWidth = 1
  ctx.globalAlpha = 1
}

function drawNodes(state, frame) {
  const { ctx, intensity } = frame
  ctx.globalCompositeOperation = 'lighter'
  for (const node of state.nodes) {
    const x = node.x + node.ox
    const y = node.y + node.oy
    const alpha = (0.12 + node.glow * (0.4 + intensity * 0.55)) * (0.55 + node.depth * 0.45)
    state.sparkles.drawBody(ctx, x, y, node.size * (0.8 + node.glow * 0.3), alpha, node.warm)
    if (node.flare > 0) {
      state.sparkles.drawFlare(ctx, x, y, node.size * (1.3 + node.flare * 1.8), node.flare * (0.55 + intensity * 0.55))
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

function drawPackets(state, frame) {
  const { ctx, intensity } = frame
  ctx.globalCompositeOperation = 'lighter'
  for (const route of state.routes) {
    if (!route.active || !route.packet.valid) continue
    const packet = route.packet
    pushTrail(route, packet.x, packet.y)
    state.sparkles.drawBody(ctx, packet.x, packet.y, 1.4, 0.55 + intensity * 0.4, true)
    state.sparkles.drawFlare(ctx, packet.x, packet.y, 1.6, 0.35 + intensity * 0.4)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

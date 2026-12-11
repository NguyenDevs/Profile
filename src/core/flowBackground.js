import { createBackgroundScene } from './backgroundRuntime.js'
import { pointer } from './pointer.js'

const MAX_TRAIL = 22

function spawn(particle, frame) {
  const depth = 0.3 + Math.random() * 0.7
  particle.depth = depth
  particle.speed = (0.9 + depth * 2.6) * 60
  particle.x = Math.random() * frame.width
  particle.y = Math.random() * frame.height
  particle.life = 3 + Math.random() * 6
  particle.accent = Math.random() < 0.35
  particle.trailLength = 8 + Math.round(depth * 8)
  particle.trailCount = 0
  particle.trailHead = 0
}

function pushTrail(particle, x, y) {
  const capacity = particle.trailLength
  particle.trailX[particle.trailHead] = x
  particle.trailY[particle.trailHead] = y
  particle.trailHead = (particle.trailHead + 1) % capacity
  if (particle.trailCount < capacity) particle.trailCount += 1
}

function fieldAngle(particle, frame) {
  const time = frame.time
  let angle =
    Math.sin(particle.x * 0.0021 + time * 0.6) * 1.5 +
    Math.cos(particle.y * 0.0026 - time * 0.45) * 1.5 +
    Math.sin((particle.x + particle.y) * 0.0012 + time * 0.3)

  if (pointer.enabled) {
    const dx = particle.x - pointer.x
    const dy = particle.y - pointer.y
    const square = dx * dx + dy * dy
    const radius = 240
    if (square < radius * radius && square > 1) {
      const distance = Math.sqrt(square)
      const influence = (1 - distance / radius) * pointer.presence * 1.15
      const fieldX = Math.cos(angle)
      const fieldY = Math.sin(angle)
      angle = Math.atan2(fieldY + (dy / distance) * influence, fieldX + (dx / distance) * influence)
    }
  }

  return angle
}

export function createFlowBackground() {
  return createBackgroundScene({
    className: 'flow-bg',

    create() {
      return { particles: [] }
    },

    resize(state, frame, info) {
      if (!info.first && !info.widthChanged) return
      const count = Math.round(Math.max(90, Math.min(280, frame.width / 6)))
      state.particles = Array.from({ length: count }, () => {
        const particle = {
          trailX: new Float32Array(MAX_TRAIL),
          trailY: new Float32Array(MAX_TRAIL),
        }
        spawn(particle, frame)
        return particle
      })
    },

    update(state, frame) {
      const dt = frame.dt
      for (const particle of state.particles) {
        const angle = fieldAngle(particle, frame)
        particle.x += Math.cos(angle) * particle.speed * dt
        particle.y += Math.sin(angle) * particle.speed * dt
        particle.life -= dt
        if (
          particle.life <= 0 ||
          particle.x < -40 ||
          particle.x > frame.width + 40 ||
          particle.y < -40 ||
          particle.y > frame.height + 40
        ) {
          spawn(particle, frame)
          continue
        }
        pushTrail(particle, particle.x, particle.y)
      }
    },

    render(state, frame) {
      const { ctx, width, height, palette, intensity } = frame
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'

      for (const particle of state.particles) {
        const color = particle.accent ? palette.accent : palette.accent3
        ctx.strokeStyle = color

        if (particle.trailCount < 2) {
          const angle = fieldAngle(particle, frame)
          const length = 8 + particle.depth * 18
          ctx.globalAlpha = (0.1 + intensity * 0.22) * (0.3 + particle.depth * 0.7)
          ctx.lineWidth = 0.5 + particle.depth * 1.2
          ctx.beginPath()
          ctx.moveTo(particle.x - Math.cos(angle) * length, particle.y - Math.sin(angle) * length)
          ctx.lineTo(particle.x, particle.y)
          ctx.stroke()
          continue
        }

        const baseAlpha = (0.04 + intensity * 0.16) * (0.25 + particle.depth * 0.75)
        ctx.lineWidth = 0.5 + particle.depth * 1.2
        const start = particle.trailCount < particle.trailLength ? 0 : particle.trailHead
        for (let index = 1; index < particle.trailCount; index += 1) {
          const previous = (start + index - 1) % particle.trailLength
          const current = (start + index) % particle.trailLength
          const progress = index / (particle.trailCount - 1)
          ctx.globalAlpha = baseAlpha * (0.08 + 0.92 * progress * progress)
          ctx.beginPath()
          ctx.moveTo(particle.trailX[previous], particle.trailY[previous])
          ctx.lineTo(particle.trailX[current], particle.trailY[current])
          ctx.stroke()
        }
      }

      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
    },
  })
}

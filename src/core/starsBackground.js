import { createBackgroundScene } from './backgroundRuntime.js'
import { createSparkleSet } from './sparkle.js'
import { pointer } from './pointer.js'

function flareEnvelope(progress) {
  if (progress < 0.16) return progress / 0.16
  return Math.pow(1 - (progress - 0.16) / 0.84, 1.5)
}

export function createStarsBackground() {
  return createBackgroundScene({
    className: 'stars-bg',

    create() {
      return {
        sparkles: createSparkleSet(),
        stars: [],
        shooting: [],
        shootingClock: 0,
        nextShooting: 5,
      }
    },

    onColor(state, frame) {
      state.sparkles.build(frame.palette)
    },

    resize(state, frame, info) {
      if (!info.first && !info.widthChanged) return
      seedStars(state, frame)
      state.shooting = []
      state.shootingClock = 0
      state.nextShooting = 4 + Math.random() * 6
    },

    update(state, frame) {
      const time = frame.time
      for (const star of state.stars) {
        if (time >= star.nextGlow) {
          star.target = 0.45 + Math.random() * 0.55
          star.nextGlow = time + 0.8 + Math.random() * 4.5
        }
        const ease = 1 - Math.exp(-frame.dt * (0.7 + star.rate * 0.7))
        star.glow += (star.target - star.glow) * ease

        if (!star.canFlare) continue
        if (!star.flaring && time >= star.flareAt) {
          star.flaring = true
          star.flareStart = time
          star.flareDur = 0.4 + Math.random() * 0.55
        }
        if (!star.flaring) {
          star.flare = 0
          continue
        }
        const progress = (time - star.flareStart) / star.flareDur
        if (progress >= 1) {
          star.flaring = false
          star.flare = 0
          star.flareAt = time + 5 + Math.random() * 12
        } else {
          star.flare = flareEnvelope(progress)
        }
      }

      state.shootingClock += frame.dt
      if (state.shootingClock >= state.nextShooting) {
        spawnShooting(state, frame)
        state.nextShooting = state.shootingClock + 6 + Math.random() * 9
      }
      for (let index = state.shooting.length - 1; index >= 0; index -= 1) {
        const meteor = state.shooting[index]
        meteor.x += meteor.vx * frame.dt
        meteor.y += meteor.vy * frame.dt
        meteor.life -= frame.dt * 0.32
        if (meteor.life <= 0 || meteor.x > frame.width + 120 || meteor.y > frame.height + 120) {
          state.shooting.splice(index, 1)
        }
      }
    },

    render(state, frame) {
      const { ctx, width, height, palette, intensity } = frame
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'

      const parallaxX = pointer.enabled ? -pointer.nx * 16 : 0
      const parallaxY = pointer.enabled ? -pointer.ny * 11 : 0

      for (const star of state.stars) {
        const x = star.x + parallaxX * star.depth
        const y = star.y + parallaxY * star.depth
        const alpha = (0.16 + star.glow * (0.28 + intensity * 0.55)) * star.bright
        state.sparkles.drawBody(ctx, x, y, star.size, alpha, star.warm)
        if (star.flare > 0) {
          const size = star.size * (1.2 + star.flare * 1.5)
          state.sparkles.drawFlare(ctx, x, y, size, star.flare * (0.4 + intensity * 0.45))
        }
      }

      for (const meteor of state.shooting) {
        const speed = Math.hypot(meteor.vx, meteor.vy) || 1
        const tailX = meteor.x - (meteor.vx / speed) * meteor.length
        const tailY = meteor.y - (meteor.vy / speed) * meteor.length
        ctx.strokeStyle = palette.accent3
        ctx.lineCap = 'round'
        ctx.lineWidth = 1.4
        for (let segment = 0; segment < 3; segment += 1) {
          const start = segment / 3
          const end = (segment + 1) / 3
          ctx.globalAlpha = Math.min(1, meteor.life) * (0.08 + segment * 0.16) * (0.5 + intensity * 0.5)
          ctx.beginPath()
          ctx.moveTo(tailX + (meteor.x - tailX) * start, tailY + (meteor.y - tailY) * start)
          ctx.lineTo(tailX + (meteor.x - tailX) * end, tailY + (meteor.y - tailY) * end)
          ctx.stroke()
        }
        state.sparkles.drawFlare(ctx, meteor.x, meteor.y, 1.6, Math.min(1, meteor.life) * (0.45 + intensity * 0.4))
      }

      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
    },
  })
}

function seedStars(state, frame) {
  const { width, height } = frame
  const count = Math.round(Math.max(120, Math.min(560, width * 0.32)))
  state.stars = Array.from({ length: count }, () => {
    const large = Math.random() < 0.06
    const depth = Math.random()
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      size: large ? 1.5 + Math.random() * 1.1 : 0.35 + Math.pow(Math.random(), 1.8) * 1.15,
      depth,
      bright: 0.5 + Math.random() * 0.5,
      warm: Math.random() < 0.42,
      glow: Math.random(),
      target: Math.random(),
      nextGlow: Math.random() * 3,
      rate: 0.5 + Math.random() * 1.8,
      canFlare: large || Math.random() < 0.14,
      flaring: false,
      flare: 0,
      flareAt: 1.5 + Math.random() * 10,
      flareStart: 0,
      flareDur: 0.5,
    }
  })
}

function spawnShooting(state, frame) {
  const baseX = frame.width * (0.05 + Math.random() * 0.7)
  const baseY = frame.height * (0.04 + Math.random() * 0.3)
  const speed = 360 + Math.random() * 260
  const angle = Math.PI * (0.12 + Math.random() * 0.14)
  state.shooting.push({
    x: baseX,
    y: baseY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 1,
    length: 70 + Math.random() * 90,
  })
}

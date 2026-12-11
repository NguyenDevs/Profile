import { createBackgroundScene } from './backgroundRuntime.js'
import { createSparkleSet } from './sparkle.js'
import { pointer } from './pointer.js'

function flareEnvelope(progress) {
  if (progress < 0.16) return progress / 0.16
  return Math.pow(1 - (progress - 0.16) / 0.84, 1.5)
}

function rgba(hex, alpha) {
  const value = parseInt(hex.replace('#', ''), 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function createGridBackground() {
  return createBackgroundScene({
    className: 'grid-bg',

    create() {
      return {
        sparkles: createSparkleSet(),
        stars: [],
        shooting: [],
        shootingClock: 0,
        nextShooting: 4,
        gridTime: 0,
        radius: 0,
        sunGlow: null,
        sunDisc: null,
        haze: null,
        horizonGlow: null,
        vignette: null,
      }
    },

    onColor(state, frame) {
      state.sparkles.build(frame.palette)
      if (frame.width) buildGradients(state, frame)
    },

    resize(state, frame, info) {
      buildGradients(state, frame)
      if (!info.first && !info.widthChanged) return
      seedStars(state, frame)
      state.shooting = []
      state.shootingClock = 0
      state.nextShooting = 3 + Math.random() * 5
    },

    update(state, frame) {
      const time = frame.time
      state.gridTime += frame.dt * 0.09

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
          star.flareDur = 0.4 + Math.random() * 0.6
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
      const horizon = frame.height * 0.56
      for (let index = state.shooting.length - 1; index >= 0; index -= 1) {
        const meteor = state.shooting[index]
        meteor.x += meteor.vx * frame.dt
        meteor.y += meteor.vy * frame.dt
        meteor.life -= frame.dt * 0.32
        if (meteor.life <= 0 || meteor.x > frame.width + 120 || meteor.y > horizon) {
          state.shooting.splice(index, 1)
        }
      }
    },

    render(state, frame) {
      const { ctx, width, height, palette, intensity } = frame
      const horizon = height * 0.58
      const parallax = pointer.enabled ? -pointer.nx * 24 : 0
      const vanishX = width * 0.5 + parallax
      const sunRadius = state.radius || Math.min(width, height) * 0.13
      const sunY = horizon - sunRadius * 0.35

      ctx.clearRect(0, 0, width, height)

      drawStars(state, frame, horizon)
      drawShooting(state, frame, horizon)

      if (state.sunGlow) {
        const size = state.sunGlow.width
        ctx.globalAlpha = 0.08 + intensity * 0.16
        ctx.drawImage(state.sunGlow, vanishX - size / 2, sunY - size / 2)
      }
      if (state.sunDisc) {
        const size = state.sunDisc.width
        ctx.globalAlpha = 1
        ctx.drawImage(state.sunDisc, vanishX - size / 2, sunY - size / 2)

        ctx.save()
        ctx.beginPath()
        ctx.arc(vanishX, sunY, Math.max(1, sunRadius - 1.2), 0, Math.PI * 2)
        ctx.clip()
        ctx.beginPath()
        ctx.rect(vanishX - sunRadius, sunY, sunRadius * 2, sunRadius)
        ctx.clip()
        ctx.fillStyle = 'rgba(5, 5, 10, 0.92)'
        const spacing = sunRadius * 0.16
        const offset = (frame.time * Math.max(4, sunRadius * 0.07)) % spacing
        for (let y = sunY - spacing + offset; y < sunY + sunRadius; y += spacing) {
          const progress = Math.min(1, Math.max(0, (y - sunY) / sunRadius))
          const stripeHeight = 1 + progress * sunRadius * 0.08
          ctx.fillRect(vanishX - sunRadius, y, sunRadius * 2, stripeHeight)
        }
        ctx.restore()
      }

      if (state.haze) {
        ctx.globalAlpha = 0.08 + intensity * 0.14
        ctx.fillStyle = state.haze
        ctx.fillRect(0, horizon - 90, width, 130)
      }

      if (state.horizonGlow) {
        ctx.globalAlpha = 0.14 + intensity * 0.28
        ctx.fillStyle = state.horizonGlow
        ctx.fillRect(0, horizon - 36, width, 72)
      }
      ctx.globalAlpha = 0.35 + intensity * 0.45
      ctx.strokeStyle = palette.accent3
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, horizon)
      ctx.lineTo(width, horizon)
      ctx.stroke()

      const columns = width < 640 ? 18 : 26
      const spread = width / columns
      ctx.strokeStyle = palette.accent
      for (let index = -columns; index <= columns; index += 1) {
        const bottomX = vanishX + index * spread
        ctx.globalAlpha = (0.05 + intensity * 0.16) * (1 - (Math.abs(index) / columns) * 0.45)
        ctx.beginPath()
        ctx.moveTo(vanishX, horizon)
        ctx.lineTo(bottomX, height)
        ctx.stroke()
      }

      const rows = 20
      for (let index = 0; index < rows; index += 1) {
        const progress = (index / rows + state.gridTime) % 1
        const y = horizon + Math.pow(progress, 2.4) * (height - horizon)
        ctx.globalAlpha = (0.04 + intensity * 0.22) * (0.2 + progress * 0.8)
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }

      ctx.globalAlpha = 1
      if (state.vignette) {
        ctx.fillStyle = state.vignette
        ctx.fillRect(0, 0, width, height)
      }
    },
  })
}

function drawStars(state, frame, horizon) {
  const { ctx, intensity } = frame
  const parallaxX = pointer.enabled ? -pointer.nx * 14 : 0
  const parallaxY = pointer.enabled ? -pointer.ny * 10 : 0
  ctx.globalCompositeOperation = 'lighter'
  for (const star of state.stars) {
    if (star.y > horizon - 30) continue
    const x = star.x + parallaxX * star.depth
    const y = star.y + parallaxY * star.depth
    const alpha = (0.14 + star.glow * (0.26 + intensity * 0.5)) * star.bright
    state.sparkles.drawBody(ctx, x, y, star.size, alpha, star.warm)
    if (star.flare > 0) {
      const size = star.size * (1.2 + star.flare * 1.5)
      state.sparkles.drawFlare(ctx, x, y, size, star.flare * (0.4 + intensity * 0.45))
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

function drawShooting(state, frame, horizon) {
  if (!state.shooting.length) return
  const { ctx, palette, intensity } = frame
  ctx.lineCap = 'round'
  for (const meteor of state.shooting) {
    if (meteor.y > horizon - 10) continue
    const speed = Math.hypot(meteor.vx, meteor.vy) || 1
    const tailX = meteor.x - (meteor.vx / speed) * meteor.length
    const tailY = meteor.y - (meteor.vy / speed) * meteor.length
    const fade = Math.min(1, meteor.life * 1.6)
    ctx.strokeStyle = palette.accent3
    ctx.lineWidth = 1.2
    for (let segment = 0; segment < 3; segment += 1) {
      const start = segment / 3
      const end = (segment + 1) / 3
      ctx.globalAlpha = (0.08 + segment * 0.14) * fade * (0.4 + intensity * 0.6)
      ctx.beginPath()
      ctx.moveTo(tailX + (meteor.x - tailX) * start, tailY + (meteor.y - tailY) * start)
      ctx.lineTo(tailX + (meteor.x - tailX) * end, tailY + (meteor.y - tailY) * end)
      ctx.stroke()
    }
    state.sparkles.drawFlare(ctx, meteor.x, meteor.y, 1.3, fade * (0.4 + intensity * 0.4))
  }
  ctx.globalAlpha = 1
}

function seedStars(state, frame) {
  const { width, height } = frame
  const count = Math.round(Math.max(36, Math.min(120, width / 13)))
  state.stars = Array.from({ length: count }, () => {
    const large = Math.random() < 0.08
    return {
      x: Math.random() * width,
      y: Math.random() * height * 0.5,
      size: large ? 1.4 + Math.random() * 1 : 0.3 + Math.pow(Math.random(), 1.7) * 1.05,
      depth: Math.random(),
      bright: 0.45 + Math.random() * 0.55,
      warm: Math.random() < 0.5,
      glow: Math.random(),
      target: Math.random(),
      nextGlow: Math.random() * 3,
      rate: 0.6 + Math.random() * 1.9,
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
  const baseX = frame.width * (0.05 + Math.random() * 0.72)
  const baseY = frame.height * (0.04 + Math.random() * 0.28)
  const speed = 250 + Math.random() * 220
  const angle = 0.3 + Math.random() * 0.18
  state.shooting.push({
    x: baseX,
    y: baseY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 1,
    length: 60 + Math.random() * 60,
  })
}

function buildGradients(state, frame) {
  const { ctx, width, height, palette } = frame
  if (!width || !height) return

  const radius = Math.min(width, height) * 0.13
  state.radius = radius

  const glowSize = Math.ceil(radius * 6.8)
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowSize
  glowCanvas.height = glowSize
  const glowContext = glowCanvas.getContext('2d')
  const glowCenter = glowSize / 2
  const glow = glowContext.createRadialGradient(glowCenter, glowCenter, 0, glowCenter, glowCenter, glowCenter)
  glow.addColorStop(0, rgba(palette.accent3, 0.9))
  glow.addColorStop(0.22, rgba(palette.accent, 0.55))
  glow.addColorStop(0.55, rgba(palette.accent, 0.14))
  glow.addColorStop(1, rgba(palette.accent, 0))
  glowContext.fillStyle = glow
  glowContext.fillRect(0, 0, glowSize, glowSize)
  state.sunGlow = glowCanvas

  const discSize = Math.ceil(radius * 2 + 6)
  const discCanvas = document.createElement('canvas')
  discCanvas.width = discSize
  discCanvas.height = discSize
  const discContext = discCanvas.getContext('2d')
  const center = discSize / 2
  discContext.save()
  discContext.beginPath()
  discContext.arc(center, center, radius, 0, Math.PI * 2)
  discContext.clip()
  const fill = discContext.createLinearGradient(0, center - radius, 0, center + radius)
  fill.addColorStop(0, palette.accent3)
  fill.addColorStop(0.5, palette.accent)
  fill.addColorStop(1, palette.accent2)
  discContext.fillStyle = fill
  discContext.fillRect(center - radius, center - radius, radius * 2, radius * 2)
  discContext.restore()
  discContext.strokeStyle = rgba(palette.accent3, 0.55)
  discContext.lineWidth = 1.5
  discContext.beginPath()
  discContext.arc(center, center, radius, 0, Math.PI * 2)
  discContext.stroke()
  state.sunDisc = discCanvas

  const horizon = height * 0.58
  const haze = ctx.createLinearGradient(0, horizon - 90, 0, horizon + 40)
  haze.addColorStop(0, 'rgba(0, 0, 0, 0)')
  haze.addColorStop(0.55, palette.accent3)
  haze.addColorStop(1, 'rgba(0, 0, 0, 0)')
  state.haze = haze

  const horizonGlow = ctx.createLinearGradient(0, horizon - 36, 0, horizon + 36)
  horizonGlow.addColorStop(0, 'rgba(0, 0, 0, 0)')
  horizonGlow.addColorStop(0.5, palette.accent3)
  horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  state.horizonGlow = horizonGlow

  const vignette = ctx.createRadialGradient(
    width / 2,
    height * 0.52,
    Math.min(width, height) * 0.28,
    width / 2,
    height * 0.52,
    Math.max(width, height) * 0.78,
  )
  vignette.addColorStop(0, 'rgba(5, 5, 10, 0)')
  vignette.addColorStop(1, 'rgba(5, 5, 10, 0.6)')
  state.vignette = vignette
}

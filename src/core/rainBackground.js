import { createBackgroundScene } from './backgroundRuntime.js'
import { pointer } from './pointer.js'

const SPRITE_DEFS = [
  { angle: 9, length: 52, width: 0.8, tint: 'accent' },
  { angle: 11, length: 76, width: 1.1, tint: 'accent3' },
  { angle: 13, length: 104, width: 1.5, tint: 'accent3' },
  { angle: 10, length: 92, width: 0.9, tint: 'white' },
  { angle: 14, length: 124, width: 1.8, tint: 'accent3' },
  { angle: 12, length: 64, width: 1.3, tint: 'accent' },
]

const LAYERS = [
  { share: 0.36, speed: [150, 280], scale: [0.34, 0.58], alpha: [0.18, 0.32], depth: [0.1, 0.28], sprites: [0, 1, 5] },
  { share: 0.37, speed: [320, 500], scale: [0.55, 0.84], alpha: [0.32, 0.52], depth: [0.38, 0.62], sprites: [1, 2, 3] },
  { share: 0.27, speed: [560, 900], scale: [0.82, 1.2], alpha: [0.45, 0.75], depth: [0.7, 1], sprites: [2, 3, 4] },
]

const RIPPLE_COUNT = 26

function randomBetween(range) {
  return range[0] + Math.random() * (range[1] - range[0])
}

function smoothstep(value) {
  return value * value * (3 - 2 * value)
}

function rgba(hex, alpha) {
  const value = parseInt(hex.replace('#', ''), 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function paintSprite(def, palette) {
  const angle = (def.angle * Math.PI) / 180
  const tailX = 8
  const tailY = 7
  const headX = tailX + Math.sin(angle) * def.length
  const headY = tailY + Math.cos(angle) * def.length
  const color = def.tint === 'white' ? '#f4f2fb' : def.tint === 'accent' ? palette.accent : palette.accent3

  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(headX + 12)
  canvas.height = Math.ceil(headY + 10)
  const context = canvas.getContext('2d')

  const gradient = context.createLinearGradient(tailX, tailY, headX, headY)
  gradient.addColorStop(0, rgba(color, 0))
  gradient.addColorStop(0.35, rgba(color, 0.04))
  gradient.addColorStop(0.72, rgba(color, 0.32))
  gradient.addColorStop(0.93, rgba(color, 0.72))
  gradient.addColorStop(1, rgba(color, 1))

  context.strokeStyle = gradient
  context.lineWidth = def.width
  context.lineCap = 'round'
  context.shadowColor = color
  context.shadowBlur = 5
  context.beginPath()
  context.moveTo(tailX, tailY)
  context.lineTo(headX, headY)
  context.stroke()

  context.shadowBlur = 0
  context.strokeStyle = 'rgba(255, 255, 255, 0.6)'
  context.lineWidth = Math.max(0.5, def.width * 0.4)
  context.beginPath()
  context.moveTo(headX - Math.sin(angle) * 14, headY - Math.cos(angle) * 14)
  context.lineTo(headX, headY)
  context.stroke()

  return { canvas, headX, headY, width: canvas.width, height: canvas.height, slope: Math.tan(angle) }
}

export function createRainBackground() {
  return createBackgroundScene({
    className: 'rain-bg',

    create() {
      return {
        sprites: [],
        drops: [],
        ripples: Array.from({ length: RIPPLE_COUNT }, () => ({ active: false, x: 0, y: 0, age: 0, max: 0, depth: 0 })),
        rippleCursor: 0,
        mist: null,
        wind: 0,
      }
    },

    onColor(state, frame) {
      state.sprites = SPRITE_DEFS.map((def) => paintSprite(def, frame.palette))
      if (frame.width) state.mist = buildMist(frame)
    },

    resize(state, frame, info) {
      state.mist = buildMist(frame)
      if (!info.first && !info.widthChanged) return
      seed(state, frame)
    },

    update(state, frame) {
      const { width, height } = frame
      const dt = frame.dt
      state.wind = Math.sin(frame.time * 0.23) * 0.024 + Math.sin(frame.time * 0.061) * 0.014
      const margin = 160

      for (const drop of state.drops) {
        const sprite = state.sprites[drop.spriteIndex]
        if (!sprite) continue
        drop.y += drop.speed * dt
        drop.x += drop.speed * (drop.slope + state.wind) * dt
        if (drop.y < height + margin && drop.x > -margin && drop.x < width + margin) continue
        if (drop.depth > 0.55) spawnRipple(state, frame, drop.x - 12, drop.depth)
        drop.y = -sprite.height * drop.scale - Math.random() * height * 0.22
        drop.x = Math.random() * (width + margin * 2) - margin
      }

      for (const ripple of state.ripples) {
        if (!ripple.active) continue
        ripple.age += dt
        if (ripple.age >= 0.55 + ripple.depth * 0.7) ripple.active = false
      }
    },

    render(state, frame) {
      const { ctx, width, height, palette } = frame
      const intensity = frame.intensity
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'

      const parallaxX = pointer.enabled ? -pointer.nx * 20 : 0
      const parallaxY = pointer.enabled ? -pointer.ny * 12 : 0

      for (const drop of state.drops) {
        const sprite = state.sprites[drop.spriteIndex]
        if (!sprite) continue
        const scale = drop.scale
        const x = drop.x + parallaxX * drop.depth
        const y = drop.y + parallaxY * drop.depth
        ctx.globalAlpha = drop.alpha * (0.28 + intensity * 1.05)
        ctx.drawImage(
          sprite.canvas,
          x - sprite.headX * scale,
          y - sprite.headY * scale,
          sprite.width * scale,
          sprite.height * scale,
        )
      }

      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      if (state.mist) {
        ctx.fillStyle = state.mist
        ctx.fillRect(0, height * 0.5, width, height * 0.5)
      }

      ctx.strokeStyle = palette.accent3
      ctx.lineWidth = 1
      for (const ripple of state.ripples) {
        if (!ripple.active) continue
        const duration = 0.55 + ripple.depth * 0.7
        const progress = Math.min(1, ripple.age / duration)
        const eased = smoothstep(progress)
        const radius = ripple.max * eased
        ctx.globalAlpha = (1 - progress) * (0.15 + intensity * 0.4) * (0.4 + ripple.depth * 0.6)
        ctx.beginPath()
        ctx.ellipse(ripple.x, ripple.y, radius, radius * 0.24, 0, 0, Math.PI * 2)
        ctx.stroke()

        if (progress < 0.35) {
          ctx.globalAlpha = (1 - progress / 0.35) * (0.2 + intensity * 0.4)
          ctx.fillStyle = palette.accent3
          ctx.beginPath()
          ctx.arc(ripple.x, ripple.y, 1.1 + ripple.depth, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      ctx.globalAlpha = 1
    },
  })
}

function buildMist(frame) {
  const gradient = frame.ctx.createLinearGradient(0, frame.height * 0.48, 0, frame.height)
  gradient.addColorStop(0, 'rgba(4, 4, 9, 0)')
  gradient.addColorStop(0.7, 'rgba(4, 4, 9, 0.32)')
  gradient.addColorStop(1, 'rgba(4, 4, 9, 0.62)')
  return gradient
}

function seed(state, frame) {
  const { width, height } = frame
  const total = Math.round(Math.max(180, Math.min(620, width * 0.33)))
  const margin = 160
  const drops = []

  for (const layer of LAYERS) {
    const count = Math.max(1, Math.round(total * layer.share))
    for (let index = 0; index < count; index += 1) {
      const sprite = state.sprites[layer.sprites[Math.floor(Math.random() * layer.sprites.length)]]
      if (!sprite) continue
      drops.push({
        x: Math.random() * (width + margin * 2) - margin,
        y: Math.random() * (height + margin * 2) - margin,
        speed: randomBetween(layer.speed),
        scale: randomBetween(layer.scale),
        alpha: randomBetween(layer.alpha),
        depth: randomBetween(layer.depth),
        slope: sprite.slope,
        spriteIndex: state.sprites.indexOf(sprite),
      })
    }
  }

  state.drops = drops
}

function spawnRipple(state, frame, x, depth) {
  const ripple = state.ripples[state.rippleCursor]
  state.rippleCursor = (state.rippleCursor + 1) % state.ripples.length
  ripple.active = true
  ripple.x = x
  ripple.y = frame.height - 3
  ripple.age = 0
  ripple.max = 8 + depth * 30 + Math.random() * 8
  ripple.depth = depth
}

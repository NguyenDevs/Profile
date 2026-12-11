import { createBackgroundScene } from './backgroundRuntime.js'
import { pointer } from './pointer.js'

const LAYERS = [
  {
    base: 0.5,
    amplitude: 14,
    frequency: [0.0054, 0.0121, 0.0027, 0.0193],
    speed: [0.29, 0.55, 0.18, 0.83],
    phase: [0.4, 2.1, 4.7, 1.3],
    key: 'accent2',
    fill: 0.16,
    stroke: 0.08,
    depth: 0.18,
  },
  {
    base: 0.61,
    amplitude: 24,
    frequency: [0.0049, 0.0103, 0.0031, 0.0171],
    speed: [0.37, 0.63, 0.22, 0.91],
    phase: [2.6, 0.9, 3.8, 5.2],
    key: 'accent2',
    fill: 0.19,
    stroke: 0.11,
    depth: 0.34,
  },
  {
    base: 0.79,
    amplitude: 40,
    frequency: [0.0043, 0.0089, 0.0037, 0.0153],
    speed: [0.45, 0.74, 0.27, 1.02],
    phase: [1.1, 4.2, 2.4, 0.3],
    key: 'accent',
    fill: 0.23,
    stroke: 0.13,
    depth: 0.58,
  },
  {
    base: 0.94,
    amplitude: 60,
    frequency: [0.0038, 0.0077, 0.0043, 0.0137],
    speed: [0.55, 0.86, 0.33, 1.14],
    phase: [3.4, 1.6, 5.5, 2.8],
    key: 'accent',
    fill: 0.25,
    stroke: 0.15,
    depth: 0.65,
  },
  {
    base: 0.94,
    amplitude: 62,
    frequency: [0.0033, 0.0067, 0.0049, 0.0121],
    speed: [0.67, 1.01, 0.39, 1.27],
    phase: [0.8, 3.1, 1.9, 4.4],
    key: 'accent3',
    fill: 0.27,
    stroke: 0.16,
    depth: 0.82,
  },
  {
    base: 0.95,
    amplitude: 64,
    frequency: [0.0029, 0.0059, 0.0055, 0.0107],
    speed: [0.8, 1.19, 0.45, 1.41],
    phase: [4.9, 2.3, 0.6, 3.7],
    key: 'accent3',
    fill: 0.3,
    stroke: 0.18,
    depth: 1,
  },
]

function rgba(hex, alpha) {
  const value = parseInt(hex.replace('#', ''), 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function crest(layer, x, time, amplitude, baseY) {
  const modulation = 0.86 + Math.sin(time * 0.17 + layer.phase[0]) * 0.14
  const wave =
    Math.sin(x * layer.frequency[0] + time * layer.speed[0] + layer.phase[0]) * 0.58 +
    Math.sin(x * layer.frequency[1] - time * layer.speed[1] + layer.phase[1]) * 0.27 +
    Math.sin(x * layer.frequency[2] + time * layer.speed[2] + layer.phase[2]) * 0.15 +
    Math.sin(x * layer.frequency[3] + time * layer.speed[3] + layer.phase[3]) * 0.07
  return baseY + wave * amplitude * modulation
}

export function createWavesBackground() {
  return createBackgroundScene({
    className: 'waves-bg',

    create() {
      return { gradients: [], sky: null, vignette: null, offCanvas: null, offCtx: null }
    },

    onColor(state, frame) {
      if (frame.width) buildGradients(state, frame)
    },

    resize(state, frame) {
      buildGradients(state, frame)
    },

    render(state, frame) {
      const { width, height } = frame
      const intensity = frame.intensity
      const time = frame.time
      const ctx = state.offCtx
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)

      if (state.sky) {
        ctx.globalAlpha = 0.05 + intensity * 0.08
        ctx.fillStyle = state.sky
        ctx.fillRect(0, 0, width, height)
        ctx.globalAlpha = 1
      }

      const parallaxX = pointer.enabled ? -pointer.nx * 34 : 0
      const parallaxY = pointer.enabled ? -pointer.ny * 18 : 0
      const step = Math.max(11, Math.round(width / 110))

      for (let index = 0; index < LAYERS.length; index += 1) {
        const layer = LAYERS[index]
        const color = frame.palette[layer.key] || frame.palette.accent3
        const amplitude = layer.amplitude * (0.55 + intensity * 1.1)
        const baseY = height * layer.base + parallaxY * layer.depth
        const offsetX = parallaxX * layer.depth
        const path = new Path2D()

        for (let x = -60; x <= width + 60; x += step) {
          const y = crest(layer, x - offsetX, time, amplitude, baseY)
          if (x === -60) path.moveTo(x, y)
          else path.lineTo(x, y)
        }

        ctx.strokeStyle = color
        ctx.lineJoin = 'round'
        if (index === LAYERS.length - 1) {
          ctx.globalAlpha = layer.stroke * (0.4 + intensity * 0.8)
          ctx.lineWidth = 2.6 + layer.depth * 4
          ctx.stroke(path)
        }

        ctx.globalAlpha = layer.stroke * (0.9 + intensity * 1.5)
        ctx.lineWidth = 0.8 + layer.depth * 1.3
        ctx.stroke(path)

        const bandBottom = height * ((LAYERS[index + 1]?.base ?? 1) + 0.16)
        path.lineTo(width + 60, bandBottom)
        path.lineTo(-60, bandBottom)
        path.closePath()

        const gradient = state.gradients[index]
        if (gradient) {
          ctx.globalAlpha = layer.fill * (0.8 + intensity * 1.5)
          ctx.fillStyle = gradient
          ctx.fill(path)
        }
      }

      ctx.globalAlpha = 1
      if (state.vignette) {
        ctx.fillStyle = state.vignette
        ctx.fillRect(0, 0, width, height)
      }

      const output = frame.ctx
      output.clearRect(0, 0, width, height)
      output.drawImage(state.offCanvas, 0, 0, width, height)
    },
  })
}

function buildGradients(state, frame) {
  const { width, height, palette } = frame
  if (!width || !height) return
  const scale = 0.7
  const offCanvas = document.createElement('canvas')
  offCanvas.width = Math.max(1, Math.round(width * scale))
  offCanvas.height = Math.max(1, Math.round(height * scale))
  const ctx = offCanvas.getContext('2d')
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  state.offCanvas = offCanvas
  state.offCtx = ctx

  state.gradients = LAYERS.map((layer, index) => {
    const color = palette[layer.key] || palette.accent3
    const top = height * layer.base - layer.amplitude * 1.4
    const bottom = height * ((LAYERS[index + 1]?.base ?? 1) + 0.16)
    const gradient = ctx.createLinearGradient(0, top, 0, bottom)
    gradient.addColorStop(0, rgba(color, 0.55))
    gradient.addColorStop(0.28, rgba(color, 0.3))
    gradient.addColorStop(0.68, rgba(color, 0.12))
    gradient.addColorStop(1, rgba(color, 0))
    return gradient
  })

  const sky = ctx.createRadialGradient(
    width * 0.5,
    height * 0.16,
    0,
    width * 0.5,
    height * 0.16,
    Math.max(width, height) * 0.62,
  )
  sky.addColorStop(0, rgba(palette.accent3, 0.9))
  sky.addColorStop(0.45, rgba(palette.accent, 0.35))
  sky.addColorStop(1, rgba(palette.accent2, 0))
  state.sky = sky

  const vignette = ctx.createLinearGradient(0, 0, 0, height)
  vignette.addColorStop(0, 'rgba(4, 4, 9, 0.28)')
  vignette.addColorStop(0.35, 'rgba(4, 4, 9, 0)')
  vignette.addColorStop(1, 'rgba(4, 4, 9, 0.34)')
  state.vignette = vignette
}

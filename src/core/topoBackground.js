import { createBackgroundScene } from './backgroundRuntime.js'
import { getNoiseTile, sampleNoiseTile } from './noise.js'
import { pointer } from './pointer.js'

const LEVEL_COUNT = 12
const LEVEL_MIN = -0.7
const LEVEL_MAX = 0.7
const LEVELS = Array.from({ length: LEVEL_COUNT }, (_, index) =>
  LEVEL_MIN + ((LEVEL_MAX - LEVEL_MIN) * index) / (LEVEL_COUNT - 1),
)


let noiseTile = null

function sample(x, y, time) {
  const tile = noiseTile || (noiseTile = getNoiseTile())
  const driftX = Math.sin(time * 0.07) * 16 + Math.sin(time * 0.023) * 6
  const driftY = Math.cos(time * 0.06) * 14 + Math.sin(time * 0.031) * 5
  const warpX = sampleNoiseTile(tile, 128 + x * 0.55 + 37, 128 + y * 0.55 + 71) * 5
  const warpY = sampleNoiseTile(tile, 128 + x * 0.55 + 101, 128 + y * 0.55 + 19) * 5
  return sampleNoiseTile(tile, 128 + x + warpX + driftX, 128 + y + warpY + driftY)
}

export function createTopoBackground() {
  return createBackgroundScene({
    className: 'topo-bg',

    create() {
      return {
        field: new Float32Array(0),
        cols: 0,
        rows: 0,
        cell: 0,
        needsCompute: true,
        tint: null,
        vignette: null,
      }
    },

    onColor(state, frame) {
      if (frame.width) buildGradients(state, frame)
    },

    resize(state, frame) {
      buildGradients(state, frame)
      state.needsCompute = true
    },

    update(state, frame) {
      computeField(state, frame)
    },

    render(state, frame) {
      const { ctx, width, height, palette } = frame
      const intensity = frame.intensity
      if (state.needsCompute) {
        computeField(state, frame)
        state.needsCompute = false
      }
      const { cell, cols, rows, field } = state
      if (!cell || !cols) return
      ctx.clearRect(0, 0, width, height)

      if (state.tint) {
        ctx.globalAlpha = 0.02 + intensity * 0.035
        ctx.fillStyle = state.tint
        ctx.fillRect(0, 0, width, height)
        ctx.globalAlpha = 1
      }

      const minor = new Path2D()
      const major = new Path2D()
      const levelStep = (LEVEL_MAX - LEVEL_MIN) / (LEVEL_COUNT - 1)

      for (let row = 0; row < rows - 1; row += 1) {
        const y0 = row * cell
        const y1 = y0 + cell
        const rowOffset = row * cols
        for (let column = 0; column < cols - 1; column += 1) {
          const x0 = column * cell
          const x1 = x0 + cell
          const index = rowOffset + column
          const v0 = field[index]
          const v1 = field[index + 1]
          const v2 = field[index + cols + 1]
          const v3 = field[index + cols]
          const low = Math.min(v0, v1, v2, v3)
          const high = Math.max(v0, v1, v2, v3)

          const firstLevel = Math.max(0, Math.ceil((low - LEVEL_MIN) / levelStep))
          const lastLevel = Math.min(LEVELS.length - 1, Math.floor((high - LEVEL_MIN) / levelStep))
          for (let levelIndex = firstLevel; levelIndex <= lastLevel; levelIndex += 1) {
            const level = LEVELS[levelIndex]
            if (level <= low) continue
            if (level >= high) break

            const caseIndex =
              (v0 > level ? 1 : 0) | (v1 > level ? 2 : 0) | (v2 > level ? 4 : 0) | (v3 > level ? 8 : 0)
            if (caseIndex === 0 || caseIndex === 15) continue

            const topDen = v1 - v0
            const rightDen = v2 - v1
            const bottomDen = v2 - v3
            const leftDen = v3 - v0
            const topX = x0 + (Math.abs(topDen) < 1e-6 ? 0.5 : (level - v0) / topDen) * cell
            const rightY = y0 + (Math.abs(rightDen) < 1e-6 ? 0.5 : (level - v1) / rightDen) * cell
            const bottomX = x0 + (Math.abs(bottomDen) < 1e-6 ? 0.5 : (level - v3) / bottomDen) * cell
            const leftY = y0 + (Math.abs(leftDen) < 1e-6 ? 0.5 : (level - v0) / leftDen) * cell
            const path = levelIndex % 4 === 0 ? major : minor

            switch (caseIndex) {
              case 1:
              case 14:
                path.moveTo(x0, leftY)
                path.lineTo(topX, y0)
                break
              case 2:
              case 13:
                path.moveTo(topX, y0)
                path.lineTo(x1, rightY)
                break
              case 3:
              case 12:
                path.moveTo(x0, leftY)
                path.lineTo(x1, rightY)
                break
              case 4:
              case 11:
                path.moveTo(x1, rightY)
                path.lineTo(bottomX, y1)
                break
              case 6:
              case 9:
                path.moveTo(topX, y0)
                path.lineTo(bottomX, y1)
                break
              case 7:
              case 8:
                path.moveTo(x0, leftY)
                path.lineTo(bottomX, y1)
                break
              case 5:
                path.moveTo(x0, leftY)
                path.lineTo(topX, y0)
                path.moveTo(x1, rightY)
                path.lineTo(bottomX, y1)
                break
              case 10:
                path.moveTo(topX, y0)
                path.lineTo(x1, rightY)
                path.moveTo(bottomX, y1)
                path.lineTo(x0, leftY)
                break
              default:
                break
            }
          }
        }
      }

      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'

      ctx.strokeStyle = palette.accent
      ctx.globalAlpha = (0.09 + intensity * 0.1) * 1.1
      ctx.lineWidth = 0.7
      ctx.stroke(minor)

      ctx.strokeStyle = palette.accent3
      ctx.globalAlpha = 0.16 + intensity * 0.16
      ctx.lineWidth = 1.25
      ctx.stroke(major)

      ctx.globalAlpha = 1
      if (state.vignette) {
        ctx.fillStyle = state.vignette
        ctx.fillRect(0, 0, width, height)
      }
    },
  })
}

function computeField(state, frame) {
  const { width, height } = frame
  const cell = Math.max(11, Math.round(Math.min(width, height) / 82))
  const cols = Math.ceil(width / cell) + 1
  const rows = Math.ceil(height / cell) + 1
  const size = cols * rows
  if (cols !== state.cols || rows !== state.rows || state.field.length !== size) {
    state.cols = cols
    state.rows = rows
    state.field = new Float32Array(size)
  }

  const field = state.field
  const feature = Math.max(140, Math.min(340, Math.min(width, height) * 0.34), width / 7)
  const unit = 25 / feature
  const originX = width / 2 - (pointer.enabled ? pointer.nx * 18 : 0)
  const originY = height / 2 - (pointer.enabled ? pointer.ny * 12 : 0)
  const time = frame.time

  for (let row = 0; row < rows; row += 1) {
    const screenY = row * cell
    const offset = row * cols
    for (let column = 0; column < cols; column += 1) {
      const screenX = column * cell
      field[offset + column] = sample((screenX - originX) * unit, (screenY - originY) * unit, time)
    }
  }

  state.cell = cell
  state.needsCompute = false
}

function buildGradients(state, frame) {
  const { ctx, width, height, palette } = frame
  if (!width || !height) return
  const tint = ctx.createLinearGradient(0, 0, width, height)
  tint.addColorStop(0, palette.accent3)
  tint.addColorStop(0.5, palette.accent)
  tint.addColorStop(1, 'rgba(0, 0, 0, 0)')
  state.tint = tint

  const vignette = ctx.createRadialGradient(
    width / 2,
    height * 0.48,
    Math.min(width, height) * 0.3,
    width / 2,
    height * 0.48,
    Math.max(width, height) * 0.82,
  )
  vignette.addColorStop(0, 'rgba(4, 4, 8, 0)')
  vignette.addColorStop(1, 'rgba(4, 4, 8, 0.5)')
  state.vignette = vignette
}

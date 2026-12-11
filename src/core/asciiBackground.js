import { createBackgroundScene } from './backgroundRuntime.js'
import { createSparkleSet } from './sparkle.js'
import { noise2 } from './noise.js'
import { pointer } from './pointer.js'

const CHARSET = ' .:-=+*#%@'

const STREAM_LAYERS = [
  { share: 0.45, speed: [2, 4], trail: [13, 26], alpha: 0.48, primary: false, glow: false },
  { share: 0.35, speed: [4.5, 7.5], trail: [8, 18], alpha: 0.75, primary: true, glow: false },
  { share: 0.2, speed: [8, 12], trail: [5, 12], alpha: 1, primary: true, glow: true },
]

function randomBetween(range) {
  return range[0] + Math.random() * (range[1] - range[0])
}

function buildAtlas(color, cell, dpr) {
  const tileSize = Math.max(12, Math.ceil(cell * dpr))
  const canvas = document.createElement('canvas')
  canvas.width = tileSize * CHARSET.length
  canvas.height = tileSize
  const context = canvas.getContext('2d')
  context.font = `${Math.round(tileSize * 0.72)}px "DM Mono", ui-monospace, monospace`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = color
  context.shadowColor = color
  context.shadowBlur = tileSize * 0.1
  for (let index = 0; index < CHARSET.length; index += 1) {
    context.fillText(CHARSET[index], index * tileSize + tileSize / 2, tileSize / 2)
  }
  context.shadowBlur = 0
  return { canvas, tileSize, count: CHARSET.length }
}

function drawGlyph(context, atlas, index, x, y, size, alpha) {
  if (!atlas || alpha <= 0.002) return
  context.globalAlpha = alpha
  context.drawImage(
    atlas.canvas,
    index * atlas.tileSize,
    0,
    atlas.tileSize,
    atlas.tileSize,
    x,
    y,
    size,
    size,
  )
}

function buildAura(color) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128)
  gradient.addColorStop(0, color)
  gradient.addColorStop(0.32, color)
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 256, 256)
  return canvas
}

export function createAsciiBackground() {
  const overlay = document.createElement('div')
  overlay.className = 'ascii-overlay'
  overlay.setAttribute('aria-hidden', 'true')
  document.body.appendChild(overlay)

  return createBackgroundScene({
    className: 'ascii-bg',

    create() {
      return {
        sparkles: createSparkleSet(),
        cell: 0,
        atlasPrimary: null,
        atlasSecondary: null,
        streams: [],
        aura: null,
      }
    },

    onColor(state, frame) {
      state.sparkles.build(frame.palette)
      state.aura = buildAura(frame.palette.accent3)
      if (state.cell) buildAtlases(state, frame)
    },

    resize(state, frame, info) {
      const cell = Math.max(15, Math.round(frame.width / 84))
      const changed = cell !== state.cell
      state.cell = cell
      buildAtlases(state, frame)
      buildScanlines(state, frame)
      buildVignette(state, frame)
      if (changed || info.first || info.widthChanged) seedStreams(state, frame)
    },

    update(state, frame) {
      for (const stream of state.streams) {
        stream.y += stream.speed * frame.dt
        if (stream.y - stream.trail * state.cell > frame.height) {
          stream.y = -Math.random() * state.cell * 12
          stream.x = Math.floor(Math.random() * stream.columns) * state.cell
        }
      }
    },

    render(state, frame) {
      const { ctx, width, height, intensity } = frame
      const cell = state.cell
      if (!cell || !state.atlasPrimary) return
      ctx.clearRect(0, 0, width, height)

      const parallaxX = pointer.enabled ? -pointer.nx * 9 : 0
      const parallaxY = pointer.enabled ? -pointer.ny * 6 : 0

      if (pointer.enabled && state.aura) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = (0.035 + intensity * 0.065) * pointer.presence
        const size = Math.min(width, height) * 0.9
        ctx.drawImage(state.aura, pointer.x - size / 2, pointer.y - size / 2, size, size)
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 1
      }

      const columns = Math.ceil(width / cell)
      const rows = Math.ceil(height / cell)
      const time = frame.time
      const scanRow = ((time * 0.06) % 1) * rows

      for (let row = 0; row < rows; row += 1) {
        const y = row * cell + parallaxY * 0.18
        for (let column = 0; column < columns; column += 1) {
          const noise = noise2(column * 0.1 + time * 0.1, row * 0.09 - time * 0.07)
          const level = noise * 4
          const contour = Math.abs(level - Math.round(level))
          const scan = Math.exp(-Math.pow((row - scanRow) / 4.5, 2))
          const tolerance = 0.065 + scan * 0.14
          if (contour > tolerance) continue
          const lift = 1 - contour / tolerance
          const index = 1 + Math.min(4, Math.floor(lift * 4))
          const x = column * cell + parallaxX
          const atlas = (column + row) % 6 === 0 ? state.atlasSecondary : state.atlasPrimary
          const alpha = (0.02 + lift * 0.16) * (0.4 + intensity * 0.9)
          drawGlyph(ctx, atlas, index, x, y, cell, alpha)
        }
      }

      for (const stream of state.streams) {
        const atlas = stream.primary ? state.atlasPrimary : state.atlasSecondary
        const x = stream.x + parallaxX * stream.depth
        for (let index = 0; index < stream.trail; index += 1) {
          const y = stream.y - index * cell + parallaxY * stream.depth
          if (y < -cell || y > height) continue
          const falloff = 1 - index / stream.trail
          const glyphIndex = Math.min(CHARSET.length - 1, 2 + ((stream.seed + index * 3) % 8))
          const alpha = Math.pow(falloff, 1.4) * (0.22 + intensity * 0.6) * stream.alpha
          drawGlyph(ctx, atlas, glyphIndex, x, y, cell, alpha)
          if (index === 0) {
            const headAlpha = (0.5 + intensity * 0.6) * stream.alpha
            const headIndex = Math.min(CHARSET.length - 1, 6 + (stream.seed % 4))
            drawGlyph(ctx, atlas, headIndex, x, y, cell, headAlpha)
            if (stream.glow) {
              state.sparkles.drawBody(ctx, x + cell / 2, y + cell / 2, cell * 0.14, 0.24 + intensity * 0.3, true)
            }
          }
        }
      }

      ctx.globalAlpha = 1
      if (state.scanlines) {
        ctx.fillStyle = state.scanlines
        ctx.fillRect(0, 0, width, height)
      }
      if (state.vignette) {
        ctx.fillStyle = state.vignette
        ctx.fillRect(0, 0, width, height)
      }
    },
  })
}

function buildAtlases(state, frame) {
  state.atlasPrimary = buildAtlas(frame.palette.accent3, state.cell, frame.dpr)
  state.atlasSecondary = buildAtlas(frame.palette.accent, state.cell, frame.dpr)
}

function seedStreams(state, frame) {
  const cell = state.cell
  const columns = Math.ceil(frame.width / cell)
  const total = Math.round(Math.max(14, Math.min(36, frame.width / 58)))
  const streams = []
  for (const layer of STREAM_LAYERS) {
    const count = Math.max(1, Math.round(total * layer.share))
    for (let index = 0; index < count; index += 1) {
      streams.push({
        x: Math.floor(Math.random() * columns) * cell,
        y: Math.random() * frame.height,
        speed: cell * randomBetween(layer.speed),
        trail: Math.round(randomBetween(layer.trail)),
        alpha: layer.alpha,
        primary: layer.primary,
        glow: layer.glow && Math.random() < 0.6,
        depth: 0.3 + Math.random() * 0.7,
        seed: Math.floor(Math.random() * 1000),
        columns,
      })
    }
  }
  state.streams = streams
}

function buildScanlines(state, frame) {
  const tile = document.createElement('canvas')
  tile.width = 1
  tile.height = 4
  const context = tile.getContext('2d')
  context.fillStyle = 'rgba(0, 0, 0, 0.055)'
  context.fillRect(0, 3, 1, 1)
  state.scanlines = frame.ctx.createPattern(tile, 'repeat')
}

function buildVignette(state, frame) {
  const { ctx, width, height } = frame
  if (!width || !height) return
  const vignette = ctx.createRadialGradient(
    width / 2,
    height * 0.48,
    Math.min(width, height) * 0.25,
    width / 2,
    height * 0.48,
    Math.max(width, height) * 0.8,
  )
  vignette.addColorStop(0, 'rgba(4, 4, 8, 0)')
  vignette.addColorStop(1, 'rgba(4, 4, 8, 0.58)')
  state.vignette = vignette
}

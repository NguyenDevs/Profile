import { createBackgroundScene } from './runtime.js'
import { hexToRgb } from '../app/settings.js'

const RADIUS = 22
const STEP_X = RADIUS * Math.sqrt(3)
const STEP_Y = RADIUS * 1.5
const LEVELS = 32
const CLICK_DURATION = 2.4
const MUSIC_INTERVAL = 1.75

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function mixColor(from, to, amount) {
  return {
    r: Math.round(from.r + (to.r - from.r) * amount),
    g: Math.round(from.g + (to.g - from.g) * amount),
    b: Math.round(from.b + (to.b - from.b) * amount),
  }
}

function buildPalette(palette) {
  const dark = hexToRgb(palette.accent2)
  const mid = hexToRgb(palette.accent)
  const bright = hexToRgb(palette.accent3)

  return Array.from({ length: LEVELS }, (_, index) => {
    const value = index / (LEVELS - 1)
    const lower = value < 0.55
    const from = lower ? dark : mid
    const to = lower ? mid : bright
    const amount = lower ? value / 0.55 : (value - 0.55) / 0.45
    const color = mixColor(from, to, amount)
    const hex = `#${[color.r, color.g, color.b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
    return rgba(hex, (0.06 + value * 0.72).toFixed(3))
  })
}

function buildHexPoints(radius) {
  const points = []
  for (let corner = 0; corner < 6; corner += 1) {
    const angle = (corner / 6) * Math.PI * 2 + Math.PI / 6
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius])
  }
  return points
}

const HEX_POINTS = buildHexPoints(RADIUS - 2)

function updateValues(state, frame, dt) {
  const time = frame.time
  const ease = dt >= 1 ? 1 : 1 - Math.exp(-dt * 2.4)
  const pulses = state.clickPulses

  for (const hex of state.hexes) {
    const wave = Math.sin(hex.phase + time * 0.2)
    const positive = wave > 0 ? wave : 0
    const square = positive * positive
    const fourth = square * square
    const eighth = fourth * fourth
    const sixteenth = eighth * eighth
    const thirtySecond = sixteenth * sixteenth
    let target = thirtySecond * sixteenth * 0.55

    for (const click of pulses) {
      const age = time - click.start
      if (age < 0 || age > CLICK_DURATION) continue
      const dx = hex.x - click.x
      const dy = hex.y - click.y
      const distance = Math.sqrt(dx * dx + dy * dy)
      const radius = age * 380
      const edge = 1 - Math.abs(distance - radius) / 30
      if (edge <= 0) continue
      const progress = age / CLICK_DURATION
      const remaining = 1 - progress
      const fade = remaining * remaining * (3 - 2 * remaining)
      target += edge * edge * fade * 1.4
    }

    hex.value += (Math.min(1, target) - hex.value) * ease
  }

  for (let index = pulses.length - 1; index >= 0; index -= 1) {
    if (time - pulses[index].start > CLICK_DURATION) pulses.splice(index, 1)
  }
}

function visibleCenter(element) {
  if (!element) return null
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  const style = getComputedStyle(element)
  if (style.visibility === 'hidden' || style.opacity === '0') return null
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function updateMusicPulse(state, frame) {
  state.musicTimer -= frame.dt
  if (state.musicTimer > 0) return
  state.musicTimer = MUSIC_INTERVAL

  const button = document.getElementById('music-btn')
  if (!button || !button.classList.contains('playing')) return

  let center = null
  const player = document.getElementById('mobile-music-player')
  if (player && player.classList.contains('expanded')) {
    for (const candidate of player.querySelectorAll('.play-pause')) {
      center = visibleCenter(candidate)
      if (center) break
    }
  }

  if (!center) center = visibleCenter(button)
  if (!center) {
    for (const candidate of document.querySelectorAll('.play-pause')) {
      center = visibleCenter(candidate)
      if (center) break
    }
  }

  if (!center) return
  if (state.clickPulses.length >= 6) state.clickPulses.shift()
  state.clickPulses.push({ x: center.x, y: center.y, start: frame.time })
}

function buildBaseGrid(state, frame) {
  const { width, height, dpr } = frame
  if (!width || !height || !state.palette.length) return
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  const context = canvas.getContext('2d')
  context.setTransform(dpr, 0, 0, dpr, 0, 0)
  context.lineWidth = 1
  context.lineJoin = 'round'
  context.strokeStyle = state.palette[0]
  const path = new Path2D()
  const points = HEX_POINTS

  for (const hex of state.hexes) {
    const first = points[0]
    path.moveTo(hex.x + first[0], hex.y + first[1])
    for (let corner = 1; corner < points.length; corner += 1) {
      path.lineTo(hex.x + points[corner][0], hex.y + points[corner][1])
    }
    path.closePath()
  }

  context.stroke(path)
  state.baseCanvas = canvas
}

function buildGrid(state, frame) {
  const cols = Math.ceil((frame.width + STEP_X) / STEP_X) + 1
  const rows = Math.ceil((frame.height + RADIUS) / STEP_Y) + 1
  const hexes = []

  for (let row = 0; row < rows; row += 1) {
    const y = row * STEP_Y
    const offset = (row % 2) * (STEP_X / 2)
    for (let col = 0; col < cols; col += 1) {
      const x = col * STEP_X + offset
      hexes.push({
        x,
        y,
        value: 0,
        phase: col * 12.9 + row * 78.2 + Math.sin(col * row) * 3,
      })
    }
  }

  state.hexes = hexes
  updateValues(state, frame, 1)
  buildBaseGrid(state, frame)
}

export function createHexPulseBackground() {
  return createBackgroundScene({
    className: 'hexpulse-bg',

    create() {
      return {
        hexes: [],
        palette: [],
        baseCanvas: null,
        clickPulses: [],
        onPointerDown: null,
        musicTimer: MUSIC_INTERVAL,
      }
    },

    onColor(state, frame) {
      state.palette = buildPalette(frame.palette)
      if (frame.width) buildBaseGrid(state, frame)
    },

    resize(state, frame) {
      buildGrid(state, frame)
    },

    update(state, frame) {
      updateMusicPulse(state, frame)
      updateValues(state, frame, frame.dt)
    },

    activate(state, frame) {
      if (state.onPointerDown) return
      state.musicTimer = MUSIC_INTERVAL
      state.onPointerDown = (event) => {
        if (event.pointerType !== 'mouse') return
        if (event.button !== undefined && event.button !== 0) return
        if (state.clickPulses.length >= 6) state.clickPulses.shift()
        state.clickPulses.push({ x: event.clientX, y: event.clientY, start: frame.time })
      }
      window.addEventListener('pointerdown', state.onPointerDown, { passive: true })
    },

    deactivate(state) {
      if (state.onPointerDown) window.removeEventListener('pointerdown', state.onPointerDown)
      state.onPointerDown = null
      state.clickPulses.length = 0
    },

    render(state, frame) {
      const { ctx, width, height, intensity } = frame
      if (!state.hexes.length || !state.palette.length) return
      ctx.clearRect(0, 0, width, height)

      const paths = new Array(LEVELS)
      const lastLevel = LEVELS - 1
      const points = HEX_POINTS
      const alpha = 0.45 + intensity * 0.9

      if (state.baseCanvas) {
        ctx.globalAlpha = alpha
        ctx.drawImage(state.baseCanvas, 0, 0, width, height)
        ctx.globalAlpha = 1
      }

      for (const hex of state.hexes) {
        const level = Math.min(lastLevel, Math.max(0, Math.round(hex.value * lastLevel)))
        if (level === 0) continue
        let path = paths[level]
        if (!path) {
          path = new Path2D()
          paths[level] = path
        }
        const first = points[0]
        path.moveTo(hex.x + first[0], hex.y + first[1])
        for (let corner = 1; corner < points.length; corner += 1) {
          path.lineTo(hex.x + points[corner][0], hex.y + points[corner][1])
        }
        path.closePath()
      }

      ctx.lineWidth = 1
      ctx.lineJoin = 'round'
      ctx.globalAlpha = alpha

      for (let level = 1; level <= lastLevel; level += 1) {
        const path = paths[level]
        if (!path) continue
        ctx.strokeStyle = state.palette[level]
        ctx.lineWidth = 1 + (level / lastLevel) * 0.8
        ctx.stroke(path)
      }

      ctx.globalAlpha = 1
    },
  })
}

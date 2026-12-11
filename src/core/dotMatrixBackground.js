import { createBackgroundScene } from './backgroundRuntime.js'
import { hexToRgb } from './settings.js'
import { pointer, pointerRepel } from './pointer.js'

const LEVELS = 32
const PULSE_DURATION = 1.7

const SIZES = Array.from({ length: LEVELS }, (_, index) => 2.2 + (index / (LEVELS - 1)) * 4.8)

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
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${(0.14 + value * 0.74).toFixed(3)})`
  })
}

function updateValues(state, frame, dt) {
  const time = frame.time
  const ease = dt >= 1 ? 1 : 1 - Math.exp(-dt * 6)
  const pulses = state.pulses

  const band = state.gap * 1.2
  const echoBand = state.gap * 2.6
  const spoke = state.gap * 0.7
  const echoOffset = state.gap * 4

  for (const dot of state.dots) {
    const wave =
      (Math.sin(dot.x * 0.018 + time * 0.9) +
        Math.sin(dot.y * 0.028 - time * 0.6) +
        Math.sin((dot.x + dot.y) * 0.014 + time * 0.4) +
        Math.sin(dot.x * 0.061 - dot.y * 0.043 + time * 1.1) * 0.55) /
      3.55
    let target = Math.pow(Math.max(0, wave), 2.2) * 0.62

    for (const pulse of pulses) {
      const age = time - pulse.start
      if (age < 0 || age > PULSE_DURATION) continue
      const dx = dot.x - pulse.x
      const dy = dot.y - pulse.y
      const distance = Math.abs(dx) + Math.abs(dy)
      const radius = age * pulse.speed
      const fade = 1 - age / PULSE_DURATION
      const trace = dot.trace < 0.25 ? 0.2 : 0.55 + dot.trace * 0.45

      const edge = 1 - Math.abs(distance - radius) / band
      if (edge > 0) target += edge * edge * fade * trace * 1.5

      const echo = 1 - Math.abs(distance - (radius - echoOffset)) / echoBand
      if (echo > 0) target += echo * echo * fade * trace * 0.45

      if (distance <= radius && (Math.abs(dx) < spoke || Math.abs(dy) < spoke)) {
        target += fade * trace * 0.75
      }
      if (distance <= radius && Math.abs(Math.abs(dx) - Math.abs(dy)) < spoke) {
        target += fade * trace * 0.4
      }
    }

    dot.value += (Math.min(1, target) - dot.value) * ease
  }

  for (let index = pulses.length - 1; index >= 0; index -= 1) {
    if (time - pulses[index].start > PULSE_DURATION) pulses.splice(index, 1)
  }
}

function buildGrid(state, frame) {
  const gap = frame.width < 640 ? 9 : 10
  const cols = Math.ceil(frame.width / gap) + 1
  const rows = Math.ceil(frame.height / gap) + 1
  const dots = []

  for (let row = 0; row < rows; row += 1) {
    const y = gap / 2 + row * gap
    for (let col = 0; col < cols; col += 1) {
      const x = gap / 2 + col * gap
      const trace = 0.5 + 0.5 * Math.sin(col * 1.7 + row * 2.3 + Math.sin(col * 0.7) * 1.5)
      dots.push({ x, y, value: 0, trace })
    }
  }

  state.gap = gap
  state.dots = dots
  updateValues(state, frame, 1)
}

export function createDotMatrixBackground() {
  return createBackgroundScene({
    className: 'dotmatrix-bg',

    create() {
      return {
        dots: [],
        palette: [],
        pulses: [],
        scratch: { x: 0, y: 0 },
        onPointerDown: null,
      }
    },

    onColor(state, frame) {
      state.palette = buildPalette(frame.palette)
    },

    resize(state, frame) {
      buildGrid(state, frame)
    },

    update(state, frame) {
      updateValues(state, frame, frame.dt)
    },

    activate(state, frame) {
      if (state.onPointerDown) return
      state.onPointerDown = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        if (state.pulses.length >= 6) state.pulses.shift()
        const speed = Math.max(320, Math.min(560, Math.min(frame.width, frame.height) * 0.6))
        state.pulses.push({ x: event.clientX, y: event.clientY, start: frame.time, speed })
      }
      window.addEventListener('pointerdown', state.onPointerDown, { passive: true })
    },

    deactivate(state) {
      if (state.onPointerDown) window.removeEventListener('pointerdown', state.onPointerDown)
      state.onPointerDown = null
      state.pulses.length = 0
    },

    render(state, frame) {
      const { ctx, width, height, intensity } = frame
      if (!state.dots.length || !state.palette.length) return
      ctx.clearRect(0, 0, width, height)

      const paths = new Array(LEVELS)
      const activePointer = pointer.enabled
      const scratch = state.scratch
      const lastLevel = LEVELS - 1

      for (const dot of state.dots) {
        let x = dot.x
        let y = dot.y
        if (activePointer) {
          pointerRepel(dot.x, dot.y, 140, 12, scratch)
          x += scratch.x
          y += scratch.y
        }
        const level = Math.min(lastLevel, Math.max(0, Math.round(dot.value * lastLevel)))
        let path = paths[level]
        if (!path) {
          path = new Path2D()
          paths[level] = path
        }
        const side = SIZES[level]
        path.rect(x - side / 2, y - side / 2, side, side)
      }

      ctx.globalAlpha = 0.35 + intensity
      for (let level = 0; level <= lastLevel; level += 1) {
        const path = paths[level]
        if (!path) continue
        ctx.fillStyle = state.palette[level]
        ctx.fill(path)
      }
      ctx.globalAlpha = 1
    },
  })
}

import { createBackgroundScene } from './runtime.js'
import { hexToRgb } from '../app/settings.js'
import { getNoiseTile, sampleNoiseTile } from './noise.js'
import { pointer, pointerRepel } from './pointer.js'

const LEVELS = 32
const PULSE_DURATION = 1.7

const SIZES = Array.from({ length: LEVELS }, (_, index) => 2.2 + (index / (LEVELS - 1)) * 4.8)

let noiseTile = null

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
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${(0.08 + value * 0.8).toFixed(3)})`
  })
}

function updateValues(state, frame, dt) {
  const time = frame.time
  const ease = dt >= 1 ? 1 : 1 - Math.exp(-dt * 14)
  const pulses = state.pulses
  const hasPulses = pulses.length > 0
  const tile = noiseTile || (noiseTile = getNoiseTile())

  const feature = Math.max(
    180,
    Math.min(380, Math.min(frame.width, frame.height) * 0.35),
    frame.width / 6.5,
  )
  const scale = 25 / feature
  const baseX = 128 - (frame.width / 2) * scale + Math.sin(time * 0.07) * 22 + Math.sin(time * 0.021) * 9
  const baseY = 128 - (frame.height / 2) * scale + Math.cos(time * 0.06) * 18 + Math.sin(time * 0.031) * 7

  for (const dot of state.dots) {
    const noise = sampleNoiseTile(tile, baseX + dot.x * scale, baseY + dot.y * scale)
    let target = Math.pow(Math.max(0, (noise + 0.05) / 0.75), 2) * 0.45

    if (hasPulses) {
      for (const pulse of pulses) {
        const age = time - pulse.start
        if (age < 0 || age > PULSE_DURATION) continue
        const dx = dot.x - pulse.x
        const dy = dot.y - pulse.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        const radius = age * pulse.speed
        const fade = 1 - age / PULSE_DURATION
        const edge = 1 - Math.abs(distance - radius) / 12
        if (edge > 0) target += edge * edge * fade * 1.9
      }
    }

    dot.value += (Math.min(1, target) - dot.value) * ease
  }

  for (let index = pulses.length - 1; index >= 0; index -= 1) {
    if (time - pulses[index].start > PULSE_DURATION) pulses.splice(index, 1)
  }
}

function spawnPulse(state, frame, x, y) {
  if (state.pulses.length >= 6) state.pulses.shift()
  const speed = Math.max(220, Math.min(360, Math.min(frame.width, frame.height) * 0.4))
  state.pulses.push({ x, y, start: frame.time, speed })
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
  state.musicTimer = 1.5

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
  spawnPulse(state, frame, center.x, center.y)
}

function buildGrid(state, frame) {
  const gap = frame.width < 640 ? 9 : 10
  const cols = Math.ceil(frame.width / gap) + 1
  const rows = Math.ceil(frame.height / gap) + 1
  const dots = []

  for (let row = 0; row < rows; row += 1) {
    const y = gap / 2 + row * gap
    for (let col = 0; col < cols; col += 1) {
      dots.push({ x: gap / 2 + col * gap, y, value: 0 })
    }
  }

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
        musicTimer: 1.5,
      }
    },

    onColor(state, frame) {
      state.palette = buildPalette(frame.palette)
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
      state.musicTimer = 1.5
      state.onPointerDown = (event) => {
        if (event.pointerType !== 'mouse') return
        if (event.button !== undefined && event.button !== 0) return
        spawnPulse(state, frame, event.clientX, event.clientY)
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
          pointerRepel(dot.x, dot.y, 110, 6, scratch)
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

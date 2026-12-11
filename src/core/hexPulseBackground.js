import { createBackgroundScene } from './backgroundRuntime.js'
import { hexToRgb } from './settings.js'


const LEVELS = 16
const CLICK_DURATION = 1.2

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
    const rgb = `${color.r}, ${color.g}, ${color.b}`
    return {
      fill: `rgba(${rgb}, ${(value * 0.3).toFixed(3)})`,
      stroke: `rgba(${rgb}, ${(0.06 + value * 0.4).toFixed(3)})`,
    }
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

function updateValues(state, frame, dt) {
  const time = frame.time
  const ease = dt >= 1 ? 1 : 1 - Math.exp(-dt * 2.2)
  const pulses = state.clickPulses

  for (const hex of state.hexes) {
    const wave = Math.sin(hex.phase + time * 0.22)
    const positive = wave > 0 ? wave : 0
    const square = positive * positive
    const fourth = square * square
    const eighth = fourth * fourth
    const peak = eighth * eighth * eighth
    const glow = fourth * positive
    const target = peak * 0.9 + glow * 0.16
    hex.value += (target - hex.value) * ease
  }

  for (let index = pulses.length - 1; index >= 0; index -= 1) {
    if (time - pulses[index].start > CLICK_DURATION) pulses.splice(index, 1)
  }
}

function buildGrid(state, frame) {
  const radius = frame.width < 640 ? 13 : frame.width < 1100 ? 15 : 17
  const stepX = radius * Math.sqrt(3)
  const stepY = radius * 1.5
  const originX = -stepX
  const originY = -stepY
  const cols = Math.ceil((frame.width + stepX * 2) / stepX) + 1
  const rows = Math.ceil((frame.height + stepY * 2) / stepY) + 1
  const hexes = []

  for (let row = 0; row < rows; row += 1) {
    const y = originY + row * stepY
    const offset = (row % 2) * (stepX / 2)
    for (let col = 0; col < cols; col += 1) {
      const x = originX + col * stepX + offset
      hexes.push({ x, y, col, row, value: 0, phase: col * 12.9 + row * 78.2 + Math.sin(col * row) * 3 })
    }
  }

  state.radius = radius
  state.hexPoints = buildHexPoints(radius - 1.6)
  state.hexes = hexes
  updateValues(state, frame, 1)
}

export function createHexPulseBackground() {
  return createBackgroundScene({
    className: 'hexpulse-bg',

    create() {
      return {
        hexes: [],
        hexPoints: [],
        radius: 0,
        palette: [],
        clickPulses: [],
        onPointerDown: null,
      }
    },

    activate(state, frame) {
      if (state.onPointerDown) return
      state.onPointerDown = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        if (state.clickPulses.length >= 6) state.clickPulses.shift()
        const speed = Math.max(260, Math.min(520, Math.min(frame.width, frame.height) * 0.5))
        state.clickPulses.push({ x: event.clientX, y: event.clientY, start: frame.time, speed })
      }
      window.addEventListener('pointerdown', state.onPointerDown, { passive: true })
    },

    deactivate(state) {
      if (state.onPointerDown) window.removeEventListener('pointerdown', state.onPointerDown)
      state.onPointerDown = null
      state.clickPulses.length = 0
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

    render(state, frame) {
      const { ctx, width, height, intensity } = frame
      const hexes = state.hexes
      if (!hexes.length || !state.palette.length) return
      ctx.clearRect(0, 0, width, height)

      const points = state.hexPoints
      const paths = new Array(LEVELS)
      const clicks = state.clickPulses
      const time = frame.time
      const lastLevel = LEVELS - 1

      for (const hex of hexes) {
        let x = hex.x
        let y = hex.y

        if (clicks.length) {
          for (const click of clicks) {
            const age = time - click.start
            if (age < 0 || age > CLICK_DURATION) continue
            const dx = hex.x - click.x
            const dy = hex.y - click.y
            const distance = Math.sqrt(dx * dx + dy * dy)
            if (distance < 0.001) continue
            const radius = age * click.speed
            const edge = 1 - Math.abs(distance - radius) / 46
            if (edge <= 0) continue
            const push = edge * edge * (1 - age / CLICK_DURATION) * 18
            x += (dx / distance) * push
            y += (dy / distance) * push
          }
        }

        const level = Math.min(lastLevel, Math.max(0, Math.round(hex.value * lastLevel)))
        let path = paths[level]
        if (!path) {
          path = new Path2D()
          paths[level] = path
        }
        const first = points[0]
        path.moveTo(x + first[0], y + first[1])
        for (let corner = 1; corner < points.length; corner += 1) {
          path.lineTo(x + points[corner][0], y + points[corner][1])
        }
        path.closePath()
      }

      ctx.lineWidth = 1
      ctx.lineJoin = 'round'
      ctx.globalAlpha = 0.45 + intensity * 0.9

      for (let level = 0; level <= lastLevel; level += 1) {
        const path = paths[level]
        if (!path) continue
        const color = state.palette[level]
        if (level > 0) {
          ctx.fillStyle = color.fill
          ctx.fill(path)
        }
        ctx.strokeStyle = color.stroke
        ctx.stroke(path)
      }

      ctx.globalAlpha = 1
    },
  })
}

import { hexToRgb } from '../app/settings.js'

const GLOW_SIZE = 64
const CORE_SIZE = 16
const FLARE_SIZE = 96

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function makeCanvas(size) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return canvas
}

function paintGlow(canvas, color) {
  const context = canvas.getContext('2d')
  context.clearRect(0, 0, canvas.width, canvas.height)
  const center = canvas.width / 2
  const gradient = context.createRadialGradient(center, center, 0, center, center, center)
  gradient.addColorStop(0, rgba(color, 0.95))
  gradient.addColorStop(0.08, rgba(color, 0.72))
  gradient.addColorStop(0.34, rgba(color, 0.2))
  gradient.addColorStop(0.7, rgba(color, 0.04))
  gradient.addColorStop(1, rgba(color, 0))
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
}

function paintCore(canvas) {
  const context = canvas.getContext('2d')
  context.clearRect(0, 0, canvas.width, canvas.height)
  const center = canvas.width / 2
  const gradient = context.createRadialGradient(center, center, 0, center, center, center)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(0.34, 'rgba(255, 255, 255, 0.88)')
  gradient.addColorStop(0.72, 'rgba(255, 255, 255, 0.22)')
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
}

function paintFlare(canvas, color) {
  const context = canvas.getContext('2d')
  context.clearRect(0, 0, canvas.width, canvas.height)
  const center = canvas.width / 2

  const glow = context.createRadialGradient(center, center, 0, center, center, center)
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
  glow.addColorStop(0.16, rgba(color, 0.32))
  glow.addColorStop(0.5, rgba(color, 0.07))
  glow.addColorStop(1, rgba(color, 0))
  context.fillStyle = glow
  context.fillRect(0, 0, canvas.width, canvas.height)

  function ray(angle, length, width, alpha) {
    context.save()
    context.translate(center, center)
    context.rotate(angle)
    const gradient = context.createLinearGradient(0, 0, length, 0)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
    gradient.addColorStop(0.18, rgba(color, 0.8))
    gradient.addColorStop(0.65, rgba(color, 0.22))
    gradient.addColorStop(1, rgba(color, 0))
    context.globalAlpha = alpha
    context.fillStyle = gradient
    context.beginPath()
    context.moveTo(0, -width / 2)
    context.lineTo(length, 0)
    context.lineTo(0, width / 2)
    context.closePath()
    context.fill()
    context.restore()
  }

  const primary = center * 0.92
  const diagonal = center * 0.46
  for (let index = 0; index < 4; index += 1) {
    ray((Math.PI / 2) * index, primary, 4.2, 1)
    ray((Math.PI / 2) * index + Math.PI / 4, diagonal, 2.6, 0.55)
  }

  context.globalAlpha = 1
  context.fillStyle = 'rgba(255, 255, 255, 0.95)'
  context.beginPath()
  context.arc(center, center, 2.4, 0, Math.PI * 2)
  context.fill()
}

export function createSparkleSet() {
  const glowWarm = makeCanvas(GLOW_SIZE)
  const glowCool = makeCanvas(GLOW_SIZE)
  const core = makeCanvas(CORE_SIZE)
  const flare = makeCanvas(FLARE_SIZE)
  let key = ''

  paintCore(core)

  function build(palette) {
    const nextKey = `${palette.accent}|${palette.accent3}`
    if (nextKey === key) return
    key = nextKey
    paintGlow(glowWarm, palette.accent3)
    paintGlow(glowCool, palette.accent)
    paintFlare(flare, palette.accent3)
  }

  function drawBody(context, x, y, size, alpha, warm) {
    if (alpha <= 0.002) return
    const glow = warm ? glowWarm : glowCool
    const glowSize = size * 6.5
    const coreSize = size * 2.4
    context.globalAlpha = alpha * 0.6
    context.drawImage(glow, x - glowSize / 2, y - glowSize / 2, glowSize, glowSize)
    context.globalAlpha = alpha
    context.drawImage(core, x - coreSize / 2, y - coreSize / 2, coreSize, coreSize)
  }

  function drawFlare(context, x, y, size, alpha) {
    if (alpha <= 0.002) return
    const flareSize = size * 9
    context.globalAlpha = alpha
    context.drawImage(flare, x - flareSize / 2, y - flareSize / 2, flareSize, flareSize)
  }

  return { build, drawBody, drawFlare }
}

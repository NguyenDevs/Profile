import { createAuroraCursor, createTextStrip } from '../backgrounds/background.js'
import { createAsciiBackground } from '../backgrounds/ascii.js'
import { createFlowBackground } from '../backgrounds/flow.js'
import { createNetworkBackground } from '../backgrounds/network.js'
import { createGridBackground } from '../backgrounds/grid.js'
import { createStarsBackground } from '../backgrounds/stars.js'
import { createWavesBackground } from '../backgrounds/waves.js'
import { createRainBackground } from '../backgrounds/rain.js'
import { createTopoBackground } from '../backgrounds/topo.js'
import { createHexPulseBackground } from '../backgrounds/hexPulse.js'
import { createDotMatrixBackground } from '../backgrounds/dotMatrix.js'
import { syncMusicPlayerMode } from './playerMode.js'
import { accentColor, applyPalette, applyTheme, paletteFromHue } from './settings.js'

const RGB_INTERVAL_MS = 120
const RGB_STEP = 1.5

export function createAppearance(initialSettings) {
  const cursor = createAuroraCursor()
  const textStrip = createTextStrip()
  const ascii = createAsciiBackground()
  const flow = createFlowBackground()
  const network = createNetworkBackground()
  const grid = createGridBackground()
  const stars = createStarsBackground()
  const waves = createWavesBackground()
  const rain = createRainBackground()
  const topo = createTopoBackground()
  const hexPulse = createHexPulseBackground()
  const dotMatrix = createDotMatrixBackground()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let rgbTimer = null
  let rgbHue = 0

  function tickRgb() {
    if (document.hidden) return
    rgbHue = (rgbHue + RGB_STEP) % 360
    const palette = paletteFromHue(rgbHue)
    applyPalette(palette, 'rgb')
    ascii.setColor(palette.accent3)
    flow.setColor(palette.accent3)
    network.setColor(palette.accent3)
    stars.setColor(palette.accent3)
    grid.setColor(palette.accent3)
    waves.setColor(palette.accent3)
    rain.setColor(palette.accent3)
    topo.setColor(palette.accent3)
    hexPulse.setColor(palette.accent3)
    dotMatrix.setColor(palette.accent3)
  }

  function startRgb() {
    if (rgbTimer || reducedMotion) return
    tickRgb()
    rgbTimer = setInterval(tickRgb, RGB_INTERVAL_MS)
  }

  function stopRgb() {
    if (rgbTimer) clearInterval(rgbTimer)
    rgbTimer = null
  }

  function applyGlass(settings) {
    const root = document.documentElement.style
    const glass = settings.glassStrength / 100
    const channel = Math.round(255 * (settings.glassTint / 100))
    root.setProperty('--glass-blur', `${(glass * 12).toFixed(1)}px`)
    root.setProperty('--glass-alpha', (0.86 - glass * 0.28).toFixed(3))
    root.setProperty('--glass-saturate', (1 + glass * 0.12).toFixed(3))
    root.setProperty('--glass-rgb', `${channel}, ${channel}, ${channel}`)
  }

  function apply(settings) {
    applyGlass(settings)
    document.body.dataset.bg = settings.backgroundStyle
    document.body.classList.toggle('content-hidden', Boolean(settings.hideContent))
    syncMusicPlayerMode()
    document.documentElement.style.setProperty('--bg-intensity', String(settings.backgroundIntensity / 100))
    document.body.classList.toggle('bg-static', !settings.backgroundMotion)

    if (settings.rgbMode && !reducedMotion) {
      startRgb()
    } else {
      stopRgb()
      applyTheme(settings.theme, settings.customColor)
      ascii.setColor(accentColor())
      flow.setColor(accentColor())
      network.setColor(accentColor())
      stars.setColor(accentColor())
      grid.setColor(accentColor())
      waves.setColor(accentColor())
      rain.setColor(accentColor())
      topo.setColor(accentColor())
      hexPulse.setColor(accentColor())
      dotMatrix.setColor(accentColor())
    }

    const style = settings.backgroundStyle
    const motion = settings.backgroundMotion
    const intensity = settings.backgroundIntensity / 100

    cursor.setActive(style === 'aurora', motion)
    textStrip.setActive(style === 'aurora' && motion)
    ascii.setActive(style === 'ascii', motion, intensity, accentColor())
    flow.setActive(style === 'flow', motion, intensity, accentColor())
    network.setActive(style === 'network', motion, intensity, accentColor())
    grid.setActive(style === 'grid', motion, intensity, accentColor())
    stars.setActive(style === 'stars', motion, intensity, accentColor())
    waves.setActive(style === 'waves', motion, intensity, accentColor())
    rain.setActive(style === 'rain', motion, intensity, accentColor())
    topo.setActive(style === 'topo', motion, intensity, accentColor())
    hexPulse.setActive(style === 'hexpulse', motion, intensity, accentColor())
    dotMatrix.setActive(style === 'dotmatrix', motion, intensity, accentColor())
  }

  apply(initialSettings)

  return { apply }
}

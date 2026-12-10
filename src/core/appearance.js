import { createAuroraCursor, createTextStrip } from './background.js'
import { createAsciiBackground } from './asciiBackground.js'
import { createLiquidBackground } from './liquidBackground.js'
import { accentColor, applyPalette, applyTheme, paletteFromHue } from './settings.js'

const RGB_INTERVAL_MS = 120
const RGB_STEP = 1.5

export function createAppearance(initialSettings) {
  const cursor = createAuroraCursor()
  const textStrip = createTextStrip()
  const ascii = createAsciiBackground()
  const liquid = createLiquidBackground()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let rgbTimer = null
  let rgbHue = 0

  function tickRgb() {
    if (document.hidden) return
    rgbHue = (rgbHue + RGB_STEP) % 360
    const palette = paletteFromHue(rgbHue)
    applyPalette(palette, 'rgb')
    ascii.setColor(palette.accent3)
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
    root.setProperty('--glass-blur', `${(glass * 30).toFixed(1)}px`)
    root.setProperty('--glass-alpha', (0.72 - glass * 0.56).toFixed(3))
    root.setProperty('--glass-saturate', (1 + glass * 0.6).toFixed(3))
    root.setProperty('--glass-rgb', `${channel}, ${channel}, ${channel}`)
  }

  function apply(settings) {
    applyGlass(settings)
    document.body.dataset.bg = settings.backgroundStyle
    document.documentElement.style.setProperty('--bg-intensity', String(settings.backgroundIntensity / 100))
    document.body.classList.toggle('bg-static', !settings.backgroundMotion)

    if (settings.rgbMode && !reducedMotion) {
      startRgb()
    } else {
      stopRgb()
      applyTheme(settings.theme, settings.customColor)
      ascii.setColor(accentColor())
    }

    const style = settings.backgroundStyle
    const motion = settings.backgroundMotion
    const intensity = settings.backgroundIntensity / 100

    cursor.setActive(style === 'aurora')
    textStrip.setActive(style === 'aurora' && motion)
    ascii.setActive(style === 'ascii', motion, intensity, accentColor())
    liquid.setActive(style === 'liquid', motion, intensity)
  }

  apply(initialSettings)

  return { apply }
}

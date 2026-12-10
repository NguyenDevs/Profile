import { createAuroraCursor, createTextStrip } from './background.js'
import { createAsciiBackground } from './asciiBackground.js'
import { createLiquidBackground } from './liquidBackground.js'
import { accentColor, applyTheme } from './settings.js'

export function createAppearance(initialSettings) {
  const cursor = createAuroraCursor()
  const textStrip = createTextStrip()
  const ascii = createAsciiBackground()
  const liquid = createLiquidBackground()

  function apply(settings) {
    applyTheme(settings.theme)
    document.body.dataset.bg = settings.backgroundStyle
    document.documentElement.style.setProperty('--bg-intensity', String(settings.backgroundIntensity / 100))
    document.body.classList.toggle('bg-static', !settings.backgroundMotion)

    const style = settings.backgroundStyle
    const motion = settings.backgroundMotion
    const intensity = settings.backgroundIntensity / 100
    const glass = settings.glassStrength / 100
    const root = document.documentElement.style
    root.setProperty('--glass-strength', String(glass))
    root.setProperty('--glass-blur', `${4 + glass * 22}px`)
    root.setProperty('--glass-alpha', String(0.55 - glass * 0.22))

    cursor.setActive(style === 'aurora')
    textStrip.setActive(style === 'aurora' && motion)
    ascii.setActive(style === 'ascii', motion, intensity, accentColor())
    liquid.setActive(style === 'liquid', motion, intensity)
  }

  apply(initialSettings)

  return { apply }
}

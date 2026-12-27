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

const SCENE_FACTORIES = {
  ascii: createAsciiBackground,
  flow: createFlowBackground,
  network: createNetworkBackground,
  grid: createGridBackground,
  stars: createStarsBackground,
  waves: createWavesBackground,
  rain: createRainBackground,
  topo: createTopoBackground,
  hexpulse: createHexPulseBackground,
  dotmatrix: createDotMatrixBackground,
}

export function createAppearance(initialSettings) {
  const cursor = createAuroraCursor()
  const textStrip = createTextStrip()
  const scenes = new Map()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  let rgbTimer = null
  let rgbHue = 0
  let activeStyle = initialSettings.backgroundStyle

  function getScene(style) {
    const factory = SCENE_FACTORIES[style]
    if (!factory) return null
    if (!scenes.has(style)) scenes.set(style, factory())
    return scenes.get(style)
  }

  function setSceneColor(style, color) {
    const scene = scenes.get(style)
    if (scene) scene.setColor(color)
  }

  function tickRgb() {
    if (document.hidden) return
    rgbHue = (rgbHue + RGB_STEP) % 360
    const palette = paletteFromHue(rgbHue)
    applyPalette(palette, 'rgb')
    setSceneColor(activeStyle, palette.accent3)
  }

  function startRgb() {
    if (rgbTimer || reducedMotion.matches) return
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
    document.body.classList.toggle('content-hidden', Boolean(settings.hideContent))
    syncMusicPlayerMode()
    document.documentElement.style.setProperty('--bg-intensity', String(settings.backgroundIntensity / 100))
    document.body.classList.toggle('bg-static', !settings.backgroundMotion)

    if (settings.rgbMode && !reducedMotion.matches) {
      startRgb()
    } else {
      stopRgb()
      applyTheme(settings.theme, settings.customColor)
      const color = accentColor()
      scenes.forEach((_, style) => setSceneColor(style, color))
    }

    const style = settings.backgroundStyle
    const motion = settings.backgroundMotion
    const intensity = settings.backgroundIntensity / 100
    const color = accentColor()

    activeStyle = style
    cursor.setActive(style === 'aurora', motion)
    textStrip.setActive(style === 'aurora' && motion)

    const nextScene = getScene(style)
    scenes.forEach((scene, sceneStyle) => {
      if (sceneStyle !== style) scene.setActive(false, motion, intensity, color)
    })
    if (nextScene) nextScene.setActive(true, motion, intensity, color)
  }

  apply(initialSettings)

  return { apply }
}

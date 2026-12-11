import { pointer, updatePointer } from './pointer.js'

const REDUCE_QUERY = window.matchMedia('(prefers-reduced-motion: reduce)')

function readPaletteInto(palette) {
  const styles = getComputedStyle(document.documentElement)
  palette.accent = styles.getPropertyValue('--accent').trim() || '#a78bfa'
  palette.accent2 = styles.getPropertyValue('--accent2').trim() || '#7c3aed'
  palette.accent3 = styles.getPropertyValue('--accent3').trim() || '#c4b5fd'
  return palette
}

function defaultDprCap() {
  return window.innerWidth <= 768 ? 1.5 : 2
}

export function createBackgroundScene(config) {
  const canvas = document.createElement('canvas')
  canvas.className = config.className
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d', { alpha: true })

  const size = { width: 0, height: 0, dpr: 0 }
  const palette = { accent: '#a78bfa', accent2: '#7c3aed', accent3: '#c4b5fd' }
  const frame = {
    ctx: context,
    width: 0,
    height: 0,
    dpr: 1,
    time: 0,
    dt: 0,
    intensity: 0.6,
    palette,
    pointer,
  }

  const dprCap = typeof config.dprCap === 'function' ? config.dprCap : () => config.dprCap || defaultDprCap()
  const state = config.create ? config.create(frame) : {}

  let active = false
  let motion = true
  let intensity = 0.6
  let initialized = false
  let frameId = 0
  let lastTime = 0
  let listening = false
  let paletteKey = ''

  function applySize() {
    const width = Math.max(1, Math.round(window.innerWidth))
    const height = Math.max(1, Math.round(window.innerHeight))
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap())
    if (width === size.width && height === size.height && dpr === size.dpr) return null
    const info = {
      first: size.width === 0,
      widthChanged: width !== size.width,
      heightChanged: height !== size.height,
      oldWidth: size.width,
      oldHeight: size.height,
      width,
      height,
    }
    size.width = width
    size.height = height
    size.dpr = dpr
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    frame.width = width
    frame.height = height
    frame.dpr = dpr
    return info
  }

  function renderFrame() {
    if (!config.render) return
    config.render(state, frame)
  }

  function isStatic() {
    return !motion || REDUCE_QUERY.matches
  }

  function tick(now) {
    if (!active || document.hidden) {
      frameId = 0
      return
    }
    const elapsed = Math.min(now - lastTime, 50)
    lastTime = now
    frame.dt = elapsed / 1000
    frame.time += frame.dt
    updatePointer(frame.dt)
    if (config.update) config.update(state, frame)
    renderFrame()
    frameId = requestAnimationFrame(tick)
  }

  function startLoop() {
    if (frameId || !active || isStatic()) return
    lastTime = performance.now()
    frameId = requestAnimationFrame(tick)
  }

  function stopLoop() {
    if (frameId) cancelAnimationFrame(frameId)
    frameId = 0
  }

  function onResize() {
    if (!active) return
    const info = applySize()
    if (!info) return
    if (config.resize) config.resize(state, frame, info)
    if (isStatic()) renderFrame()
  }

  function onVisibility() {
    if (!active) return
    if (document.hidden) stopLoop()
    else startLoop()
  }

  function addListeners() {
    if (listening) return
    listening = true
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibility)
  }

  function removeListeners() {
    if (!listening) return
    listening = false
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVisibility)
  }

  function activate() {
    addListeners()
    const info = applySize()
    if (!initialized) {
      if (config.resize) {
        config.resize(state, frame, info || {
          first: true,
          widthChanged: true,
          heightChanged: true,
          oldWidth: 0,
          oldHeight: 0,
          width: size.width,
          height: size.height,
        })
      }
      initialized = true
    } else if (info && config.resize) {
      config.resize(state, frame, info)
    }
    if (config.activate) config.activate(state, frame)
    if (isStatic()) {
      stopLoop()
      renderFrame()
    } else {
      startLoop()
    }
  }

  function deactivate() {
    if (config.deactivate) config.deactivate(state, frame)
    stopLoop()
    removeListeners()
    if (config.clearOnDeactivate !== false) context.clearRect(0, 0, frame.width, frame.height)
  }

  function readPalette() {
    readPaletteInto(palette)
    const key = `${palette.accent}|${palette.accent2}|${palette.accent3}`
    const changed = key !== paletteKey
    paletteKey = key
    return changed
  }

  function setActive(isActive, isMotion, nextIntensity) {
    const wasActive = active
    active = Boolean(isActive)
    motion = isMotion !== false
    intensity = Math.max(0, Math.min(1, nextIntensity ?? 0.6))
    frame.intensity = intensity
    const changed = readPalette()
    canvas.classList.toggle('is-active', active)
    if (active) {
      if (config.onColor && (changed || !wasActive)) config.onColor(state, frame)
      if (!wasActive) {
        activate()
      } else if (isStatic()) {
        stopLoop()
        renderFrame()
      } else {
        startLoop()
      }
    } else if (wasActive) {
      deactivate()
    }
  }

  function setColor() {
    const changed = readPalette()
    if (!changed || !active) return
    if (config.onColor) config.onColor(state, frame)
    if (isStatic()) renderFrame()
  }

  function destroy() {
    active = false
    stopLoop()
    removeListeners()
    canvas.remove()
  }

  return { setActive, setColor, destroy }
}

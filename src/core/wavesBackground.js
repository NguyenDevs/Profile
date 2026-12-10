export function createWavesBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'waves-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5 }
  const palette = { accent: '#a78bfa', accent2: '#7c3aed', accent3: '#c4b5fd' }

  let active = false
  let motion = true
  let intensity = 0.6
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0

  const layers = [
    { base: 0.58, amplitude: 24, frequency: 0.008, speed: 0.55, strength: 0.34, key: 'accent2' },
    { base: 0.68, amplitude: 34, frequency: 0.011, speed: 0.85, strength: 0.26, key: 'accent' },
    { base: 0.8, amplitude: 44, frequency: 0.006, speed: 0.42, strength: 0.2, key: 'accent3' },
    { base: 0.92, amplitude: 56, frequency: 0.014, speed: 1.15, strength: 0.14, key: 'accent' },
  ]

  const motes = Array.from({ length: 16 }, () => ({
    x: Math.random(),
    y: 0.35 + Math.random() * 0.4,
    phase: Math.random() * Math.PI * 2,
    size: 0.8 + Math.random() * 1.6,
  }))

  function readPalette() {
    const styles = getComputedStyle(document.documentElement)
    palette.accent = styles.getPropertyValue('--accent').trim() || palette.accent3
    palette.accent2 = styles.getPropertyValue('--accent2').trim() || palette.accent
    palette.accent3 = styles.getPropertyValue('--accent3').trim() || palette.accent
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function waveY(layer, x, phase, amplitude) {
    return (
      height * layer.base +
      Math.sin(x * layer.frequency + phase) * amplitude +
      Math.sin(x * layer.frequency * 2.3 + phase * 0.7) * amplitude * 0.3
    )
  }

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    const tilt = 0.75 + pointer.x * 0.5

    const sky = context.createRadialGradient(width * 0.5, height * 0.18, 0, width * 0.5, height * 0.18, Math.max(width, height) * 0.6)
    sky.addColorStop(0, palette.accent3)
    sky.addColorStop(1, 'transparent')
    context.globalAlpha = 0.05 + intensity * 0.07
    context.fillStyle = sky
    context.fillRect(0, 0, width, height)
    context.globalAlpha = 1

    layers.forEach((layer, index) => {
      const color = palette[layer.key] || palette.accent3
      const amplitude = layer.amplitude * tilt * (0.35 + intensity * 0.95)
      const phase = elapsed * layer.speed + index * 1.7
      context.beginPath()
      context.moveTo(0, height)
      for (let x = 0; x <= width; x += 8) {
        context.lineTo(x, waveY(layer, x, phase, amplitude))
      }
      context.lineTo(width, height)
      context.closePath()

      const fill = context.createLinearGradient(0, height * layer.base - amplitude, 0, height)
      fill.addColorStop(0, color)
      fill.addColorStop(0.5, color)
      fill.addColorStop(1, 'transparent')
      context.fillStyle = fill
      context.globalAlpha = layer.strength * (0.3 + intensity * 0.7) * 0.62
      context.fill()

      context.strokeStyle = color
      context.globalAlpha = Math.min(0.6, layer.strength * (0.5 + intensity * 0.9))
      context.lineWidth = index > 1 ? 1.3 : 1
      if (index === 2) {
        context.shadowColor = color
        context.shadowBlur = 14
      }
      context.beginPath()
      for (let x = 0; x <= width; x += 8) {
        const y = waveY(layer, x, phase, amplitude)
        if (x === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      }
      context.stroke()
      context.shadowBlur = 0
    })

    context.fillStyle = palette.accent3
    for (const mote of motes) {
      const x = ((mote.x + Math.sin(elapsed * 0.05 + mote.phase) * 0.04) % 1) * width
      const y = (mote.y + Math.cos(elapsed * 0.04 + mote.phase) * 0.03) * height
      context.globalAlpha = (0.12 + intensity * 0.35) * (0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 1.4 + mote.phase), 2))
      context.beginPath()
      context.arc(x, y, mote.size, 0, Math.PI * 2)
      context.fill()
    }

    context.globalAlpha = 1
  }

  function tick(now) {
    if (!active) {
      frame = 0
      return
    }
    frame = requestAnimationFrame(tick)
    if (document.hidden) return
    const delta = Math.min((now - lastTime) / 16.667, 2)
    lastTime = now
    elapsed += delta * 0.016
    draw()
  }

  function cancelLoop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }

  function syncLoop() {
    if (!active) {
      cancelLoop()
      return
    }
    if (!motion || reducedMotion) {
      cancelLoop()
      draw()
      return
    }
    if (!frame) {
      lastTime = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }

  function onPointer(event) {
    pointer.x = event.clientX / window.innerWidth
  }

  function onResize() {
    if (!active) return
    resize()
    syncLoop()
  }

  function onVisibility() {
    if (active && !document.hidden) syncLoop()
  }

  window.addEventListener('mousemove', onPointer)
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', onVisibility)

  return {
    setActive(isActive, isMotion, nextIntensity, nextColor) {
      active = isActive
      motion = isMotion
      intensity = nextIntensity
      if (nextColor) palette.accent3 = nextColor
      readPalette()
      canvas.classList.toggle('is-active', active)
      if (active) {
        resize()
        syncLoop()
      } else {
        cancelLoop()
        context.clearRect(0, 0, width, height)
      }
    },
    setColor(nextColor) {
      palette.accent3 = nextColor
      readPalette()
      if (active && (!motion || reducedMotion)) draw()
    },
  }
}

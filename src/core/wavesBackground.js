export function createWavesBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'waves-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5 }

  let active = false
  let motion = true
  let intensity = 0.6
  let color = '#c4b5fd'
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0

  const layers = [
    { base: 0.6, amplitude: 26, frequency: 0.008, speed: 0.55, strength: 0.34 },
    { base: 0.7, amplitude: 36, frequency: 0.011, speed: 0.85, strength: 0.26 },
    { base: 0.82, amplitude: 46, frequency: 0.006, speed: 0.42, strength: 0.2 },
    { base: 0.94, amplitude: 58, frequency: 0.014, speed: 1.15, strength: 0.14 },
  ]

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

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    const tilt = 0.75 + pointer.x * 0.5
    context.fillStyle = color
    context.strokeStyle = color

    layers.forEach((layer, index) => {
      const amplitude = layer.amplitude * tilt * (0.35 + intensity * 0.95)
      const phase = elapsed * layer.speed + index * 1.7
      const baseline = height * layer.base
      context.beginPath()
      context.moveTo(0, height)
      for (let x = 0; x <= width; x += 8) {
        const y =
          baseline +
          Math.sin(x * layer.frequency + phase) * amplitude +
          Math.sin(x * layer.frequency * 2.3 + phase * 0.7) * amplitude * 0.3
        context.lineTo(x, y)
      }
      context.lineTo(width, height)
      context.closePath()
      context.globalAlpha = layer.strength * (0.32 + intensity * 0.68) * 0.55
      context.fill()
      context.globalAlpha = Math.min(0.55, layer.strength * (0.35 + intensity * 0.8))
      context.beginPath()
      for (let x = 0; x <= width; x += 8) {
        const y =
          baseline +
          Math.sin(x * layer.frequency + phase) * amplitude +
          Math.sin(x * layer.frequency * 2.3 + phase * 0.7) * amplitude * 0.3
        if (x === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      }
      context.stroke()
    })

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
      if (nextColor) color = nextColor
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
      color = nextColor
      if (active && (!motion || reducedMotion)) draw()
    },
  }
}

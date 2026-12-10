export function createTopoBackground() {
  const canvas = document.createElement('canvas')
  canvas.className = 'topo-bg'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointer = { x: 0.5, y: 0.5 }
  const palette = { accent: '#a78bfa', accent3: '#c4b5fd' }

  let active = false
  let motion = true
  let intensity = 0.6
  let width = 0
  let height = 0
  let frame = 0
  let lastTime = 0
  let elapsed = 0
  let field = new Float32Array(0)

  function readPalette() {
    const styles = getComputedStyle(document.documentElement)
    palette.accent = styles.getPropertyValue('--accent').trim() || palette.accent3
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

  function heightAt(x, y, time, pointerX, pointerY) {
    const nx = x * 0.0027
    const ny = y * 0.0032
    const warp = Math.sin(ny * 1.7 + time * 0.13) * 0.75 + Math.cos(nx * 1.35 - time * 0.1) * 0.55
    let value =
      Math.sin(nx * 1.65 + warp + time * 0.17) +
      Math.cos(ny * 2.25 - nx * 0.72 - time * 0.12) * 0.62 +
      Math.sin((nx + ny) * 3.2 + time * 0.24) * 0.38 +
      Math.cos((nx - ny) * 4.8 - time * 0.19) * 0.22
    const dx = x - pointerX
    const dy = y - pointerY
    value += Math.exp(-(dx * dx + dy * dy) / 36000) * 0.75
    return value
  }

  function draw() {
    if (!width || !height) return
    context.clearRect(0, 0, width, height)
    const cell = Math.max(11, Math.round(Math.min(width, height) / 75))
    const columns = Math.ceil(width / cell) + 1
    const rows = Math.ceil(height / cell) + 1
    const size = columns * rows
    if (field.length !== size) field = new Float32Array(size)

    const pointerX = pointer.x * width
    const pointerY = pointer.y * height
    const time = elapsed
    let minValue = Infinity
    let maxValue = -Infinity

    for (let row = 0; row < rows; row += 1) {
      const y = row * cell
      const offset = row * columns
      for (let column = 0; column < columns; column += 1) {
        const value = heightAt(column * cell, y, time, pointerX, pointerY)
        field[offset + column] = value
        if (value < minValue) minValue = value
        if (value > maxValue) maxValue = value
      }
    }

    const levelCount = 13
    const span = maxValue - minValue || 1
    const levels = []
    for (let index = 1; index <= levelCount; index += 1) {
      levels.push(minValue + span * (index / (levelCount + 1)))
    }
    const paths = levels.map(() => new Path2D())

    for (let row = 0; row < rows - 1; row += 1) {
      const y0 = row * cell
      const y1 = y0 + cell
      const rowOffset = row * columns
      for (let column = 0; column < columns - 1; column += 1) {
        const x0 = column * cell
        const x1 = x0 + cell
        const index = rowOffset + column
        const v0 = field[index]
        const v1 = field[index + 1]
        const v2 = field[index + columns + 1]
        const v3 = field[index + columns]
        const low = Math.min(v0, v1, v2, v3)
        const high = Math.max(v0, v1, v2, v3)

        for (let levelIndex = 0; levelIndex < levels.length; levelIndex += 1) {
          const level = levels[levelIndex]
          if (level <= low) continue
          if (level >= high) break
          const caseIndex = (v0 > level ? 1 : 0) | (v1 > level ? 2 : 0) | (v2 > level ? 4 : 0) | (v3 > level ? 8 : 0)
          if (caseIndex === 0 || caseIndex === 15) continue

          const topDen = v1 - v0
          const rightDen = v2 - v1
          const bottomDen = v2 - v3
          const leftDen = v3 - v0
          const topX = x0 + (Math.abs(topDen) < 1e-6 ? 0.5 : (level - v0) / topDen) * cell
          const rightY = y0 + (Math.abs(rightDen) < 1e-6 ? 0.5 : (level - v1) / rightDen) * cell
          const bottomX = x0 + (Math.abs(bottomDen) < 1e-6 ? 0.5 : (level - v3) / bottomDen) * cell
          const leftY = y0 + (Math.abs(leftDen) < 1e-6 ? 0.5 : (level - v0) / leftDen) * cell
          const path = paths[levelIndex]

          switch (caseIndex) {
            case 1:
            case 14:
              path.moveTo(x0, leftY)
              path.lineTo(topX, y0)
              break
            case 2:
            case 13:
              path.moveTo(topX, y0)
              path.lineTo(x1, rightY)
              break
            case 3:
            case 12:
              path.moveTo(x0, leftY)
              path.lineTo(x1, rightY)
              break
            case 4:
            case 11:
              path.moveTo(x1, rightY)
              path.lineTo(bottomX, y1)
              break
            case 6:
            case 9:
              path.moveTo(topX, y0)
              path.lineTo(bottomX, y1)
              break
            case 7:
            case 8:
              path.moveTo(x0, leftY)
              path.lineTo(bottomX, y1)
              break
            case 5:
              path.moveTo(x0, leftY)
              path.lineTo(topX, y0)
              path.moveTo(x1, rightY)
              path.lineTo(bottomX, y1)
              break
            case 10:
              path.moveTo(topX, y0)
              path.lineTo(x1, rightY)
              path.moveTo(bottomX, y1)
              path.lineTo(x0, leftY)
              break
            default:
              break
          }
        }
      }
    }

    const tint = context.createLinearGradient(0, 0, width, height)
    tint.addColorStop(0, palette.accent3)
    tint.addColorStop(0.5, palette.accent)
    tint.addColorStop(1, 'transparent')
    context.globalAlpha = 0.02 + intensity * 0.03
    context.fillStyle = tint
    context.fillRect(0, 0, width, height)

    for (let levelIndex = 0; levelIndex < paths.length; levelIndex += 1) {
      const isIndex = levelIndex % 3 === 0
      context.strokeStyle = isIndex ? palette.accent3 : palette.accent
      context.globalAlpha = (isIndex ? 0.3 : 0.14) * (0.4 + intensity * 0.9)
      context.lineWidth = isIndex ? 1.15 : 0.7
      context.stroke(paths[levelIndex])
    }

    context.globalAlpha = 1
    const vignette = context.createRadialGradient(width / 2, height * 0.48, Math.min(width, height) * 0.3, width / 2, height * 0.48, Math.max(width, height) * 0.82)
    vignette.addColorStop(0, 'transparent')
    vignette.addColorStop(1, 'rgba(4, 4, 8, 0.55)')
    context.fillStyle = vignette
    context.fillRect(0, 0, width, height)
  }

  function tick(now) {
    if (!active) {
      frame = 0
      return
    }
    frame = requestAnimationFrame(tick)
    if (document.hidden) return
    if (now - lastTime < 40) return
    const delta = Math.min((now - lastTime) / 16.667, 3)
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
      lastTime = 0
      frame = requestAnimationFrame(tick)
    }
  }

  function onPointer(event) {
    pointer.x = event.clientX / window.innerWidth
    pointer.y = event.clientY / window.innerHeight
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

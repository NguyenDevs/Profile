function hash2(x, y) {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  value ^= value >>> 16
  return (value >>> 0) / 2147483648 - 1
}

function fade(value) {
  return value * value * (3 - 2 * value)
}

export function noise2(x, y) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = fade(x - xi)
  const yf = fade(y - yi)
  const a = hash2(xi, yi)
  const b = hash2(xi + 1, yi)
  const c = hash2(xi, yi + 1)
  const d = hash2(xi + 1, yi + 1)
  const top = a + (b - a) * xf
  const bottom = c + (d - c) * xf
  return top + (bottom - top) * yf
}

export function fbm(x, y, octaves = 3) {
  let value = 0
  let amplitude = 0.5
  let frequency = 1
  for (let octave = 0; octave < octaves; octave += 1) {
    value += noise2(x * frequency, y * frequency) * amplitude
    frequency *= 2.03
    amplitude *= 0.5
  }
  return value
}

const TILE_SIZE = 256
let tile = null

export function getNoiseTile() {
  if (tile) return tile
  const data = new Float32Array(TILE_SIZE * TILE_SIZE)
  for (let y = 0; y < TILE_SIZE; y += 1) {
    const base = y * TILE_SIZE
    for (let x = 0; x < TILE_SIZE; x += 1) {
      data[base + x] = fbm(x * 0.04, y * 0.04, 3)
    }
  }
  tile = { data, size: TILE_SIZE }
  return tile
}

export function sampleNoiseTile(source, x, y) {
  const size = source.size
  const data = source.data
  const wrappedX = ((x % size) + size) % size
  const wrappedY = ((y % size) + size) % size
  const x0 = Math.floor(wrappedX)
  const y0 = Math.floor(wrappedY)
  const x1 = (x0 + 1) % size
  const y1 = (y0 + 1) % size
  const tx = wrappedX - x0
  const ty = wrappedY - y0
  const topLeft = data[y0 * size + x0]
  const topRight = data[y0 * size + x1]
  const bottomLeft = data[y1 * size + x0]
  const bottomRight = data[y1 * size + x1]
  const top = topLeft + (topRight - topLeft) * tx
  const bottom = bottomLeft + (bottomRight - bottomLeft) * tx
  return top + (bottom - top) * ty
}

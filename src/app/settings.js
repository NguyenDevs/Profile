import { BACKGROUND_STYLES, DEFAULT_SETTINGS, SETTINGS_COOKIE, THEMES } from '../config/settings.js'

const STYLE_VALUES = new Set(BACKGROUND_STYLES.map((style) => style.value))
const HEX_COLOR = /^#[0-9a-f]{6}$/i

function readCookie(name) {
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`))
  return match ? match.slice(name.length + 1) : null
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function boundedNumber(value, fallback) {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return clamp(num, 0, 100)
}

function sanitizeSettings(input) {
  const source = input && typeof input === 'object' ? input : {}
  const theme = source.theme === 'custom' || Object.prototype.hasOwnProperty.call(THEMES, source.theme)
    ? source.theme
    : DEFAULT_SETTINGS.theme
  return {
    theme,
    customColor: HEX_COLOR.test(source.customColor) ? source.customColor.toLowerCase() : DEFAULT_SETTINGS.customColor,
    rgbMode: typeof source.rgbMode === 'boolean' ? source.rgbMode : DEFAULT_SETTINGS.rgbMode,
    backgroundStyle: STYLE_VALUES.has(source.backgroundStyle) ? source.backgroundStyle : DEFAULT_SETTINGS.backgroundStyle,
    backgroundMotion: typeof source.backgroundMotion === 'boolean' ? source.backgroundMotion : DEFAULT_SETTINGS.backgroundMotion,
    backgroundIntensity: boundedNumber(source.backgroundIntensity, DEFAULT_SETTINGS.backgroundIntensity),
    glassStrength: boundedNumber(source.glassStrength, DEFAULT_SETTINGS.glassStrength),
    glassTint: boundedNumber(source.glassTint, DEFAULT_SETTINGS.glassTint),
    hideContent: typeof source.hideContent === 'boolean' ? source.hideContent : DEFAULT_SETTINGS.hideContent,
  }
}

export function loadSettings() {
  const raw = readCookie(SETTINGS_COOKIE)
  if (!raw) return { ...DEFAULT_SETTINGS }
  try {
    return sanitizeSettings(JSON.parse(decodeURIComponent(raw)))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings) {
  const value = encodeURIComponent(JSON.stringify(sanitizeSettings(settings)))
  const secure = window.location.protocol === 'https:' ? ' Secure;' : ''
  document.cookie = `${SETTINGS_COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax;${secure}`
}

export function hexToRgb(hex) {
  const safe = HEX_COLOR.test(hex) ? hex : DEFAULT_SETTINGS.customColor
  const normalized = safe.replace('#', '')
  const full = normalized.length === 3 ? normalized.split('').map((char) => char + char).join('') : normalized
  const value = parseInt(full, 16)
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

function rgbToHsl(r, g, b) {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2
  const delta = max - min
  let hue = 0
  let saturation = 0
  if (delta > 0) {
    saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
    if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0)
    else if (max === green) hue = (blue - red) / delta + 2
    else hue = (red - green) / delta + 4
    hue *= 60
  }
  return { h: hue, s: saturation, l: lightness }
}

function hslToRgb(hue, saturation, lightness) {
  const h = ((hue % 360) + 360) % 360
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = lightness - c / 2
  let rgb
  if (h < 60) rgb = { r: c, g: x, b: 0 }
  else if (h < 120) rgb = { r: x, g: c, b: 0 }
  else if (h < 180) rgb = { r: 0, g: c, b: x }
  else if (h < 240) rgb = { r: 0, g: x, b: c }
  else if (h < 300) rgb = { r: x, g: 0, b: c }
  else rgb = { r: c, g: 0, b: x }
  return {
    r: Math.round((rgb.r + m) * 255),
    g: Math.round((rgb.g + m) * 255),
    b: Math.round((rgb.b + m) * 255),
  }
}

function toHex({ r, g, b }) {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

function toTriplet({ r, g, b }) {
  return `${r},${g},${b}`
}

export function paletteFromHex(hex) {
  const safe = HEX_COLOR.test(hex) ? hex : DEFAULT_SETTINGS.customColor
  const rgb = hexToRgb(safe)
  const { h, s, l } = rgbToHsl(rgb.r, rgb.g, rgb.b)
  return {
    label: 'Custom',
    accent: safe,
    accent2: toHex(hslToRgb(h, clamp(s, 0.5, 0.9), clamp(l * 0.55, 0.25, 0.5))),
    accent3: toHex(hslToRgb(h, clamp(s * 0.7, 0.4, 0.85), clamp(l + 0.22, 0.6, 0.88))),
    borderHover: `rgba(${toTriplet(rgb)}, 0.55)`,
    colors: [
      hslToRgb(h, clamp(s * 0.8, 0.4, 0.9), 0.35),
      hslToRgb(h + 12, clamp(s * 0.75, 0.4, 0.9), 0.3),
      hslToRgb(h - 18, clamp(s * 0.7, 0.35, 0.85), 0.25),
      hslToRgb(h + 28, clamp(s * 0.8, 0.4, 0.9), 0.4),
      hslToRgb(h - 30, clamp(s * 0.6, 0.3, 0.8), 0.22),
      hslToRgb(h + 8, clamp(s * 0.8, 0.4, 0.9), 0.38),
    ].map(toTriplet),
  }
}

export function paletteFromHue(hue) {
  return paletteFromHex(toHex(hslToRgb(hue, 0.7, 0.66)))
}

export function applyPalette(palette, themeName) {
  const root = document.documentElement.style
  root.setProperty('--accent', palette.accent)
  root.setProperty('--accent2', palette.accent2)
  root.setProperty('--accent3', palette.accent3)
  root.setProperty('--border-hover', palette.borderHover)
  const variables = ['--color1', '--color2', '--color3', '--color4', '--color5', '--color-interactive']
  variables.forEach((name, index) => root.setProperty(name, palette.colors[index]))
  document.documentElement.dataset.theme = themeName
  return palette
}

export function applyTheme(themeName, customColor) {
  if (themeName === 'custom' && customColor) return applyPalette(paletteFromHex(customColor), 'custom')
  return applyPalette(THEMES[themeName] ?? THEMES[DEFAULT_SETTINGS.theme], themeName)
}

export function accentColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--accent3').trim()
}

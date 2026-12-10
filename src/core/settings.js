import { DEFAULT_SETTINGS, SETTINGS_COOKIE, THEMES } from '../config/settings.js'

function readCookie(name) {
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`))
  return match ? match.slice(name.length + 1) : null
}

export function loadSettings() {
  const raw = readCookie(SETTINGS_COOKIE)
  if (!raw) return { ...DEFAULT_SETTINGS }
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(decodeURIComponent(raw)) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings) {
  const value = encodeURIComponent(JSON.stringify(settings))
  document.cookie = `${SETTINGS_COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`
}

export function applyTheme(theme) {
  const palette = THEMES[theme] ?? THEMES[DEFAULT_SETTINGS.theme]
  const root = document.documentElement.style
  root.setProperty('--accent', palette.accent)
  root.setProperty('--accent2', palette.accent2)
  root.setProperty('--accent3', palette.accent3)
  root.setProperty('--border-hover', palette.borderHover)
  const variables = ['--color1', '--color2', '--color3', '--color4', '--color5', '--color-interactive']
  variables.forEach((name, index) => root.setProperty(name, palette.colors[index]))
  document.documentElement.dataset.theme = theme
  return palette
}

export function accentColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--accent3').trim()
}

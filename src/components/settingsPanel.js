import { BACKGROUND_STYLES, THEME_ORDER, THEMES } from '../config/settings.js'

const GEAR_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'

function styleOptions(selected) {
  return BACKGROUND_STYLES.map(
    (style) => `<option value="${style.value}"${style.value === selected ? ' selected' : ''}>${style.label}</option>`,
  ).join('')
}

function themeSwatches(selected) {
  return THEME_ORDER.map(
    (key) =>
      `<button type="button" class="theme-swatch${key === selected ? ' active' : ''}" data-theme="${key}" title="${THEMES[key].label}" aria-label="${THEMES[key].label}" style="--swatch:${THEMES[key].accent}"></button>`,
  ).join('')
}

function panelMarkup(settings) {
  return `
    <div class="settings-header">
      <span class="settings-title">Appearance</span>
      <button type="button" class="settings-close" aria-label="Close settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <label class="settings-field">
      <span>Background</span>
      <select data-setting="backgroundStyle">${styleOptions(settings.backgroundStyle)}</select>
    </label>
    <div class="settings-field">
      <div class="settings-row">
        <span>Motion</span>
        <label class="settings-switch">
          <input type="checkbox" data-setting="backgroundMotion"${settings.backgroundMotion ? ' checked' : ''}>
          <span class="settings-switch-track"><span class="settings-switch-thumb"></span></span>
        </label>
      </div>
    </div>
    <label class="settings-field">
      <div class="settings-row">
        <span>Intensity</span>
        <output data-intensity-output>${settings.backgroundIntensity}%</output>
      </div>
      <input type="range" min="0" max="100" step="5" value="${settings.backgroundIntensity}" data-setting="backgroundIntensity">
    </label>
    <label class="settings-field">
      <div class="settings-row">
        <span>Glass</span>
        <output data-glass-output>${settings.glassStrength}%</output>
      </div>
      <input type="range" min="0" max="100" step="5" value="${settings.glassStrength}" data-setting="glassStrength">
    </label>
    <label class="settings-field">
      <div class="settings-row">
        <span>Glass color</span>
        <output data-glass-color-output>${settings.glassTint}%</output>
      </div>
      <input type="range" min="0" max="100" step="5" value="${settings.glassTint}" data-setting="glassTint">
    </label>
    <div class="settings-field">
      <span>Color theme</span>
      <div class="theme-swatches">
        ${themeSwatches(settings.theme)}
        <input type="color" class="theme-color-input${settings.theme === 'custom' ? ' active' : ''}" data-setting="customColor" value="${settings.customColor || '#a78bfa'}" title="Custom color" aria-label="Custom color">
      </div>
    </div>
    <div class="settings-field">
      <div class="settings-row">
        <span>RGB mode</span>
        <label class="settings-switch">
          <input type="checkbox" data-setting="rgbMode"${settings.rgbMode ? ' checked' : ''}>
          <span class="settings-switch-track"><span class="settings-switch-thumb"></span></span>
        </label>
      </div>
    </div>
  `
}

export function initSettingsPanel({ settings, onChange }) {
  const root = document.createElement('div')
  root.className = 'settings-ui'
  root.innerHTML = `
    <button type="button" class="settings-toggle" aria-label="Appearance settings" aria-expanded="false" title="Appearance">${GEAR_ICON}</button>
    <div class="settings-panel" role="dialog" aria-label="Appearance settings">${panelMarkup(settings)}</div>
  `
  document.body.appendChild(root)

  const toggle = root.querySelector('.settings-toggle')
  const panel = root.querySelector('.settings-panel')
  const closeButton = root.querySelector('.settings-close')
  const styleSelect = root.querySelector('[data-setting="backgroundStyle"]')
  const motionInput = root.querySelector('[data-setting="backgroundMotion"]')
  const intensityInput = root.querySelector('[data-setting="backgroundIntensity"]')
  const intensityOutput = root.querySelector('[data-intensity-output]')
  const glassInput = root.querySelector('[data-setting="glassStrength"]')
  const glassOutput = root.querySelector('[data-glass-output]')
  const glassTintInput = root.querySelector('[data-setting="glassTint"]')
  const glassTintOutput = root.querySelector('[data-glass-color-output]')
  const customColorInput = root.querySelector('[data-setting="customColor"]')
  const rgbInput = root.querySelector('[data-setting="rgbMode"]')
  const swatches = Array.from(root.querySelectorAll('.theme-swatch'))

  const next = { ...settings }

  function commit(persist) {
    onChange({ ...next }, persist)
  }

  function setOpen(open) {
    root.classList.toggle('is-open', open)
    toggle.setAttribute('aria-expanded', String(open))
    panel.setAttribute('aria-hidden', String(!open))
  }

  toggle.addEventListener('click', () => {
    setOpen(!root.classList.contains('is-open'))
  })

  closeButton.addEventListener('click', () => setOpen(false))

  document.addEventListener('click', (event) => {
    if (!root.contains(event.target)) setOpen(false)
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false)
  })

  styleSelect.addEventListener('change', () => {
    next.backgroundStyle = styleSelect.value
    commit(true)
  })

  motionInput.addEventListener('change', () => {
    next.backgroundMotion = motionInput.checked
    commit(true)
  })

  intensityInput.addEventListener('input', () => {
    next.backgroundIntensity = Number(intensityInput.value)
    intensityOutput.textContent = `${intensityInput.value}%`
    commit(false)
  })

  intensityInput.addEventListener('change', () => {
    next.backgroundIntensity = Number(intensityInput.value)
    commit(true)
  })

  glassInput.addEventListener('input', () => {
    next.glassStrength = Number(glassInput.value)
    glassOutput.textContent = `${glassInput.value}%`
    commit(false)
  })

  glassInput.addEventListener('change', () => {
    next.glassStrength = Number(glassInput.value)
    commit(true)
  })

  glassTintInput.addEventListener('input', () => {
    next.glassTint = Number(glassTintInput.value)
    glassTintOutput.textContent = `${glassTintInput.value}%`
    commit(false)
  })

  glassTintInput.addEventListener('change', () => {
    next.glassTint = Number(glassTintInput.value)
    commit(true)
  })

  customColorInput.addEventListener('input', () => {
    next.customColor = customColorInput.value
    next.theme = 'custom'
    swatches.forEach((item) => item.classList.remove('active'))
    customColorInput.classList.add('active')
    commit(false)
  })

  customColorInput.addEventListener('change', () => {
    next.customColor = customColorInput.value
    next.theme = 'custom'
    commit(true)
  })

  rgbInput.addEventListener('change', () => {
    next.rgbMode = rgbInput.checked
    commit(true)
  })

  swatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      next.theme = swatch.dataset.theme
      swatches.forEach((item) => item.classList.toggle('active', item === swatch))
      customColorInput.classList.remove('active')
      commit(true)
    })
  })
}

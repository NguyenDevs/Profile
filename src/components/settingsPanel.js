import { BACKGROUND_STYLES, THEME_ORDER, THEMES } from '../config/settings.js'

const GEAR_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'

function backgroundDropdown(selected) {
  const current = BACKGROUND_STYLES.find((style) => style.value === selected) ?? BACKGROUND_STYLES[0]
  const options = BACKGROUND_STYLES.map(
    (style) =>
      `<button type="button" class="settings-dropdown-option${style.value === selected ? ' active' : ''}" role="option" aria-selected="${style.value === selected}" data-value="${style.value}">${style.label}</button>`,
  ).join('')
  return `
    <div class="settings-dropdown">
      <button type="button" class="settings-dropdown-toggle" aria-haspopup="listbox" aria-expanded="false">
        <span data-dropdown-label>${current.label}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="settings-dropdown-menu" role="listbox" aria-label="Background style">${options}</div>
    </div>
  `
}

function themeSwatches(selected) {
  return THEME_ORDER.map(
    (key) =>
      `<button type="button" class="theme-swatch${key === selected ? ' active' : ''}" data-theme="${key}" title="${THEMES[key].label}" aria-label="${THEMES[key].label}" style="--swatch:${THEMES[key].accent}"></button>`,
  ).join('')
}

function panelMarkup(settings) {
  return `
    <div class="settings-field">
      <span>Background</span>
      ${backgroundDropdown(settings.backgroundStyle)}
    </div>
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
        <input type="color" class="theme-color-input${settings.theme === 'custom' ? ' active' : ''}" data-setting="customColor" value="#a78bfa" title="Custom color" aria-label="Custom color">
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
    <div class="settings-field">
      <div class="settings-row">
        <span>Hide content</span>
        <label class="settings-switch">
          <input type="checkbox" data-setting="hideContent"${settings.hideContent ? ' checked' : ''}>
          <span class="settings-switch-track"><span class="settings-switch-thumb"></span></span>
        </label>
      </div>
    </div>
  `
}

function bindSettingsControls(root, next, commit) {
  const dropdown = root.querySelector('.settings-dropdown')
  const dropdownToggle = root.querySelector('.settings-dropdown-toggle')
  const dropdownLabel = root.querySelector('[data-dropdown-label]')
  const dropdownOptions = Array.from(root.querySelectorAll('.settings-dropdown-option'))
  const motionInput = root.querySelector('[data-setting="backgroundMotion"]')
  const intensityInput = root.querySelector('[data-setting="backgroundIntensity"]')
  const intensityOutput = root.querySelector('[data-intensity-output]')
  const glassInput = root.querySelector('[data-setting="glassStrength"]')
  const glassOutput = root.querySelector('[data-glass-output]')
  const glassTintInput = root.querySelector('[data-setting="glassTint"]')
  const glassTintOutput = root.querySelector('[data-glass-color-output]')
  const customColorInput = root.querySelector('[data-setting="customColor"]')
  const rgbInput = root.querySelector('[data-setting="rgbMode"]')
  const hideInput = root.querySelector('[data-setting="hideContent"]')
  const swatches = Array.from(root.querySelectorAll('.theme-swatch'))

  customColorInput.value = /^#[0-9a-f]{6}$/i.test(next.customColor || '') ? next.customColor : '#a78bfa'

  function setDropdownOpen(open) {
    dropdown.classList.toggle('is-open', open)
    dropdownToggle.setAttribute('aria-expanded', String(open))
  }

  dropdownToggle.addEventListener('click', (event) => {
    event.stopPropagation()
    setDropdownOpen(!dropdown.classList.contains('is-open'))
  })

  dropdownOptions.forEach((option) => {
    option.addEventListener('click', (event) => {
      event.stopPropagation()
      next.backgroundStyle = option.dataset.value
      dropdownLabel.textContent = option.textContent
      dropdownOptions.forEach((item) => {
        const active = item === option
        item.classList.toggle('active', active)
        item.setAttribute('aria-selected', String(active))
      })
      setDropdownOpen(false)
      commit(true)
    })
  })

  document.addEventListener('click', (event) => {
    if (!dropdown.contains(event.target)) setDropdownOpen(false)
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setDropdownOpen(false)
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

  hideInput.addEventListener('change', () => {
    next.hideContent = hideInput.checked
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

  return { closeDropdown: () => setDropdownOpen(false) }
}

export function initSettingsPanel({ settings, onChange }) {
  const root = document.createElement('div')
  root.className = 'settings-ui'
  root.innerHTML = `
    <div class="settings-bar">
      <button type="button" class="settings-toggle" aria-label="Appearance settings" aria-expanded="false" title="Appearance">${GEAR_ICON}</button>
      <span class="settings-title">Appearance</span>
      <button type="button" class="settings-close" aria-label="Close settings">${CLOSE_ICON}</button>
    </div>
    <div class="settings-panel" role="dialog" aria-label="Appearance settings" aria-hidden="true">
      <div class="settings-panel-inner">${panelMarkup(settings)}</div>
    </div>
  `
  document.body.appendChild(root)

  const toggle = root.querySelector('.settings-toggle')
  const panel = root.querySelector('.settings-panel')
  const closeButton = root.querySelector('.settings-close')
  const next = { ...settings }

  function commit(persist) {
    onChange({ ...next }, persist)
  }

  const controls = bindSettingsControls(root, next, commit)

  panel.inert = true

  function setOpen(open) {
    root.classList.toggle('is-open', open)
    document.body.classList.toggle('settings-open', open)
    toggle.setAttribute('aria-expanded', String(open))
    panel.setAttribute('aria-hidden', String(!open))
    panel.inert = !open
    if (!open) controls.closeDropdown()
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
}

function syncModalLock() {
  const anyOpen = Boolean(document.querySelector('.mobile-playlist-modal.active'))
  document.body.classList.toggle('modal-is-open', anyOpen)
  document.body.style.overflow = anyOpen ? 'hidden' : ''
}

export function initMobileSettingsPanel({ settings, onChange }) {
  const navItems = document.querySelector('#bottom-nav .nav-items')
  if (!navItems) return

  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.id = 'mobile-settings-toggle'
  toggle.className = 'nav-item nav-settings'
  toggle.setAttribute('aria-label', 'Appearance settings')
  toggle.setAttribute('aria-expanded', 'false')
  toggle.innerHTML = GEAR_ICON
  navItems.appendChild(toggle)

  const root = document.createElement('div')
  root.className = 'mobile-playlist-modal settings-modal'
  root.id = 'mobile-settings-modal'
  root.setAttribute('aria-hidden', 'true')
  root.innerHTML = `
    <div class="modal-overlay" data-settings-overlay></div>
    <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="mobile-settings-title">
      <div class="modal-header">
        <div class="modal-header-info">
          ${GEAR_ICON}
          <h3 id="mobile-settings-title">Appearance</h3>
        </div>
        <button type="button" class="modal-close" data-settings-close aria-label="Close settings">${CLOSE_ICON}</button>
      </div>
      <div class="modal-body settings-modal-body">
        <div class="settings-panel-inner">${panelMarkup(settings)}</div>
      </div>
    </div>
  `
  document.body.appendChild(root)
  root.inert = true

  const overlay = root.querySelector('[data-settings-overlay]')
  const closeButton = root.querySelector('[data-settings-close]')
  const nav = document.getElementById('bottom-nav')
  const next = { ...settings }

  function commit(persist) {
    onChange({ ...next }, persist)
  }

  const controls = bindSettingsControls(root, next, commit)

  function setOpen(open) {
    root.classList.toggle('active', open)
    root.setAttribute('aria-hidden', String(!open))
    root.inert = !open
    toggle.setAttribute('aria-expanded', String(open))
    if (open) nav?.classList.remove('expanded')
    else controls.closeDropdown()
    syncModalLock()
  }

  toggle.addEventListener('click', (event) => {
    event.stopPropagation()
    setOpen(!root.classList.contains('active'))
  })

  overlay.addEventListener('click', () => setOpen(false))
  closeButton.addEventListener('click', () => setOpen(false))

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false)
  })
}

const PROPERTY_MAP = {
  dirlight_intensity: 'dirLightIntensity',
  filllight_intensity: 'fillLightIntensity',
  pointlight_intensity: 'pointLightIntensity',
  corespeed: 'speed',
  corezoom: 'zoom',
  coreoffsetx: 'offsetX',
  coreoffsety: 'offsetY',
  ringamount: 'ringAmount',
  ringspacing: 'ringSpacing',
  particleamount: 'particleAmount',
  particlesize: 'particleSize',
  debrisamount: 'debrisAmount',
  debrissize: 'debrisSize',
  glowsize: 'glowSize',
  glowintensity: 'glowIntensity',
  endsky_hole_size: 'endskyHoleSize',
  endsky_zoom: 'endskyZoom',
  endsky_iterations: 'endskyIterations',
  backgroundspeed: 'backgroundSpeed',
  musicenable: 'musicEnable',
  musicsensitive: 'musicSensitive',
  musicstyle: 'musicStyle',
}

window.__coreBlockConfig = Object.assign(
  { musicEnable: true, musicSensitive: 50, musicStyle: 'tectonic' },
  window.__coreBlockConfig || {},
)

function applyProperties(properties) {
  const target = window.wallpaperConfig || window.__coreBlockConfig
  if (!target || !properties) return
  for (const [propertyKey, configKey] of Object.entries(PROPERTY_MAP)) {
    const property = properties[propertyKey]
    if (property && property.value !== undefined) target[configKey] = property.value
  }
}

window.wallpaperPropertyListener = {
  applyUserProperties: applyProperties,
}

window.wallpaperRegisterAudioListener = function (audioData) {
  window._wallpaperAudioData = audioData
}

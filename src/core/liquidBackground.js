export function createLiquidBackground() {
  const container = document.createElement('div')
  container.className = 'liquid-bg'
  container.setAttribute('aria-hidden', 'true')
  for (let index = 1; index <= 5; index += 1) {
    const blob = document.createElement('span')
    blob.className = `liquid-blob liquid-blob--${index}`
    container.appendChild(blob)
  }
  document.body.appendChild(container)

  return {
    setActive(isActive, motion, intensity) {
      container.classList.toggle('is-active', isActive)
      container.classList.toggle('is-static', !motion)
      container.style.setProperty('--liquid-intensity', String(intensity))
    },
  }
}

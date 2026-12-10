import { MOBILE_BREAKPOINT } from '../config/site.js'

export function initProjectSlider() {
  const grid = document.querySelector('.projects-grid')
  const prevBtn = document.getElementById('project-prev')
  const nextBtn = document.getElementById('project-next')
  const dotsContainer = document.getElementById('project-dots')

  if (!grid || !prevBtn || !nextBtn || !dotsContainer || window.innerWidth > MOBILE_BREAKPOINT) return
  if (grid.children.length === 0) return

  const cards = Array.from(grid.children)
  const dots = Array.from(dotsContainer.children)
  let currentIndex = 0

  function updateSlider(index) {
    const nextIndex = Math.min(Math.max(index, 0), cards.length - 1)
    currentIndex = nextIndex

    grid.scrollTo({ left: currentIndex * window.innerWidth, behavior: 'smooth' })

    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentIndex)
    })

    const atStart = currentIndex === 0
    const atEnd = currentIndex === cards.length - 1
    prevBtn.style.opacity = atStart ? '0.3' : '1'
    prevBtn.style.pointerEvents = atStart ? 'none' : 'auto'
    nextBtn.style.opacity = atEnd ? '0.3' : '1'
    nextBtn.style.pointerEvents = atEnd ? 'none' : 'auto'
  }

  prevBtn.addEventListener('click', () => {
    updateSlider(currentIndex - 1)
  })

  nextBtn.addEventListener('click', () => {
    updateSlider(currentIndex + 1)
  })

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      updateSlider(i)
    })
  })

  let resizeTimer
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      if (window.innerWidth <= MOBILE_BREAKPOINT) {
        grid.scrollTo({ left: currentIndex * window.innerWidth })
      }
    }, 250)
  })

  updateSlider(0)
}

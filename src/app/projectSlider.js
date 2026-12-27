import { MOBILE_BREAKPOINT } from '../config/site.js'

let cleanup = null

function isMobileViewport() {
  return window.innerWidth <= MOBILE_BREAKPOINT
}

export function initProjectSlider() {
  if (cleanup) cleanup()
  cleanup = null

  const grid = document.querySelector('.projects-grid')
  const prevBtn = document.getElementById('project-prev')
  const nextBtn = document.getElementById('project-next')
  const dotsContainer = document.getElementById('project-dots')
  if (!grid || !prevBtn || !nextBtn || !dotsContainer) return

  const cards = Array.from(grid.children)
  const dots = Array.from(dotsContainer.children)
  let currentIndex = 0

  function setActive(index) {
    currentIndex = Math.min(Math.max(index, 0), cards.length - 1)
    dots.forEach((dot, i) => {
      const active = i === currentIndex
      dot.classList.toggle('active', active)
      dot.setAttribute('aria-current', String(active))
    })
    const atStart = currentIndex === 0
    const atEnd = currentIndex === cards.length - 1
    prevBtn.disabled = atStart
    nextBtn.disabled = atEnd
    prevBtn.style.opacity = atStart ? '0.3' : '1'
    nextBtn.style.opacity = atEnd ? '0.3' : '1'
  }

  function scrollToIndex(index, smooth = true) {
    const target = Math.min(Math.max(index, 0), cards.length - 1)
    setActive(target)
    if (isMobileViewport()) {
      grid.scrollTo({ left: target * grid.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
    }
  }

  function onPrev() {
    scrollToIndex(currentIndex - 1)
  }

  function onNext() {
    scrollToIndex(currentIndex + 1)
  }

  function onDotClick(event) {
    const index = dots.indexOf(event.currentTarget)
    if (index >= 0) scrollToIndex(index)
  }

  let scrollTimer = 0
  function onScroll() {
    if (!isMobileViewport()) return
    clearTimeout(scrollTimer)
    scrollTimer = setTimeout(() => {
      const width = grid.clientWidth || 1
      const index = Math.round(grid.scrollLeft / width)
      setActive(index)
    }, 80)
  }

  let resizeTimer = 0
  function onResize() {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      if (isMobileViewport()) {
        grid.scrollTo({ left: currentIndex * grid.clientWidth })
      }
    }, 200)
  }

  prevBtn.addEventListener('click', onPrev)
  nextBtn.addEventListener('click', onNext)
  dots.forEach((dot) => dot.addEventListener('click', onDotClick))
  grid.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)

  cleanup = () => {
    clearTimeout(scrollTimer)
    clearTimeout(resizeTimer)
    prevBtn.removeEventListener('click', onPrev)
    nextBtn.removeEventListener('click', onNext)
    dots.forEach((dot) => dot.removeEventListener('click', onDotClick))
    grid.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
  }

  setActive(0)
}

export function syncMusicPlayerMode() {
  const player = document.getElementById('mobile-music-player')
  if (!player) return
  const isMini = document.body.classList.contains('content-hidden') ||
    Boolean(document.querySelector('.projects-container, .coming-soon'))
  player.classList.toggle('mini-player-mode', isMini)
}

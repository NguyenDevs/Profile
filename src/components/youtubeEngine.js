let apiPromise = null

function loadIframeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT)
  if (apiPromise) return apiPromise
  apiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev()
      resolve(window.YT)
    }
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(tag)
  })
  return apiPromise
}

export function parseYouTubeUrl(input) {
  if (!input) return null
  const value = String(input).trim()
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/(?:shorts|embed|v|live)\/([a-zA-Z0-9_-]{11})/,
  ]
  for (const pattern of patterns) {
    const match = value.match(pattern)
    if (match) return match[1]
  }
  return null
}

export class YouTubeMedia extends EventTarget {
  constructor() {
    super()
    this._id = null
    this._volume = 0.5
    this._pendingPlay = false
    this._playWaiters = new Set()
    this._timer = 0
    this._duration = 0
    this._current = 0
    this._paused = true
    this._player = null
    this._ready = false
    this._creating = null
    this.error = null

    this._host = document.createElement('div')
    this._host.setAttribute('aria-hidden', 'true')
    this._host.style.cssText =
      'position:fixed;top:-9999px;left:-9999px;width:2px;height:2px;opacity:0;pointer-events:none;overflow:hidden;'
    document.body.appendChild(this._host)
  }

  _emit(type) {
    this.dispatchEvent(new Event(type))
  }

  _settlePlay(result) {
    const waiters = Array.from(this._playWaiters)
    this._playWaiters.clear()
    waiters.forEach((finish) => finish(result))
  }

  _startTimer() {
    if (this._timer) return
    this._timer = setInterval(() => {
      if (document.hidden || !this._player || typeof this._player.getCurrentTime !== 'function') return
      this._current = this._player.getCurrentTime() || 0
      this._duration = this._player.getDuration() || 0
      this._emit('timeupdate')
    }, 500)
  }

  _stopTimer() {
    if (!this._timer) return
    clearInterval(this._timer)
    this._timer = 0
  }

  _ensurePlayer() {
    if (this._player && this._ready) return Promise.resolve(this._player)
    if (this._creating) return this._creating

    this._creating = loadIframeApi().then(
      () =>
        new Promise((resolve) => {
          this._player = new window.YT.Player(this._host, {
            width: 2,
            height: 2,
            playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0 },
            events: {
              onReady: () => {
                this._ready = true
                this._player.setVolume(Math.round(this._volume * 100))
                try {
                  this._player.setPlaybackQualityRange('tiny', 'tiny')
                } catch {
                  // quality API unavailable
                }
                this._emit('loadedmetadata')
                resolve(this._player)
              },
              onStateChange: (event) => {
                const state = window.YT.PlayerState
                if (event.data === state.ENDED) {
                  this._paused = true
                  this._stopTimer()
                  this._emit('ended')
                } else if (event.data === state.PLAYING) {
                  this._paused = false
                  this._startTimer()
                  this._emit('play')
                  this._settlePlay(true)
                } else if (event.data === state.PAUSED) {
                  this._paused = true
                  this._stopTimer()
                  this._emit('pause')
                }
              },
              onError: () => {
                this.error = true
                this._paused = true
                this._pendingPlay = false
                this._stopTimer()
                this._emit('pause')
                this._emit('error')
                this._settlePlay(false)
              },
            },
          })
        }),
    )
    return this._creating
  }

  get src() {
    return this._id ? `yt:${this._id}` : ''
  }

  set src(value) {
    const id = parseYouTubeUrl(value)
    if (!id) return
    this._id = id
    this._current = 0
    this._duration = 0
    this._paused = true
    this.error = null
    this._ensurePlayer().then((player) => {
      if (this._id !== id) return
      player.cueVideoById(id, this._current || 0)
      if (this._pendingPlay) {
        this._pendingPlay = false
        player.playVideo()
      }
    })
  }

  get currentTime() {
    return this._current
  }

  set currentTime(value) {
    this._current = value
    if (this._player && this._player.seekTo) this._player.seekTo(value, true)
  }

  get duration() {
    return this._duration
  }

  get paused() {
    return this._paused
  }

  get volume() {
    return this._volume
  }

  set volume(value) {
    this._volume = Math.max(0, Math.min(1, value))
    if (this._player && this._player.setVolume) this._player.setVolume(Math.round(this._volume * 100))
  }

  play() {
    this.error = null
    if (this._player && this._ready && this._id) {
      this._pendingPlay = false
      this._player.playVideo()
    } else {
      this._pendingPlay = true
      this._ensurePlayer()
    }
    return new Promise((resolve) => {
      let settled = false
      const finish = (value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        this._playWaiters.delete(finish)
        resolve(value)
      }
      const timer = setTimeout(() => finish(false), 8000)
      this._playWaiters.add(finish)
    })
  }

  pause() {
    this._pendingPlay = false
    if (this._player && this._player.pauseVideo) this._player.pauseVideo()
  }
}

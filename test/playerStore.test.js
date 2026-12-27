import test from 'node:test'
import assert from 'node:assert/strict'
import { createPlayerStore } from '../src/components/playerStore.js'
import { DEFAULT_VOLUME, STORAGE_KEYS } from '../src/config/player.js'

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null
    },
    setItem(key, value) {
      data.set(key, String(value))
    },
    dump() {
      return Object.fromEntries(data)
    },
  }
}

test('paused storage key was rotated so stale paused=true values are ignored', () => {
  assert.equal(STORAGE_KEYS.paused, 'music_paused_v2')
  const storage = memoryStorage({ music_paused: 'true' })
  const store = createPlayerStore(storage)
  assert.equal(store.manuallyPaused, false)
})

test('manuallyPaused is only persisted when explicitly set', () => {
  const storage = memoryStorage()
  const store = createPlayerStore(storage)

  assert.equal(store.manuallyPaused, false)
  assert.equal(storage.getItem(STORAGE_KEYS.paused), null)

  store.setManuallyPaused(true)
  assert.equal(store.manuallyPaused, true)
  assert.equal(storage.getItem(STORAGE_KEYS.paused), 'true')
  assert.equal(createPlayerStore(storage).manuallyPaused, true)

  store.setManuallyPaused(false)
  assert.equal(storage.getItem(STORAGE_KEYS.paused), 'false')
  assert.equal(createPlayerStore(storage).manuallyPaused, false)
})

test('volume defaults, clamps and persists', () => {
  const storage = memoryStorage()
  const store = createPlayerStore(storage)
  assert.equal(store.volume, DEFAULT_VOLUME)

  assert.equal(store.setVolume(2), 1)
  assert.equal(storage.getItem(STORAGE_KEYS.volume), '1')

  assert.equal(store.setVolume('not-a-number'), DEFAULT_VOLUME)
  assert.equal(storage.getItem(STORAGE_KEYS.volume), String(DEFAULT_VOLUME))
})

test('track selection and saved time round-trip', () => {
  const storage = memoryStorage()
  const store = createPlayerStore(storage)
  store.saveTrack(2, { url: 'https://youtu.be/BUvKU0xqEHs' })

  assert.deepEqual(store.getSavedTrackSelection(), {
    url: 'https://youtu.be/BUvKU0xqEHs',
    index: 2,
  })

  store.saveCurrentTime(42.5)
  assert.equal(store.getSavedTime(), 42.5)
  assert.equal(createPlayerStore(memoryStorage({ [STORAGE_KEYS.currentTime]: '-5' })).getSavedTime(), 0)
  assert.equal(createPlayerStore(memoryStorage({ [STORAGE_KEYS.currentTime]: 'oops' })).getSavedTime(), 0)
})

test('store tolerates storage failures', () => {
  const broken = {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('blocked')
    },
  }
  const store = createPlayerStore(broken)
  assert.equal(store.manuallyPaused, false)
  assert.equal(store.volume, DEFAULT_VOLUME)
  assert.doesNotThrow(() => store.setManuallyPaused(true))
  assert.doesNotThrow(() => store.saveTrack(0, { url: 'u' }))
  assert.doesNotThrow(() => store.setVolume(0.3))
})

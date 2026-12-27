import test from 'node:test'
import assert from 'node:assert/strict'
import { formatTime, nextIndex, prevIndex, resolveSavedTrackIndex } from '../src/components/playerQueue.js'

test('nextIndex and prevIndex wrap around', () => {
  assert.equal(nextIndex(0, 3), 1)
  assert.equal(nextIndex(2, 3), 0)
  assert.equal(prevIndex(0, 3), 2)
  assert.equal(prevIndex(2, 3), 1)
  assert.equal(nextIndex(0, 0), 0)
  assert.equal(prevIndex(0, 0), 0)
})

test('resolveSavedTrackIndex prefers saved url, then index, then 0', () => {
  const playlist = [{ url: 'a' }, { url: 'b' }, { url: 'c' }]
  assert.equal(resolveSavedTrackIndex(playlist, { url: 'c', index: 0 }), 2)
  assert.equal(resolveSavedTrackIndex(playlist, { url: 'removed', index: 1 }), 1)
  assert.equal(resolveSavedTrackIndex(playlist, { url: null, index: 99 }), 0)
  assert.equal(resolveSavedTrackIndex(playlist, { url: null, index: NaN }), 0)
  assert.equal(resolveSavedTrackIndex([], { url: 'a', index: 0 }), 0)
})

test('formatTime handles invalid and normal values', () => {
  assert.equal(formatTime(0), '0:00')
  assert.equal(formatTime(5), '0:05')
  assert.equal(formatTime(65), '1:05')
  assert.equal(formatTime(600), '10:00')
  assert.equal(formatTime(NaN), '0:00')
  assert.equal(formatTime(-3), '0:00')
})

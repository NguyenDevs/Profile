import test from 'node:test'
import assert from 'node:assert/strict'
import { parseYouTubeUrl } from '../src/components/youtubeEngine.js'

test('parseYouTubeUrl extracts ids from common url formats', () => {
  assert.equal(parseYouTubeUrl('https://youtu.be/BUvKU0xqEHs?si=99E--qE3ybKk6ydh'), 'BUvKU0xqEHs')
  assert.equal(parseYouTubeUrl('https://www.youtube.com/watch?v=U14GpQ5K03g&t=10'), 'U14GpQ5K03g')
  assert.equal(parseYouTubeUrl('https://www.youtube.com/shorts/59Ys06lysNs'), '59Ys06lysNs')
  assert.equal(parseYouTubeUrl('https://www.youtube.com/embed/aIMhtT52fi8'), 'aIMhtT52fi8')
  assert.equal(parseYouTubeUrl('dQw4w9WgXcQ'), 'dQw4w9WgXcQ')
})

test('parseYouTubeUrl rejects invalid input', () => {
  assert.equal(parseYouTubeUrl(''), null)
  assert.equal(parseYouTubeUrl(null), null)
  assert.equal(parseYouTubeUrl('https://example.com/video'), null)
  assert.equal(parseYouTubeUrl('too-short'), null)
})

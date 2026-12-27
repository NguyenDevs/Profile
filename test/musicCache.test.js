import test from 'node:test'
import assert from 'node:assert/strict'
import { selectMusicCacheControl } from '../api/music.js'

test('music cache is long-lived only when every track resolved', () => {
  assert.match(selectMusicCacheControl([{ ok: true }, { ok: true }]), /s-maxage=86400/)
  assert.match(selectMusicCacheControl([{ ok: true }, { ok: false }]), /s-maxage=300/)
  assert.match(selectMusicCacheControl([{ ok: false }]), /s-maxage=300/)
  assert.match(selectMusicCacheControl([]), /s-maxage=300/)
})

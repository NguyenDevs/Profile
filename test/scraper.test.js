import test from 'node:test'
import assert from 'node:assert/strict'
import { parseProfileHtml } from '../lib/tiktok/scraper.js'

test('parseProfileHtml reads rehydration JSON', () => {
  const html =
    '<html><body><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"a":{"b":{"followerCount":1234,"heartCount":5678}}}</script></body></html>'
  assert.deepEqual(parseProfileHtml(html), { followers: 1234, likes: 5678 })
})

test('parseProfileHtml falls back to regex counts', () => {
  const html = '<html>"followerCount":42,"heartCount":99</html>'
  assert.deepEqual(parseProfileHtml(html), { followers: 42, likes: 99 })
})

test('parseProfileHtml reads SIGI_STATE payload', () => {
  const html = "window['SIGI_STATE'] = {\"user\":{\"followerCount\":77,\"heartCount\":88}}; window.other = 1"
  assert.deepEqual(parseProfileHtml(html), { followers: 77, likes: 88 })
})

test('parseProfileHtml returns null without profile data', () => {
  assert.equal(parseProfileHtml('<html><body>challenge</body></html>'), null)
  assert.equal(parseProfileHtml('<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">{bad json</script>'), null)
})

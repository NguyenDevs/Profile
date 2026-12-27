import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizePath } from '../src/utils/url.js'

const origin = 'https://www.nguyendevs.com'

test('normalizePath maps index variants to root', () => {
  assert.equal(normalizePath('/index.html', origin), '/')
  assert.equal(normalizePath('/index', origin), '/')
  assert.equal(normalizePath('/index/', origin), '/')
  assert.equal(normalizePath('/', origin), '/')
})

test('normalizePath strips .html from pages', () => {
  assert.equal(normalizePath('/projects.html', origin), '/projects')
  assert.equal(normalizePath('/projects', origin), '/projects')
  assert.equal(normalizePath('https://www.nguyendevs.com/projects.html', origin), '/projects')
  assert.equal(normalizePath('/nested/page.html', origin), '/nested/page')
})

test('normalizePath resolves relative paths against origin', () => {
  assert.equal(normalizePath('projects.html', origin), '/projects')
})

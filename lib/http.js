import { REQUEST_TIMEOUT_MS } from './tiktok/constants.js'

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}

export function applyCors(res) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) res.setHeader(key, value)
}

export function sendJson(res, body, { status = 200, cacheControl } = {}) {
  applyCors(res)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  if (cacheControl) res.setHeader('Cache-Control', cacheControl)
  res.end(JSON.stringify(body))
}

export function sendEmpty(res, status = 204) {
  applyCors(res)
  res.statusCode = status
  res.end()
}

export function sendHtml(res, html, status = 200) {
  res.statusCode = status
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(html)
}

export function redirect(res, location) {
  res.statusCode = 302
  res.setHeader('Location', location)
  res.end()
}

export async function fetchWithTimeout(input, init = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

import { REQUEST_TIMEOUT_MS } from './tiktok/constants.js'

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Content-Type': 'application/json',
}

export function jsonResponse(body, { status = 200, cacheControl } = {}) {
  const headers = { ...CORS_HEADERS }
  if (cacheControl) headers['Cache-Control'] = cacheControl
  return new Response(JSON.stringify(body), { status, headers })
}

export function htmlResponse(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export function redirectResponse(location) {
  return new Response(null, { status: 302, headers: { Location: location } })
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

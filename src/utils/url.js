export function normalizePath(url, origin = window.location.origin) {
  const pathname = new URL(url, origin).pathname
  if (pathname === '/index.html' || pathname === '/index' || pathname === '/index/') return '/'
  if (pathname.endsWith('/index.html')) return pathname.slice(0, -'index.html'.length)
  const trimmed = pathname.replace(/\.html$/, '')
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

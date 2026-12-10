export function logError(scope, error, context = {}) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(JSON.stringify({ level: 'error', scope, message, ...context }))
}

export function logWarn(scope, message, context = {}) {
  console.warn(JSON.stringify({ level: 'warn', scope, message, ...context }))
}

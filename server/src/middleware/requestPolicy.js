// JSON field names are data, never database instructions or object prototypes.
// Limit structural work independently from the HTTP byte limit.
const reserved = new Set(['__proto__', 'constructor', 'prototype'])
export function validDocument(value, depth = 0) {
  if (depth > 20) return false
  if (typeof value === 'number') return Number.isFinite(value)
  if (value == null || typeof value !== 'object') return true
  if (Array.isArray(value)) return value.every((item) => validDocument(item, depth + 1))
  return Object.keys(value).every(
    (key) =>
      key.length > 0 &&
      key.length <= 256 &&
      !reserved.has(key) &&
      !key.startsWith('$') &&
      !key.includes('.') &&
      !key.includes('\0') &&
      validDocument(value[key], depth + 1)
  )
}

export function validateDocument(req, res, next) {
  if (!validDocument(req.body))
    return res.status(400).json({ message: 'Invalid field name, number or data structure.' })
  next()
}

// This API only uses single-valued query parameters.
export function pageNumber(value, fallback, max = 100000) {
  if (typeof value !== 'string' || !/^[0-9]{1,9}$/.test(value)) return fallback
  return Math.min(max, Math.max(1, Number(value)))
}

export function logPath(url) {
  const path = String(url || '').split('?')[0]
  return path.replace(/(\/survey\/)[^/]+/gi, '$1[private]')
}

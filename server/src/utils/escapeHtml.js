/**
 * Escapes special HTML characters to prevent HTML injection.
 * Replaces &, <, >, ", and ' with corresponding HTML entities.
 */
export function escapeHtml(str) {
  if (str == null) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

/**
 * Strips Carriage Return (\r) and Line Feed (\n) characters to prevent header injection.
 */
export function stripNewlines(str) {
  if (str == null) return ''
  return String(str)
    .replace(/[\r\n]+/g, ' ')
    .trim()
}

/**
 * Escapes RegExp metacharacters so user input can be used as a literal pattern
 * inside a MongoDB $regex filter (prevents regex injection and ReDoS).
 */
export function escapeRegex(str) {
  if (str == null) return ''
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

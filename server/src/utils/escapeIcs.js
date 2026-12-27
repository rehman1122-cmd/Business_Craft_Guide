/**
 * Escapes characters for iCalendar (RFC 5545) text properties.
 * Escapes backslash, semicolon, comma, and newline sequences.
 * Removes any remaining raw carriage return and newline bytes to prevent ICS injection.
 */
export function escapeIcsText(str) {
  if (str == null) return ''
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\r\n]/g, '')
}

/**
 * Folds iCalendar content lines longer than maxLen (default 75 characters) per RFC 5545.
 */
export function foldIcsLine(line, maxLen = 75) {
  if (!line || line.length <= maxLen) return line
  const parts = []
  parts.push(line.slice(0, maxLen))
  let remaining = line.slice(maxLen)
  while (remaining.length > 0) {
    parts.push(' ' + remaining.slice(0, maxLen - 1))
    remaining = remaining.slice(maxLen - 1)
  }
  return parts.join('\r\n')
}

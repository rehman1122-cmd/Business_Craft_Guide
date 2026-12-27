/**
 * Dynamic compliance date calculator
 * Resolves natural language recurring statutory deadlines to actual calendar countdowns.
 * Uses Asia/Karachi timezone for day boundaries.
 */

const MONTH_NAMES = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
}

export function getKarachiParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  })
  const parts = formatter.formatToParts(date)
  const map = {}
  for (const p of parts) {
    map[p.type] = p.value
  }
  return {
    year: parseInt(map.year, 10),
    month: parseInt(map.month, 10), // 1 - 12
    day: parseInt(map.day, 10),
    hour: parseInt(map.hour, 10),
    minute: parseInt(map.minute, 10),
    second: parseInt(map.second, 10),
  }
}

function karachiMidnightUtc(year, month, day) {
  // Asia/Karachi is UTC+5 year-round (no DST)
  return Date.UTC(year, month - 1, day, 0, 0, 0) - 5 * 3600 * 1000
}

function isValidDateParts(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) return false
  const d = new Date(Date.UTC(year, month - 1, day))
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day
}

function pad(num) {
  return String(num).padStart(2, '0')
}

/**
 * Resolves a natural-language or ISO due date into next occurrence and days remaining.
 * Returns null for unsupported or ambiguous strings.
 */
export function resolveComplianceDate(dueDateStr, baseDate = new Date()) {
  if (!dueDateStr || typeof dueDateStr !== 'string') return null
  const str = dueDateStr.trim()
  if (!str) return null

  const kNow = getKarachiParts(baseDate)
  const todayMidnight = karachiMidnightUtc(kNow.year, kNow.month, kNow.day)

  // 1. Strict ISO date: YYYY-MM-DD (with optional time)
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/)
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10)
    const m = parseInt(isoMatch[2], 10)
    const d = parseInt(isoMatch[3], 10)
    if (!isValidDateParts(y, m, d)) return null
    const targetMidnight = karachiMidnightUtc(y, m, d)
    const daysLeft = Math.round((targetMidnight - todayMidnight) / (24 * 3600 * 1000))
    return {
      nextDueDate: `${y}-${pad(m)}-${pad(d)}`,
      daysLeft,
      isRecurring: false,
    }
  }

  // 2. "Nth of each month" / "N of each month"
  const monthlyMatch = str.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+of\s+each\s+month$/i)
  if (monthlyMatch) {
    const targetDay = parseInt(monthlyMatch[1], 10)
    if (targetDay < 1 || targetDay > 31) return null

    let y = kNow.year
    let m = kNow.month

    // If today is past the target day in current month, advance to next month
    if (kNow.day > targetDay) {
      m += 1
      if (m > 12) {
        m = 1
        y += 1
      }
    }

    // Ensure target day exists in the month (e.g. Feb 30 does not exist)
    while (!isValidDateParts(y, m, targetDay)) {
      m += 1
      if (m > 12) {
        m = 1
        y += 1
      }
    }

    const targetMidnight = karachiMidnightUtc(y, m, targetDay)
    const daysLeft = Math.round((targetMidnight - todayMidnight) / (24 * 3600 * 1000))
    if (daysLeft < 0) return null

    return {
      nextDueDate: `${y}-${pad(m)}-${pad(targetDay)}`,
      daysLeft,
      isRecurring: true,
    }
  }

  // 3. One-time explicit "D Month YYYY" or "Month D YYYY"
  // e.g. "30 September 2026", "September 30, 2026", "30th September 2026"
  const dmyMatch = str.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-zA-Z]+)\s+(\d{4})$/)
  const mdyMatch = str.match(/^([a-zA-Z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/)
  if (dmyMatch || mdyMatch) {
    const rawDay = dmyMatch ? dmyMatch[1] : mdyMatch[2]
    const rawMonth = (dmyMatch ? dmyMatch[2] : mdyMatch[1]).toLowerCase()
    const rawYear = dmyMatch ? dmyMatch[3] : mdyMatch[3]

    const m = MONTH_NAMES[rawMonth]
    const d = parseInt(rawDay, 10)
    const y = parseInt(rawYear, 10)

    if (!m || !isValidDateParts(y, m, d)) return null

    const targetMidnight = karachiMidnightUtc(y, m, d)
    const daysLeft = Math.round((targetMidnight - todayMidnight) / (24 * 3600 * 1000))
    return {
      nextDueDate: `${y}-${pad(m)}-${pad(d)}`,
      daysLeft,
      isRecurring: false,
    }
  }

  // 4. Recurring annual "D Month" or "Month D"
  // e.g. "30 September", "30th September", "September 30", "28 February", "Jan 5"
  const dmMatch = str.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-zA-Z]+)$/)
  const mdMatch = str.match(/^([a-zA-Z]+)\s+(\d{1,2})(?:st|nd|rd|th)?$/)
  if (dmMatch || mdMatch) {
    const rawDay = dmMatch ? dmMatch[1] : mdMatch[2]
    const rawMonth = (dmMatch ? dmMatch[2] : mdMatch[1]).toLowerCase()

    const m = MONTH_NAMES[rawMonth]
    const d = parseInt(rawDay, 10)

    if (!m || d < 1 || d > 31) return null

    let y = kNow.year
    // If target date in current year is already past today, roll over to next year
    if (m < kNow.month || (m === kNow.month && d < kNow.day)) {
      y += 1
    }

    if (!isValidDateParts(y, m, d)) {
      // Leap day (29 February): roll forward to the next leap year, at most 4 years ahead.
      // Dates that never exist (e.g. 31 April) still resolve to null.
      let attempts = 0
      do {
        y += 1
        attempts += 1
      } while (!isValidDateParts(y, m, d) && attempts < 4)
      if (!isValidDateParts(y, m, d)) return null
    }

    const targetMidnight = karachiMidnightUtc(y, m, d)
    const daysLeft = Math.round((targetMidnight - todayMidnight) / (24 * 3600 * 1000))
    if (daysLeft < 0) return null

    return {
      nextDueDate: `${y}-${pad(m)}-${pad(d)}`,
      daysLeft,
      isRecurring: true,
    }
  }

  // Ambiguous strings (e.g. "within 30 days", "rolling", free text) return null
  return null
}

export function computeDynamicDaysLeft(dueDateStr, baseDate = new Date()) {
  const result = resolveComplianceDate(dueDateStr, baseDate)
  if (!result) return null
  if (result.isRecurring && result.daysLeft < 0) return null
  return result.daysLeft
}

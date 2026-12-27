import { getSiteDomain } from '../config/site'

export const SIZE_MULTIPLIER = {
  micro: 0.55,
  small: 1,
  medium: 1.75,
  large: 3,
}

export const CATEGORY_LABELS = {
  equipment: 'Machinery & equipment',
  civil: 'Premises & civil works',
  furniture: 'Furniture & fixtures',
  preoperating: 'Pre-operating expenses',
  vehicle: 'Vehicles',
}

export const SERVICE_LABELS = {
  workshop: 'Founder Workshop',
  advisory: '1-on-1 Mentorship',
  feasibility_clinic: 'Feasibility Sprint',
  training: 'Skills Training',
  cluster_visit: 'Community Visit',
}

export const ROLE_LABELS = {
  admin: 'Administrator',
  consultant: 'Consultant',
  member: 'General Member',
  sme_owner: 'SME Owner',
  founder: 'Startup Founder',
  mentor: 'Mentor',
}

export const INDUSTRY_LABELS = {
  saas: 'Technology & B2B SaaS',
  ecommerce: 'E-Commerce & Retail D2C',
  service: 'Professional & Local Services',
  manufacturing: 'Light Manufacturing & Garments',
  agri: 'Agriculture & AgriTech',
  health: 'Healthcare & Clinic',
  other: 'General Enterprise & SME',
}

export const STAGE_LABELS = {
  idea: 'Idea Stage (Validating)',
  mvp: 'MVP Built (Testing Beta)',
  revenue: 'Revenue Generating (Scaling)',
}

export const ENTITY_LABELS = {
  pvt_ltd: 'SECP Private Limited (Pvt. Ltd.)',
  llc_smc: 'Single Member Company (SMC-Pvt. Ltd.)',
  sole_prop: 'Sole Proprietorship',
}

export const BUDGET_LABELS = {
  under500k: 'Under PKR 500,000',
  '500k_2m': 'PKR 500,000 – 2,000,000',
  '2m_5m': 'PKR 2,000,000 – 5,000,000',
  above5m: 'PKR 5,000,000+',
}

export function formatDomainLabel(type, rawValue) {
  if (!rawValue) return ''
  const key = String(rawValue).trim().toLowerCase()
  const map =
    type === 'industry'
      ? INDUSTRY_LABELS
      : type === 'stage'
        ? STAGE_LABELS
        : type === 'entity'
          ? ENTITY_LABELS
          : type === 'budget'
            ? BUDGET_LABELS
            : null
  return (map && map[key]) || String(rawValue)
}

export function humanizeQuestionKey(rawKey) {
  if (!rawKey) return 'Question'
  const cleaned = String(rawKey).trim()
  if (/^q(\d+)$/i.test(cleaned)) {
    return `Strategic Question ${cleaned.replace(/^q/i, '')}`
  }
  const spaced = cleaned
    .replace(/^q_/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export function formatPKR(value) {
  const amount = Math.round(Number(value) || 0)
  const sign = amount < 0 ? '−' : ''
  return `${sign}PKR ${Math.abs(amount).toLocaleString('en-PK')}`
}

export function formatExactPKR(value, maxDecimals = 4) {
  const num = Number(value) || 0
  if (Math.abs(num) < 1e-9) return 'PKR 0'
  if (Number.isInteger(num)) return formatPKR(num)
  const sign = num < 0 ? '−' : ''
  const abs = Number(Math.abs(num).toFixed(maxDecimals))
  return `${sign}PKR ${abs.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: maxDecimals })}`
}

export function formatCompact(value) {
  const amount = Number(value) || 0
  if (Math.abs(amount) >= 10000000) return `PKR ${(amount / 10000000).toFixed(1)} cr`
  if (Math.abs(amount) >= 100000) return `PKR ${(amount / 100000).toFixed(1)} lac`
  return formatPKR(amount)
}

export function defaultQuantity(item, facilitySize) {
  if (!item.scalable) return item.baseQty
  return Math.max(item.minQty ?? 0, Math.round(item.baseQty * (SIZE_MULTIPLIER[facilitySize] ?? 1)))
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Karachi',
  })
}

// The appointment forms always use Pakistan Standard Time, regardless of browser location.
export function pktToUtc(date, time) {
  return new Date(`${date}T${time}+05:00`).toISOString()
}

export function pktDateTimeFields(value) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value))
  const { year, month, day, hour, minute } = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` }
}

export function formatDateTimePKT(value, timeZone = 'Asia/Karachi') {
  if (!value) return 'Scheduled'
  try {
    const formatted = new Date(value).toLocaleString('en-PK', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    })
    // Only label the time PKT when it is actually rendered in Pakistan time.
    const zoneLabel = timeZone === 'Asia/Karachi' ? 'PKT' : timeZone
    return `${formatted} ${zoneLabel}`
  } catch {
    return new Date(value).toUTCString()
  }
}

function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function formatIcsDate(date) {
  return new Date(date)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}

export function buildIcsEvent({
  uid,
  title = 'Business Craft Guide Session',
  description = '',
  startUtc,
  durationMins = 45,
  location = 'Online',
}) {
  const eventUid = uid || `bcg-${Date.now()}@${getSiteDomain()}`
  const start = new Date(startUtc)
  const end = new Date(start.getTime() + Number(durationMins || 45) * 60 * 1000)
  const nowStamp = formatIcsDate(new Date())

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Business Craft Guide//Advisory OS//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${eventUid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return `${lines.join('\r\n')}\r\n`
}

export function downloadIcsFile(filename, icsContent) {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' })
  const url = window.URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename.endsWith('.ics') ? filename : `${filename}.ics`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.URL.revokeObjectURL(url)
}

/**
 * Bound chat history sent to /advisor/chat to recent turns and safe per-turn length.
 */
export function formatChatHistory(messages, { maxItems = 6, maxChars = 1500, skipInitialAssistant = false } = {}) {
  if (!Array.isArray(messages)) return []
  return messages
    .filter((m, idx) => {
      if (!m || !m.role || !m.content) return false
      if (skipInitialAssistant && idx === 0 && m.role === 'assistant') return false
      return true
    })
    .slice(-maxItems)
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content).slice(0, maxChars),
    }))
}

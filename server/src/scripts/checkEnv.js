import 'dotenv/config'
import { isJazzCashConfigured, isCheckoutHttpsUrl } from '../services/jazzCashService.js'
import { isZoomConfigured } from '../services/zoomService.js'

/**
 * Environment Configuration Audit & Diagnostics CLI
 * Evaluates core runtime, database, authentication, payments, Zoom, and SMTP settings.
 * Shows strictly 'set' or 'missing' for credentials with zero secret disclosure.
 */

function check(val, options = {}) {
  const isSet = Boolean(val && !/replace-with|your-|placeholder/i.test(val))
  if (!isSet) {
    return {
      ok: false,
      status: options.required ? 'MISSING (REQUIRED)' : 'NOT CONFIGURED (OPTIONAL)',
      display: 'missing',
    }
  }
  if (options.minLen && val.length < options.minLen) {
    return { ok: false, status: `INSECURE (< ${options.minLen} chars)`, display: 'set (too short)' }
  }
  if (options.mustDifferFrom && val === options.mustDifferFrom) {
    return { ok: false, status: 'INSECURE (matches secret)', display: 'set (must differ)' }
  }
  return { ok: true, status: 'CONFIGURED', display: 'set' }
}

const activeAiProvider = String(process.env.AI_PROVIDER || 'gemini').toLowerCase()
const aiKeyNameMap = {
  gemini: 'GEMINI_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  groq: 'GROQ_API_KEY',
  openai: 'OPENAI_API_KEY',
}
const activeAiKeyName = aiKeyNameMap[activeAiProvider] || 'GEMINI_API_KEY'

function isPublicHttpsUrl(value) {
  try {
    const parsed = new URL(value || '')
    return parsed.protocol === 'https:' && !['example.com', 'localhost'].includes(parsed.hostname)
  } catch {
    return false
  }
}

const groups = [
  {
    title: 'Core Platform & Security Settings',
    vars: [
      {
        key: 'PORT',
        label: 'HTTP Server Port',
        display: process.env.PORT || '5001 (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      {
        key: 'TRUST_PROXY',
        label: 'Trust Proxy Hops',
        display: process.env.TRUST_PROXY || '0 (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      {
        key: 'MONGO_URI',
        label: 'MongoDB Connection URI',
        required: true,
        check: check(process.env.MONGO_URI, { required: true }),
      },
      {
        key: 'JWT_SECRET',
        label: 'Access Token Secret',
        required: true,
        check: check(process.env.JWT_SECRET, { required: true, minLen: 32 }),
      },
      {
        key: 'JWT_REFRESH_SECRET',
        label: 'Refresh Token Secret',
        required: true,
        check: check(process.env.JWT_REFRESH_SECRET, {
          required: true,
          minLen: 32,
          mustDifferFrom: process.env.JWT_SECRET,
        }),
      },
      {
        key: 'CLIENT_ORIGIN',
        label: 'Primary Client CORS Origin',
        display: process.env.CLIENT_ORIGIN || '(not set)',
        required: true,
        check: check(process.env.CLIENT_ORIGIN, { required: true }),
      },
      {
        key: 'EXPOSE_DEV_OTP',
        label: 'Dev OTP Exposure Flag',
        display: process.env.EXPOSE_DEV_OTP === 'true' ? 'true (active in dev/test)' : 'false (safe)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
    ],
  },
  {
    title: 'Transactional Email — Gmail API (OAuth2, Recommended for OTPs)',
    vars: [
      {
        key: 'EMAIL_PROVIDER',
        label: 'Preferred Email Provider',
        display: process.env.EMAIL_PROVIDER || 'auto (gmail-api -> smtp)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      {
        key: 'GMAIL_CLIENT_ID',
        label: 'Google OAuth2 Client ID',
        required: false,
        check: check(process.env.GMAIL_CLIENT_ID),
      },
      {
        key: 'GMAIL_CLIENT_SECRET',
        label: 'Google OAuth2 Client Secret',
        required: false,
        check: check(process.env.GMAIL_CLIENT_SECRET),
      },
      {
        key: 'GMAIL_REFRESH_TOKEN',
        label: 'Google OAuth2 Refresh Token',
        required: false,
        check: check(process.env.GMAIL_REFRESH_TOKEN),
      },
      {
        key: 'GMAIL_USER',
        label: 'Gmail Sender Account',
        display: process.env.GMAIL_USER || 'missing',
        required: false,
        check: check(process.env.GMAIL_USER),
      },
    ],
  },
  {
    title: 'Transactional Email — SMTP (Fallback)',
    vars: [
      {
        key: 'SMTP_HOST',
        label: 'SMTP Server Hostname',
        display: process.env.SMTP_HOST || 'missing',
        required: false,
        check: check(process.env.SMTP_HOST),
      },
      {
        key: 'SMTP_PORT',
        label: 'SMTP Port',
        display: process.env.SMTP_PORT || '587 (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      { key: 'SMTP_USER', label: 'SMTP Username', required: false, check: check(process.env.SMTP_USER) },
      { key: 'SMTP_PASS', label: 'SMTP Password / API Key', required: false, check: check(process.env.SMTP_PASS) },
      {
        key: 'EMAIL_FROM',
        label: 'Sender Address Header',
        display: process.env.EMAIL_FROM || 'no-reply@businesscraftguide.com (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
    ],
  },
  {
    title: 'JazzCash Hosted Payment Gateway',
    vars: [
      {
        key: 'JAZZCASH_MERCHANT_ID',
        label: 'Merchant Identifier',
        required: false,
        check: check(process.env.JAZZCASH_MERCHANT_ID),
      },
      {
        key: 'JAZZCASH_PASSWORD',
        label: 'Merchant API Password',
        required: false,
        check: check(process.env.JAZZCASH_PASSWORD),
      },
      {
        key: 'JAZZCASH_INTEGRITY_SALT',
        label: 'HMAC-SHA256 Integrity Salt',
        required: false,
        check: check(process.env.JAZZCASH_INTEGRITY_SALT, { minLen: 16 }),
      },
      {
        key: 'JAZZCASH_PAYMENT_URL',
        label: 'Payment Form Endpoint',
        display: process.env.JAZZCASH_PAYMENT_URL ? 'set' : 'missing',
        required: false,
        check: check(isCheckoutHttpsUrl(process.env.JAZZCASH_PAYMENT_URL) ? 'https' : ''),
      },
      {
        key: 'PUBLIC_API_URL',
        label: 'Public Return URL Host',
        display: process.env.PUBLIC_API_URL ? 'set' : 'missing',
        required: false,
        check: check(isCheckoutHttpsUrl(process.env.PUBLIC_API_URL) ? 'https' : ''),
      },
    ],
  },
  {
    title: 'Zoom Server-to-Server OAuth',
    vars: [
      { key: 'ZOOM_ACCOUNT_ID', label: 'OAuth Account ID', required: false, check: check(process.env.ZOOM_ACCOUNT_ID) },
      { key: 'ZOOM_CLIENT_ID', label: 'OAuth Client ID', required: false, check: check(process.env.ZOOM_CLIENT_ID) },
      {
        key: 'ZOOM_CLIENT_SECRET',
        label: 'OAuth Client Secret',
        required: false,
        check: check(process.env.ZOOM_CLIENT_SECRET),
      },
      {
        key: 'ZOOM_HOST_USER_ID',
        label: 'Meeting Host User ID',
        required: false,
        check: check(process.env.ZOOM_HOST_USER_ID),
      },
    ],
  },
  {
    title: 'Operations Policy & Booking Gates',
    vars: [
      {
        key: 'BOOKING_TERMS_URL',
        label: 'Published Terms URL',
        display: process.env.BOOKING_TERMS_URL || 'missing',
        required: false,
        check: check(process.env.BOOKING_TERMS_URL),
      },
      {
        key: 'TERMS_VERSION',
        label: 'Terms Version',
        display: process.env.TERMS_VERSION || '1.0 (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      {
        key: 'SUPPORT_EMAIL',
        label: 'Support Inbound Email',
        display: process.env.SUPPORT_EMAIL || 'support@businesscraftguide.com (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      {
        key: 'MENTOR_PAYOUTS_MANUAL',
        label: 'Manual Payout Flag',
        display: process.env.MENTOR_PAYOUTS_MANUAL === 'true' ? 'true' : 'false',
        required: false,
        check: {
          ok: process.env.MENTOR_PAYOUTS_MANUAL === 'true',
          status: process.env.MENTOR_PAYOUTS_MANUAL === 'true' ? 'CONFIRMED (true)' : 'OFF (false)',
        },
      },
    ],
  },
  {
    title: 'AI Business Advisor',
    vars: [
      {
        key: 'AI_PROVIDER',
        label: 'Active Provider',
        display: process.env.AI_PROVIDER || 'gemini (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      {
        key: 'AI_MODEL',
        label: 'Target Model',
        display: process.env.AI_MODEL || 'gemini-2.5-flash (default)',
        required: false,
        check: { ok: true, status: 'OK' },
      },
      {
        key: activeAiKeyName,
        label: `Active AI Key (${activeAiProvider})`,
        required: false,
        check: check(process.env[activeAiKeyName], { minLen: 20 }),
      },
    ],
  },
]

console.log('================================================================================')
console.log('           BUSINESS CRAFT GUIDE — ENVIRONMENT CONFIGURATION AUDIT               ')
console.log('================================================================================\n')

let missingRequiredCount = 0

for (const group of groups) {
  console.log(`[ ${group.title} ]`)
  for (const item of group.vars) {
    const status = item.check ? item.check.status : 'OK'
    const indicator = item.check ? (item.check.ok ? '[OK]' : item.required ? '[FAIL]' : '[INFO]') : '[OK]'
    if (item.required && item.check && !item.check.ok) {
      missingRequiredCount++
    }
    const valDisplay = item.display || (item.check ? item.check.display : 'missing')
    console.log(`  ${indicator.padEnd(8)} ${item.key.padEnd(26)} : ${status.padEnd(24)} (${valDisplay})`)
  }
  console.log('')
}

console.log('--------------------------------------------------------------------------------')
console.log('BOOKING GATE EVALUATION:')
const isJazzCash = isJazzCashConfigured()
const isZoom = isZoomConfigured()
const isTerms = isPublicHttpsUrl(process.env.BOOKING_TERMS_URL)
const isClientHttps = isPublicHttpsUrl(process.env.CLIENT_ORIGIN)
const isPayouts = process.env.MENTOR_PAYOUTS_MANUAL === 'true'

if (isJazzCash && isZoom && isTerms && isClientHttps && isPayouts) {
  console.log('  STATUS: [ONLINE] Mentor booking is ready to accept transactions.')
} else {
  console.log('  STATUS: [PAUSED] Mentor booking is deliberately off.')
  console.log('  Missing requirements to enable booking:')
  if (!isJazzCash)
    console.log('    - JazzCash merchant credentials or HTTPS JAZZCASH_PAYMENT_URL / PUBLIC_API_URL missing')
  if (!isZoom) console.log('    - Zoom Server-to-Server OAuth credentials or ZOOM_HOST_USER_ID missing')
  if (!isTerms) console.log('    - BOOKING_TERMS_URL must be a public HTTPS URL')
  if (!isClientHttps) console.log('    - CLIENT_ORIGIN must be a public HTTPS URL')
  if (!isPayouts) console.log('    - MENTOR_PAYOUTS_MANUAL is not set to "true"')
}

console.log('================================================================================\n')

if (process.env.NODE_ENV === 'production' && missingRequiredCount > 0) {
  console.error(`FATAL: ${missingRequiredCount} required environment variables are invalid or missing in production.`)
  process.exit(1)
}

process.exit(0)

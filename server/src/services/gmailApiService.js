import crypto from 'node:crypto'
import { stripNewlines } from '../utils/escapeHtml.js'

const PLACEHOLDER_PATTERN = /your-|replace-with|placeholder/i
const GMAIL_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'

let cachedAccessToken = null
let cachedTokenExpiresAt = 0
let cachedCredentialKey = ''

function isSet(value) {
  return Boolean(typeof value === 'string' && value.trim() && !PLACEHOLDER_PATTERN.test(value))
}

export function isGmailApiConfigured() {
  return (
    isSet(process.env.GMAIL_CLIENT_ID) &&
    isSet(process.env.GMAIL_CLIENT_SECRET) &&
    isSet(process.env.GMAIL_REFRESH_TOKEN) &&
    isSet(process.env.GMAIL_USER)
  )
}

export function resetGmailTokenCache() {
  cachedAccessToken = null
  cachedTokenExpiresAt = 0
  cachedCredentialKey = ''
}

function getCredentialKey() {
  return `${process.env.GMAIL_CLIENT_ID || ''}:${process.env.GMAIL_USER || ''}:${process.env.GMAIL_REFRESH_TOKEN || ''}`
}

/**
 * Encodes a header value using RFC 2047 UTF-8 Base64 when non-ASCII characters exist.
 */
function encodeMimeHeader(value) {
  const clean = stripNewlines(String(value || '')).trim()
  if (/^[\x20-\x7E]*$/.test(clean)) return clean
  return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`
}

function toBase64Url(input) {
  return Buffer.from(input, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function wrapBase64(utf8Text) {
  const b64 = Buffer.from(String(utf8Text || ''), 'utf8').toString('base64')
  return b64.match(/.{1,76}/g)?.join('\r\n') || ''
}

/**
 * Builds an RFC 2822 MIME message (multipart/alternative when HTML is present)
 * encoded as RFC 4648 base64url for the Gmail REST API `messages.send` endpoint.
 */
export function buildRawMimeMessage({ from, to, subject, text, html }) {
  const safeFrom = stripNewlines(String(from || '')).trim()
  const safeTo = stripNewlines(String(to || '')).trim()
  const encodedSubject = encodeMimeHeader(subject || 'Notification')
  const plainBody = String(text || '')
  const htmlBody = html ? String(html) : ''

  const headers = [
    `From: ${safeFrom}`,
    `To: ${safeTo}`,
    `Subject: ${encodedSubject}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
  ]

  let mime
  if (htmlBody) {
    const boundary = `bcg_${crypto.randomBytes(12).toString('hex')}`
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`)
    mime = [
      headers.join('\r\n'),
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64(plainBody),
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64(htmlBody),
      '',
      `--${boundary}--`,
      '',
    ].join('\r\n')
  } else {
    headers.push('Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: base64')
    mime = [headers.join('\r\n'), '', wrapBase64(plainBody), ''].join('\r\n')
  }

  return toBase64Url(mime)
}

/**
 * Exchanges the configured OAuth2 refresh token for a short-lived Gmail API access token.
 * Caches the token in memory until 60 seconds before expiry.
 */
export async function getGmailAccessToken({ forceRefresh = false, timeoutMs = 10000 } = {}) {
  if (!isGmailApiConfigured()) {
    throw new Error('Gmail API OAuth2 credentials are not configured')
  }

  const credKey = getCredentialKey()
  if (
    !forceRefresh &&
    cachedAccessToken &&
    cachedCredentialKey === credKey &&
    Date.now() < cachedTokenExpiresAt - 60000
  ) {
    return { accessToken: cachedAccessToken, scope: '' }
  }

  const body = new URLSearchParams({
    client_id: process.env.GMAIL_CLIENT_ID.trim(),
    client_secret: process.env.GMAIL_CLIENT_SECRET.trim(),
    refresh_token: process.env.GMAIL_REFRESH_TOKEN.trim(),
    grant_type: 'refresh_token',
  })

  const response = await fetch(GMAIL_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(timeoutMs),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.access_token) {
    resetGmailTokenCache()
    const reason = data.error_description || data.error || `HTTP ${response.status}`
    throw new Error(`Gmail OAuth2 token refresh failed: ${reason}`)
  }

  const expiresInSec = Number(data.expires_in) || 3600
  cachedAccessToken = data.access_token
  cachedTokenExpiresAt = Date.now() + expiresInSec * 1000
  cachedCredentialKey = credKey

  return { accessToken: cachedAccessToken, scope: String(data.scope || '') }
}

/**
 * Dispatches an email through the Gmail REST API v1 (`users.messages.send`).
 * Retries once on 401 in case a cached access token was revoked early.
 */
export async function sendGmailApiMessage({ from, to, subject, text, html, timeoutMs = 15000 }) {
  const senderAddress =
    from || (process.env.GMAIL_USER ? `"Business Craft Guide" <${process.env.GMAIL_USER.trim()}>` : '')
  const raw = buildRawMimeMessage({ from: senderAddress, to, subject, text, html })

  const attemptSend = async (forceRefresh = false) => {
    const { accessToken } = await getGmailAccessToken({ forceRefresh, timeoutMs: Math.min(timeoutMs, 10000) })
    const response = await fetch(GMAIL_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    return response
  }

  let response = await attemptSend(false)
  if (response.status === 401) {
    resetGmailTokenCache()
    response = await attemptSend(true)
  }

  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.id) {
    const reason = result?.error?.message || `HTTP ${response.status}`
    throw new Error(`Gmail API send failed: ${reason}`)
  }

  return {
    messageId: String(result.id),
    threadId: result.threadId ? String(result.threadId) : undefined,
    provider: 'gmail-api',
  }
}

/**
 * Live connectivity probe for Gmail API OAuth2 credentials.
 * Works with least-privilege `https://www.googleapis.com/auth/gmail.send` scope.
 */
export async function verifyGmailApiHealth() {
  if (!isGmailApiConfigured()) {
    return {
      ok: false,
      service: 'email-gmail-api',
      provider: 'gmail-api',
      configured: false,
      connected: false,
      message: 'Gmail API OAuth2 credentials are not configured in environment',
      timestamp: new Date().toISOString(),
    }
  }

  try {
    const { scope } = await getGmailAccessToken({ forceRefresh: true, timeoutMs: 5000 })
    const hasSendScope =
      !scope ||
      scope.includes('https://www.googleapis.com/auth/gmail.send') ||
      scope.includes('https://mail.google.com/')

    if (!hasSendScope) {
      return {
        ok: false,
        service: 'email-gmail-api',
        provider: 'gmail-api',
        configured: true,
        connected: false,
        error: 'OAuth2 token is missing the required https://www.googleapis.com/auth/gmail.send scope',
        timestamp: new Date().toISOString(),
      }
    }

    return {
      ok: true,
      service: 'email-gmail-api',
      provider: 'gmail-api',
      configured: true,
      connected: true,
      sender: process.env.GMAIL_USER.trim(),
      timestamp: new Date().toISOString(),
    }
  } catch (err) {
    return {
      ok: false,
      service: 'email-gmail-api',
      provider: 'gmail-api',
      configured: true,
      connected: false,
      error: err.message || 'Gmail API verification failed',
      timestamp: new Date().toISOString(),
    }
  }
}

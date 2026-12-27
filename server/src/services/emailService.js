import nodemailer from 'nodemailer'
import { NotificationLog } from '../models/NotificationLog.js'
import { getAgenda } from '../workers/complianceQueue.js'
import { escapeHtml } from '../utils/escapeHtml.js'
import { logger } from '../config/logger.js'
import { isGmailApiConfigured, sendGmailApiMessage, verifyGmailApiHealth } from './gmailApiService.js'

let transporter = null
let transporterSignature = ''

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
}

export function getActiveEmailProvider() {
  if (process.env.NODE_ENV === 'test') return 'test-json'
  const preferred = String(process.env.EMAIL_PROVIDER || 'auto')
    .trim()
    .toLowerCase()
  if (preferred === 'gmail' || preferred === 'gmail-api') {
    return isGmailApiConfigured() ? 'gmail-api' : 'none'
  }
  if (preferred === 'smtp') {
    return isSmtpConfigured() ? 'smtp' : 'none'
  }
  if (isGmailApiConfigured()) return 'gmail-api'
  if (isSmtpConfigured()) return 'smtp'
  return 'none'
}

export function isEmailConfigured() {
  const preferred = String(process.env.EMAIL_PROVIDER || 'auto')
    .trim()
    .toLowerCase()
  if (preferred === 'gmail' || preferred === 'gmail-api') return isGmailApiConfigured()
  if (preferred === 'smtp') return isSmtpConfigured()
  return isGmailApiConfigured() || isSmtpConfigured()
}

function resolveSmtpTransporter() {
  if (process.env.NODE_ENV === 'test') {
    if (!transporter || transporterSignature !== 'test-json') {
      transporter = nodemailer.createTransport({ jsonTransport: true })
      transporterSignature = 'test-json'
    }
    return transporter
  }

  if (!process.env.SMTP_HOST) return null
  const sig = `${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587}:${process.env.SMTP_USER || ''}`
  if (!transporter || transporterSignature !== sig) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
    transporterSignature = sig
  }
  return transporter
}

// Initialize default transporter at module load when applicable
resolveSmtpTransporter()

export function getTransporter() {
  return resolveSmtpTransporter()
}

function getDefaultFromHeader(provider) {
  const configuredFrom = (process.env.EMAIL_FROM || '').trim()
  const isDefaultPlaceholderFrom =
    !configuredFrom || /^("Business Craft Guide"\s*<)?no-reply@businesscraftguide\.com>?$/i.test(configuredFrom)

  if (provider === 'gmail-api' && process.env.GMAIL_USER?.trim()) {
    // Gmail API requires the From address to be the authenticated Gmail account or a verified Send-As alias.
    if (isDefaultPlaceholderFrom) {
      return `"Business Craft Guide" <${process.env.GMAIL_USER.trim()}>`
    }
    return configuredFrom
  }

  if (
    provider === 'smtp' &&
    /gmail\.com$/i.test(process.env.SMTP_HOST || '') &&
    process.env.SMTP_USER?.trim() &&
    isDefaultPlaceholderFrom
  ) {
    return `"Business Craft Guide" <${process.env.SMTP_USER.trim()}>`
  }

  return configuredFrom || '"Business Craft Guide" <no-reply@businesscraftguide.com>'
}

async function dispatchMail({ to, subject, text, html }) {
  const provider = getActiveEmailProvider()
  const from = getDefaultFromHeader(provider)

  if (provider === 'gmail-api') {
    return sendGmailApiMessage({ from, to, subject, text, html })
  }

  const smtp = resolveSmtpTransporter()
  if (!smtp) {
    const err = new Error('Email delivery is not configured')
    err.code = 'EMAIL_NOT_CONFIGURED'
    throw err
  }

  const result = await smtp.sendMail({
    from,
    to,
    subject,
    text,
    html: html || undefined,
  })
  return { messageId: result.messageId, provider }
}

/**
 * Strips HTML tags and converts markup to clean plain text.
 */
export function htmlToPlainText(html) {
  if (!html || typeof html !== 'string') return ''
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Wraps multiline plain text in structured HTML paragraphs.
 */
export function textToHtmlParagraphs(text) {
  if (!text || typeof text !== 'string') return ''
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((p) => {
      const sanitized = p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br />')
      return `<p style="margin: 0 0 14px; color: #1f2722; font-size: 14px; line-height: 1.6;">${sanitized}</p>`
    })
    .join('')
}

/**
 * Branded Mobile-Responsive HTML Email Template Generator
 * Uses inline CSS, brand header, table layout, and call-to-action button.
 */
export function renderEmailTemplate({ title, subtitle, contentHtml, ctaText, ctaUrl, preheader, bodyHtml } = {}) {
  // Accept legacy aliases (preheader/bodyHtml) so callers using either naming render a full body.
  subtitle = subtitle ?? preheader
  contentHtml = contentHtml ?? bodyHtml
  const brandName = 'Business Craft Guide'
  const brandTagline = 'Digital Advisory &amp; Mentorship OS'
  const ctaButtonHtml =
    ctaText && ctaUrl
      ? `
      <table border="0" cellspacing="0" cellpadding="0" style="margin: 28px 0 16px;">
        <tr>
          <td align="center" style="border-radius: 9999px; background-color: #1a382b;">
            <a href="${ctaUrl}" target="_blank" style="font-size: 13px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f6f3ee !important; text-decoration: none; border-radius: 9999px; padding: 12px 28px; display: inline-block; font-weight: 600; letter-spacing: 0.02em;">${ctaText} &rarr;</a>
          </td>
        </tr>
      </table>`
      : ''

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title || brandName}</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f6f3ee; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1f2722; -webkit-font-smoothing: antialiased; }
    table { border-collapse: separate; }
    a { color: #1a382b; }
    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; border-radius: 0 !important; }
      .content-padding { padding: 20px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f6f3ee;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f6f3ee; padding: 24px 12px;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" class="container" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2ded7; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);">
          <!-- Brand Header -->
          <tr>
            <td style="background-color: #1a382b; padding: 24px 32px; text-align: left;">
              <div style="color: #f6f3ee; font-size: 20px; font-weight: 700; margin: 0; letter-spacing: -0.02em; font-family: Georgia, serif;">${brandName}</div>
              <div style="color: #82a088; font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; margin-top: 4px; font-weight: 600;">${brandTagline}</div>
            </td>
          </tr>
          <!-- Body Content -->
          <tr>
            <td class="content-padding" style="padding: 32px; line-height: 1.6; font-size: 14px; color: #1f2722;">
              ${title ? `<h1 style="font-size: 20px; font-weight: 700; color: #1a382b; margin: 0 0 8px 0; font-family: Georgia, serif;">${title}</h1>` : ''}
              ${subtitle ? `<p style="color: #556058; font-size: 13px; margin: 0 0 20px 0; font-weight: 500;">${subtitle}</p>` : ''}
              ${contentHtml || ''}
              ${ctaButtonHtml}
            </td>
          </tr>
          <!-- Brand Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #faf9f6; border-top: 1px solid #e2ded7; font-size: 11px; color: #727c75; text-align: center; line-height: 1.5;">
              <p style="margin: 0; font-weight: 500;">Business Craft Guide · Lahore · Karachi · Islamabad</p>
              <p style="margin: 4px 0 0; color: #949e97;">This is an automated operational notification regarding your account. Please do not reply directly to this message.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * Renders a structured OTP verification email template with a prominent numeric code box.
 */
export function renderAuthCodeEmail({ name, code, purposeTitle, expiryMinutes = 15, introText, ctaText, ctaUrl }) {
  const safeName = escapeHtml(name || 'Founder')
  const safeCode = escapeHtml(code)
  const safeTitle = escapeHtml(purposeTitle || 'Verification Code')
  const safeIntro = introText
    ? escapeHtml(introText)
    : 'Please use the following 6-digit verification code to complete your security verification:'
  const contentHtml = `
    <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">
      Hello ${safeName},
    </p>
    <p style="margin: 0 0 20px; color: #1f2722; font-size: 14px; line-height: 1.6;">
      ${safeIntro}
    </p>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 24px 0;">
      <tr>
        <td align="center">
          <div style="display: inline-block; background-color: #f6f3ee; border: 1.5px dashed #82a088; border-radius: 12px; padding: 18px 36px; text-align: center;">
            <div style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #1a382b;">
              ${safeCode}
            </div>
            <div style="margin-top: 8px; font-size: 11px; color: #556058; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 600;">
              Expires in ${Number(expiryMinutes) || 15} minutes
            </div>
          </div>
        </td>
      </tr>
    </table>
    <p style="margin: 20px 0 0; color: #727c75; font-size: 12px; line-height: 1.5;">
      Security Notice: Never share this verification code with anyone. Business Craft Guide representatives will never ask for your one-time code.
    </p>
  `
  return renderEmailTemplate({
    title: safeTitle,
    subtitle: 'Security Passcode for Business Craft Guide',
    contentHtml,
    ctaText,
    ctaUrl,
  })
}

/**
 * Renders a structured statutory compliance deadline reminder email.
 */
export function renderComplianceReminderTemplate({
  title,
  agency,
  dueDate,
  daysLeft,
  applicability,
  penaltyInfo,
  desc,
  ctaUrl,
}) {
  const safeTitle = escapeHtml(title)
  const safeAgency = escapeHtml(agency)
  const safeDueDate = escapeHtml(dueDate)
  const safeDaysLeft = escapeHtml(daysLeft)
  const safeApplicability = escapeHtml(applicability)
  const safePenalty = escapeHtml(penaltyInfo || 'Statutory fines and late-filing surcharges apply')
  const safeDesc = desc ? escapeHtml(desc) : ''
  const contentHtml = `
    <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">
      This is an automated regulatory filing reminder for your enterprise. Please review the statutory deadline below:
    </p>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse: collapse; margin: 16px 0; font-size: 13px; background-color: #faf9f6; border-radius: 8px; border: 1px solid #e2ded7;">
      <tr style="border-bottom: 1px solid #e2ded7;">
        <td style="padding: 10px 14px; color: #556058; width: 35%; font-weight: 600;">Regulatory Agency</td>
        <td style="padding: 10px 14px; color: #1a382b; font-weight: 600;">${safeAgency}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2ded7;">
        <td style="padding: 10px 14px; color: #556058; font-weight: 600;">Statutory Due Date</td>
        <td style="padding: 10px 14px; color: #1a382b; font-weight: 700;">${safeDueDate} (${safeDaysLeft} days remaining)</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2ded7;">
        <td style="padding: 10px 14px; color: #556058; font-weight: 600;">Target Applicability</td>
        <td style="padding: 10px 14px; color: #1f2722;">${safeApplicability}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; color: #556058; font-weight: 600;">Non-compliance Penalty</td>
        <td style="padding: 10px 14px; color: #8c2828; font-weight: 600;">${safePenalty}</td>
      </tr>
    </table>
    ${safeDesc ? `<p style="margin: 16px 0 12px; color: #1f2722; font-size: 13px; line-height: 1.6;">${safeDesc}</p>` : ''}
    <p style="margin: 12px 0 0; color: #556058; font-size: 12px; line-height: 1.5;">
      Ensure all documentation, board resolutions, and tax returns are reconciled before the statutory deadline to prevent late-filing penalties.
    </p>
  `

  return renderEmailTemplate({
    // The shared template inserts title and subtitle as HTML, so pass escaped values.
    title: `Statutory Filing Alert: ${safeTitle}`,
    subtitle: `${safeAgency} Compliance Notice — Due in ${safeDaysLeft} Days`,
    contentHtml,
    ctaText: 'Open Compliance Radar',
    ctaUrl: ctaUrl || `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/app/compliance`,
  })
}

/**
 * Check if a reminder has already been dispatched for this user, deadline, and cycle
 */
export async function hasReminderBeenSent(userId, deadlineId, reminderDay, targetDueDate = null) {
  const pendingThreshold = new Date(Date.now() - 15 * 60 * 1000)
  // Both conditions must apply, so they are combined with $and (a duplicate `$or` key in an
  // object literal silently overwrote the deadline filter, suppressing reminders across deadlines).
  const andConditions = [
    { $or: [{ 'metadata.deadlineId': String(deadlineId) }, { 'metadata.deadlineId': deadlineId }] },
    {
      $or: [{ status: { $in: ['SENT', 'DELIVERED'] } }, { status: 'PENDING', createdAt: { $gte: pendingThreshold } }],
    },
  ]
  if (targetDueDate) {
    andConditions.push({
      $or: [{ 'metadata.targetDueDate': targetDueDate }, { 'metadata.targetDueDate': { $exists: false } }],
    })
  }
  const query = {
    user: userId,
    type: `COMPLIANCE_REMINDER_${reminderDay}D`,
    'metadata.reminderDay': reminderDay,
    $and: andConditions,
  }
  const existing = await NotificationLog.findOne(query)
  return Boolean(existing)
}

/**
 * Enterprise Email Dispatcher with Persistent Logging and Agenda Retry Scheduling
 */
export async function sendEmail({
  to,
  subject,
  text,
  html,
  type = 'ACCOUNT_NOTICE',
  metadata = {},
  userId = null,
  idempotencyKey,
}) {
  try {
    // Standardize HTML and clean plain text alternates
    const finalHtml =
      html || (text ? renderEmailTemplate({ title: subject, contentHtml: textToHtmlParagraphs(text) }) : null)
    const finalText = text || (finalHtml ? htmlToPlainText(finalHtml) : subject)

    // One-time codes must never be persisted in clear text: they are hashed on the user record,
    // and the notification log is readable through the notifications API and data export.
    // (?<![#\w]) keeps six-digit hex colours such as #556058 in the HTML template from matching.
    const SECRET_CODE_PATTERN = /(?<![#\w])\d{6}\b/g
    const containsSecretCode = type === 'ACCOUNT_NOTICE' && /(?<![#\w])\d{6}\b/.test(String(finalText || ''))
    const redact = (value) =>
      containsSecretCode && typeof value === 'string' ? value.replace(SECRET_CODE_PATTERN, '[redacted code]') : value
    const logMessage = redact(String(finalText || subject))
    const storedHtml = redact(finalHtml)

    let log
    if (idempotencyKey) {
      log = await NotificationLog.findOne({ idempotencyKey })
      if (log) {
        if (log.status !== 'FAILED') {
          return { success: false, skipped: true, logId: log._id }
        }
        log = await NotificationLog.findOneAndUpdate(
          { _id: log._id, status: 'FAILED' },
          { $set: { status: 'PENDING', metadata } },
          { returnDocument: 'after' }
        )
        if (!log) return { success: false, skipped: true }
      }
    }

    if (!log) {
      log = new NotificationLog({
        user: userId,
        recipientEmail: to,
        type,
        subject,
        message: logMessage,
        htmlMessage: storedHtml,
        metadata: {
          ...metadata,
          ...(containsSecretCode
            ? { containsSecretCode: true }
            : { payload: { to, subject, text: finalText, html: finalHtml, type, userId } }),
        },
        idempotencyKey,
        status: 'PENDING',
        retryCount: 0,
        // Code-bearing messages cannot be replayed from the redacted log; the user requests a new code instead.
        maxRetries: containsSecretCode ? 0 : 3,
        sentAt: null,
      })
      try {
        await log.save()
      } catch (saveError) {
        if (saveError.code === 11000 && idempotencyKey) {
          return { success: false, skipped: true }
        }
        throw saveError
      }
    }

    const activeProvider = getActiveEmailProvider()
    if (activeProvider === 'none') {
      log.status = 'FAILED'
      log.lastError = 'Email delivery is not configured (set Gmail API or SMTP credentials)'
      log.metadata = { ...log.metadata, deliveryError: log.lastError }
      await log.save()
      return { success: false, logId: log._id, error: 'Email delivery is not configured' }
    }

    try {
      const result = await dispatchMail({
        to,
        subject,
        text: finalText,
        html: finalHtml || undefined,
      })
      log.status = 'DELIVERED'
      log.sentAt = new Date()
      log.nextRetryAt = null
      log.metadata = { ...log.metadata, messageId: result.messageId, provider: result.provider }
      await log.save()

      logger.info(
        { logId: String(log._id), type, status: log.status, provider: result.provider },
        '[Notification Service] Email dispatched'
      )

      return {
        success: true,
        logId: log._id,
        recipient: to,
        provider: result.provider,
        deliveredAt: log.sentAt,
      }
    } catch (smtpErr) {
      logger.error({ err: smtpErr }, '[Notification Service] SMTP dispatch error')
      log.status = 'FAILED'
      log.lastError = smtpErr.message
      log.metadata = { ...log.metadata, smtpError: smtpErr.message }

      if (log.maxRetries === 0) {
        log.status = 'DEAD_LETTER'
        log.nextRetryAt = null
        await log.save()
        return { success: false, logId: log._id, error: smtpErr.message }
      }

      // Schedule first exponential retry via Agenda if within maxRetries
      const delays = [60, 300, 900]
      const delaySec = delays[log.retryCount] || 900
      log.nextRetryAt = new Date(Date.now() + delaySec * 1000)
      await log.save()

      try {
        const agenda = getAgenda()
        if (agenda) {
          await agenda.schedule(`in ${delaySec} seconds`, 'retry-transactional-email', { logId: String(log._id) })
        }
      } catch (schedErr) {
        logger.warn(`[Notification Service] Could not schedule Agenda retry: ${schedErr.message}`)
      }

      return {
        success: false,
        logId: log._id,
        error: smtpErr.message,
      }
    }
  } catch (err) {
    logger.error({ err }, '[Notification Service] Failed to log/dispatch email')
    return {
      success: false,
      error: err.message,
    }
  }
}

/**
 * Agenda-invoked transactional email retry worker with exponential backoff and dead-letter handling.
 */
export async function processEmailRetry(logId) {
  try {
    const log = await NotificationLog.findById(logId)
    if (!log) return { success: false, reason: 'not_found' }
    if (log.status === 'DELIVERED') return { success: true, reason: 'already_delivered' }

    if (log.retryCount >= log.maxRetries) {
      log.status = 'DEAD_LETTER'
      log.nextRetryAt = null
      log.lastError = `Exceeded maximum retry attempts (${log.maxRetries})`
      await log.save()
      logger.warn({ logId: String(log._id) }, '[Notification Service] Email moved to DEAD_LETTER')
      return { success: false, reason: 'dead_letter' }
    }

    log.retryCount += 1
    const payload = log.metadata?.payload || {
      to: log.recipientEmail,
      subject: log.subject,
      text: log.message,
      html: log.htmlMessage,
    }

    const activeProvider = getActiveEmailProvider()
    if (activeProvider === 'none') {
      log.lastError = 'Email delivery is not configured'
      if (log.retryCount >= log.maxRetries) {
        log.status = 'DEAD_LETTER'
        log.nextRetryAt = null
      } else {
        const delays = [60, 300, 900]
        const delaySec = delays[log.retryCount] || 900
        log.nextRetryAt = new Date(Date.now() + delaySec * 1000)
      }
      await log.save()
      return { success: false, reason: 'transporter_unavailable' }
    }

    try {
      const result = await dispatchMail({
        to: payload.to,
        subject: payload.subject,
        text: payload.text || '',
        html: payload.html || undefined,
      })
      log.status = 'DELIVERED'
      log.sentAt = new Date()
      log.nextRetryAt = null
      log.metadata = { ...log.metadata, messageId: result.messageId, provider: result.provider }
      await log.save()
      logger.info(
        { logId: String(log._id), attempt: log.retryCount, provider: result.provider },
        '[Notification Service] Email retry delivered'
      )
      return { success: true, logId: log._id }
    } catch (smtpErr) {
      log.lastError = smtpErr.message
      if (log.retryCount >= log.maxRetries) {
        log.status = 'DEAD_LETTER'
        log.nextRetryAt = null
        logger.warn(
          { logId: String(log._id) },
          '[Notification Service] Email exceeded max retries; moved to DEAD_LETTER'
        )
      } else {
        const delays = [60, 300, 900]
        const delaySec = delays[log.retryCount] || 900
        log.nextRetryAt = new Date(Date.now() + delaySec * 1000)
        try {
          const agenda = getAgenda()
          if (agenda) {
            await agenda.schedule(`in ${delaySec} seconds`, 'retry-transactional-email', { logId: String(log._id) })
          }
        } catch (schedErr) {
          logger.warn(`[Notification Service] Failed to schedule next Agenda retry: ${schedErr.message}`)
        }
      }
      await log.save()
      return { success: false, error: smtpErr.message }
    }
  } catch (err) {
    logger.error({ err }, `[Notification Service] processEmailRetry critical error for ${logId}`)
    return { success: false, error: err.message }
  }
}

/**
 * Health Check Probe for Email Delivery (Gmail API OAuth2 or SMTP).
 * Strictly avoids exposing passwords, refresh tokens, or sensitive secrets.
 */
export async function verifyEmailHealth() {
  if (process.env.NODE_ENV === 'test') {
    return {
      ok: true,
      service: 'email-smtp',
      provider: 'test-json',
      configured: true,
      connected: true,
      transport: 'test-json',
      timestamp: new Date().toISOString(),
    }
  }

  const provider = getActiveEmailProvider()
  if (provider === 'gmail-api') {
    return verifyGmailApiHealth()
  }

  if (!isEmailConfigured()) {
    return {
      ok: false,
      service: 'email-smtp',
      provider: 'none',
      configured: false,
      connected: false,
      message: 'Email credentials (Gmail API or SMTP) are not configured in environment',
      timestamp: new Date().toISOString(),
    }
  }

  const smtp = resolveSmtpTransporter()
  if (!smtp) {
    return {
      ok: false,
      service: 'email-smtp',
      provider: 'smtp',
      configured: true,
      connected: false,
      error: 'Transporter is not initialized',
      timestamp: new Date().toISOString(),
    }
  }

  try {
    // 5-second timeout probe
    await Promise.race([
      smtp.verify(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('SMTP verify timed out after 5000ms')), 5000)),
    ])

    return {
      ok: true,
      service: 'email-smtp',
      provider: 'smtp',
      configured: true,
      connected: true,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      timestamp: new Date().toISOString(),
    }
  } catch (err) {
    return {
      ok: false,
      service: 'email-smtp',
      provider: 'smtp',
      configured: true,
      connected: false,
      error: 'SMTP connection failed: ' + (err.message || 'Unknown error'),
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      timestamp: new Date().toISOString(),
    }
  }
}

import 'dotenv/config'
import crypto from 'node:crypto'
import {
  getActiveEmailProvider,
  isEmailConfigured,
  renderAuthCodeEmail,
  verifyEmailHealth,
} from '../services/emailService.js'
import { sendGmailApiMessage } from '../services/gmailApiService.js'
import nodemailer from 'nodemailer'

/**
 * Live OTP email delivery diagnostic script.
 * Usage: npm run test:email --prefix server -- recipient@example.com
 */
async function main() {
  const recipient = (process.argv[2] || '').trim()
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    console.error('Usage: npm run test:email --prefix server -- recipient@example.com')
    process.exit(1)
  }

  if (!isEmailConfigured()) {
    console.error(
      'ERROR: Neither Gmail API (GMAIL_CLIENT_ID/SECRET/REFRESH_TOKEN/USER) nor SMTP (SMTP_HOST/USER/PASS) is configured in server/.env.'
    )
    process.exit(1)
  }

  const provider = getActiveEmailProvider()
  console.log(`Active email provider: ${provider}`)

  const health = await verifyEmailHealth()
  if (!health.ok) {
    console.error('Health check failed:', health.error || health.message)
    process.exit(1)
  }
  console.log('Provider health check passed:', JSON.stringify(health))

  const testOtp = crypto.randomInt(100000, 1000000).toString()
  const subject = 'OTP Delivery Verification — Business Craft Guide'
  const text = `Your test 6-digit verification code is: ${testOtp}\n\nThis confirms live OTP email delivery via ${provider}.`
  const html = renderAuthCodeEmail({
    name: 'Founder',
    code: testOtp,
    purposeTitle: 'OTP Delivery Verification',
    expiryMinutes: 15,
    introText: `Live OTP delivery test via ${provider}. Enter this 6-digit code if prompted:`,
  })

  if (provider === 'gmail-api') {
    const sender = `"Business Craft Guide" <${process.env.GMAIL_USER.trim()}>`
    const result = await sendGmailApiMessage({ from: sender, to: recipient, subject, text, html })
    console.log(`SUCCESS: OTP test email delivered to ${recipient} via Gmail API (messageId: ${result.messageId}).`)
    return
  }

  const smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  const from =
    process.env.EMAIL_FROM && !/no-reply@businesscraftguide\.com/i.test(process.env.EMAIL_FROM)
      ? process.env.EMAIL_FROM
      : `"Business Craft Guide" <${process.env.SMTP_USER}>`
  const info = await smtp.sendMail({ from, to: recipient, subject, text, html })
  console.log(`SUCCESS: OTP test email delivered to ${recipient} via SMTP (messageId: ${info.messageId}).`)
}

main().catch((err) => {
  console.error('Delivery test failed:', err.message)
  process.exit(1)
})

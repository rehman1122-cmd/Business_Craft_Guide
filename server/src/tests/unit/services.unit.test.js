/**
 * UT-MAIL / UT-PAY / UT-ZOOM / UT-AI / UT-PDF / UT-WRK / UT-SLOT:
 * service-layer modules with external systems (SMTP, MongoDB, JazzCash, Zoom, LLMs) stubbed.
 */
import './_setup.js'
import { describe, it, mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { Writable } from 'node:stream'

import {
  renderEmailTemplate,
  renderAuthCodeEmail,
  renderComplianceReminderTemplate,
  htmlToPlainText,
  textToHtmlParagraphs,
  hasReminderBeenSent,
  sendEmail,
  processEmailRetry,
  isEmailConfigured,
} from '../../services/emailService.js'
import {
  isGmailApiConfigured,
  buildRawMimeMessage,
  sendGmailApiMessage,
  verifyGmailApiHealth,
  resetGmailTokenCache,
} from '../../services/gmailApiService.js'
import { NotificationLog } from '../../models/NotificationLog.js'
import {
  jazzCashSignature,
  verifyJazzCashSignature,
  createJazzCashCheckout,
  isJazzCashConfigured,
} from '../../services/jazzCashService.js'
import { isZoomConfigured, createZoomMeeting } from '../../services/zoomService.js'
import { generateResponse } from '../../utils/advisorEngine.js'
import { dispatchDeepThinkingQuery } from '../../utils/deepThinkingAdvisor.js'
import {
  generateBusinessPlanPdf,
  generateCapexReportPdf,
  buildSensitivityScenarios,
  containsArabic,
  selectFont,
  formatDomainLabel,
  humanizeQuestionKey,
} from '../../utils/pdfGenerator.js'
import { runComplianceScan } from '../../workers/complianceWorker.js'
import { ComplianceDeadline } from '../../models/ComplianceDeadline.js'
import { User } from '../../models/User.js'
import { BusinessProfile } from '../../models/BusinessProfile.js'
import { MentorProfile } from '../../models/MentorProfile.js'
import { Booking } from '../../models/Booking.js'
import {
  getZonedParts,
  getUtcDateFromZoned,
  slotFitsAvailability,
  generateMentorUtcSlots,
} from '../../routes/mentors.js'
import { q, oid } from './_setup.js'

afterEach(() => mock.restoreAll())

describe('UT-MAIL: Email rendering and dispatch (services/emailService.js)', () => {
  it('UT-MAIL-01 renders the branded template with title, subtitle, body and CTA', () => {
    const html = renderEmailTemplate({
      title: 'Hello',
      subtitle: 'Sub',
      contentHtml: '<p>BODY</p>',
      ctaText: 'Go',
      ctaUrl: 'https://x.pk',
    })
    assert.match(html, /<!DOCTYPE html>/)
    for (const fragment of ['Hello', 'Sub', '<p>BODY</p>', 'href="https://x.pk"', 'Go &rarr;'])
      assert.ok(html.includes(fragment), fragment)
  })

  it('UT-MAIL-02 [regression BUG-01] legacy preheader/bodyHtml keys still render a body', () => {
    const html = renderEmailTemplate({
      title: 'Security Alert',
      preheader: 'PRE-HEADER',
      bodyHtml: '<p>LEGACY-BODY</p>',
    })
    assert.ok(html.includes('LEGACY-BODY'), 'email body must not be empty')
    assert.ok(html.includes('PRE-HEADER'))
  })

  it('UT-MAIL-03 escapes user-supplied values in the one-time code email', () => {
    const html = renderAuthCodeEmail({ name: '<script>x</script>', code: '123456', purposeTitle: 'Code' })
    assert.ok(!html.includes('<script>x</script>'))
    assert.ok(html.includes('&lt;script&gt;'))
    assert.ok(html.includes('123456'))
  })

  it('UT-MAIL-04 escapes deadline fields in compliance reminders', () => {
    const html = renderComplianceReminderTemplate({
      title: 'T',
      agency: '<b>FBR</b>',
      dueDate: '18th',
      daysLeft: 3,
      applicability: 'All',
    })
    assert.ok(html.includes('&lt;b&gt;FBR&lt;/b&gt;'))
    assert.ok(html.includes('3 days remaining'))
  })

  it('UT-MAIL-04b [regression BUG-25] escapes the deadline title and agency in the email heading', () => {
    const html = renderComplianceReminderTemplate({
      title: '<img src=x onerror=alert(1)>',
      agency: '<b>FBR</b>',
      dueDate: '18th',
      daysLeft: 3,
      desc: '<script>evil()</script> Filing note',
    })
    assert.ok(!html.includes('<img src=x'), 'title must not inject markup')
    assert.ok(html.includes('Statutory Filing Alert: &lt;img'))
    assert.ok(!html.includes('<b>FBR</b> Compliance Notice'))
    assert.ok(!html.includes('<script>evil()</script>'), 'desc must be escaped')
    assert.ok(html.includes('&lt;script&gt;evil()&lt;/script&gt;'))
  })

  it('UT-MAIL-05 converts between HTML and plain text', () => {
    assert.equal(htmlToPlainText('<style>x{}</style><p>A &amp; B</p><ul><li>one</li></ul>'), 'A & B\n\n- one')
    assert.equal(htmlToPlainText(null), '')
    assert.equal(textToHtmlParagraphs('a<b\n\nc').split('</p>').length - 1, 2)
    assert.ok(textToHtmlParagraphs('a<b').includes('a&lt;b'))
  })

  it('UT-MAIL-06 [regression BUG-02] reminder de-duplication is scoped to the deadline', async () => {
    let captured
    mock.method(NotificationLog, 'findOne', async (query) => {
      captured = query
      return null
    })
    const deadlineId = oid()
    await hasReminderBeenSent(oid(), deadlineId, 14, '2027-01-18')
    const serialized = JSON.stringify(captured)
    assert.ok(serialized.includes(String(deadlineId)), 'query must filter on the deadline id')
    assert.ok(Array.isArray(captured.$and))
    assert.ok(
      captured.$and.some((c) => c.$or?.some((x) => x['metadata.deadlineId'])),
      'deadline filter present'
    )
    assert.ok(
      captured.$and.some((c) => c.$or?.some((x) => x.status)),
      'status filter present'
    )
    assert.ok(
      captured.$and.some((c) => c.$or?.some((x) => x['metadata.targetDueDate'])),
      'cycle filter present'
    )
  })

  it('UT-MAIL-07 [regression BUG-03] one-time codes are never persisted in the notification log', async () => {
    const saved = []
    mock.method(NotificationLog.prototype, 'save', async function save() {
      saved.push(this.toObject())
      return this
    })
    const html = renderAuthCodeEmail({ name: 'Ali', code: '482913', purposeTitle: 'Account Deletion Code' })
    const result = await sendEmail({
      to: 'ali@x.pk',
      subject: 'Code',
      text: 'Your code is 482913',
      html,
      type: 'ACCOUNT_NOTICE',
      metadata: { purpose: 'account_deletion' },
    })
    assert.equal(result.success, true, 'test JSON transport delivers')
    const stored = JSON.stringify(saved)
    assert.ok(!stored.includes('482913'), 'code must be redacted everywhere in the stored log')
    assert.ok(stored.includes('[redacted code]'))
    assert.ok(stored.includes('#556058'), 'hex colours in the template are left intact')
    const last = saved.at(-1)
    assert.equal(last.metadata.payload, undefined)
    assert.equal(last.maxRetries, 0)
  })

  it('UT-MAIL-08 non-secret notices keep their retry payload', async () => {
    const saved = []
    mock.method(NotificationLog.prototype, 'save', async function save() {
      saved.push(this.toObject())
      return this
    })
    await sendEmail({ to: 'a@x.pk', subject: 'Reminder', text: 'Your filing is due', type: 'COMPLIANCE_REMINDER_14D' })
    const last = saved.at(-1)
    assert.equal(last.metadata.payload.to, 'a@x.pk')
    assert.equal(last.maxRetries, 3)
    assert.equal(last.status, 'DELIVERED')
  })

  it('UT-MAIL-09 idempotency key suppresses a second send', async () => {
    mock.method(NotificationLog, 'findOne', async () => ({ _id: oid(), status: 'DELIVERED' }))
    const r = await sendEmail({ to: 'a@x.pk', subject: 'S', text: 't', idempotencyKey: 'k1' })
    assert.equal(r.skipped, true)
  })

  it('UT-MAIL-10 retry worker dead-letters messages beyond maxRetries', async () => {
    const log = {
      _id: oid(),
      status: 'FAILED',
      retryCount: 0,
      maxRetries: 0,
      recipientEmail: 'a@x.pk',
      save: async () => {},
    }
    mock.method(NotificationLog, 'findById', async () => log)
    const r = await processEmailRetry(log._id)
    assert.equal(r.reason, 'dead_letter')
    assert.equal(log.status, 'DEAD_LETTER')
  })

  it('UT-MAIL-11 reports SMTP as unconfigured without credentials', () => {
    assert.equal(isEmailConfigured(), false)
  })
})

describe('UT-GMAIL: Gmail REST API v1 OAuth2 OTP delivery (services/gmailApiService.js)', () => {
  const gmailEnv = {
    GMAIL_CLIENT_ID: '123456.apps.googleusercontent.com',
    GMAIL_CLIENT_SECRET: 'GOCSPX-test-secret-value',
    GMAIL_REFRESH_TOKEN: '1//0g-test-refresh-token',
    GMAIL_USER: 'otp@businesscraftguide.com',
  }

  const withGmailEnv = async (fn) => {
    const saved = {}
    for (const [k, v] of Object.entries(gmailEnv)) {
      saved[k] = process.env[k]
      process.env[k] = v
    }
    resetGmailTokenCache()
    try {
      return await fn()
    } finally {
      resetGmailTokenCache()
      for (const k of Object.keys(gmailEnv)) {
        if (saved[k] === undefined) delete process.env[k]
        else process.env[k] = saved[k]
      }
    }
  }

  it('UT-GMAIL-01 detects Gmail API configuration and rejects placeholder values', async () => {
    assert.equal(isGmailApiConfigured(), false)
    assert.equal(isEmailConfigured(), false)
    await withGmailEnv(async () => {
      assert.equal(isGmailApiConfigured(), true)
      assert.equal(isEmailConfigured(), true)
      process.env.GMAIL_REFRESH_TOKEN = 'your-refresh-token'
      assert.equal(isGmailApiConfigured(), false)
    })
  })

  it('UT-GMAIL-02 builds RFC 2822 base64url MIME message with UTF-8 subject and header-injection stripping', () => {
    const raw = buildRawMimeMessage({
      from: '"Business Craft Guide" <otp@businesscraftguide.com>',
      to: 'founder@example.com\r\nBcc: attacker@evil.test',
      subject: 'Password Reset Code — Business Craft Guide',
      text: 'Your 6-digit code is 654321',
      html: '<p>Your 6-digit code is <strong>654321</strong></p>',
    })
    assert.ok(!raw.includes('+') && !raw.includes('/') && !raw.includes('='), 'must be URL-safe base64url')
    const decoded = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
    assert.match(decoded, /^From: "Business Craft Guide" <otp@businesscraftguide\.com>/m)
    assert.ok(!decoded.includes('\r\nBcc: attacker@evil.test'), 'must neutralize CRLF header injection')
    assert.match(decoded, /^Subject: =\?UTF-8\?B\?/m, 'non-ASCII em-dash subject is RFC 2047 encoded')
    assert.match(decoded, /Content-Type: multipart\/alternative;/)
    assert.match(decoded, /Content-Type: text\/plain; charset="UTF-8"/)
    assert.match(decoded, /Content-Type: text\/html; charset="UTF-8"/)
  })

  it('UT-GMAIL-03 exchanges refresh token, caches access token, and retries once on 401', async () => {
    await withGmailEnv(async () => {
      let tokenCalls = 0
      let sendCalls = 0
      mock.method(globalThis, 'fetch', async (url, init) => {
        const u = String(url)
        if (u.includes('oauth2.googleapis.com/token')) {
          tokenCalls += 1
          assert.equal(init.method, 'POST')
          return {
            ok: true,
            status: 200,
            json: async () => ({
              access_token: `gmail-tok-${tokenCalls}`,
              expires_in: 3600,
              scope: 'https://www.googleapis.com/auth/gmail.send',
            }),
          }
        }
        if (u.includes('gmail.googleapis.com/gmail/v1/users/me/messages/send')) {
          sendCalls += 1
          // Force a 401 on the second send to verify transparent token refresh retry
          if (sendCalls === 2) {
            return { ok: false, status: 401, json: async () => ({ error: { message: 'Token expired' } }) }
          }
          const payload = JSON.parse(init.body)
          assert.ok(typeof payload.raw === 'string' && payload.raw.length > 20)
          return { ok: true, status: 200, json: async () => ({ id: `msg-${sendCalls}`, threadId: 'thr-1' }) }
        }
        throw new Error(`Unexpected URL: ${u}`)
      })

      const first = await sendGmailApiMessage({
        to: 'founder@example.com',
        subject: 'OTP Code',
        text: 'Code: 123456',
      })
      assert.equal(first.provider, 'gmail-api')
      assert.equal(first.messageId, 'msg-1')
      assert.equal(tokenCalls, 1)

      // Second call uses cached token, hits 401, refreshes token, and succeeds on retry
      const second = await sendGmailApiMessage({
        to: 'founder@example.com',
        subject: 'OTP Code 2',
        text: 'Code: 654321',
      })
      assert.equal(second.messageId, 'msg-3')
      assert.equal(tokenCalls, 2)
      assert.equal(sendCalls, 3)
    })
  })

  it('UT-GMAIL-04 verifies Gmail API health with least-privilege gmail.send scope', async () => {
    await withGmailEnv(async () => {
      mock.method(globalThis, 'fetch', async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'ok-token',
          expires_in: 3600,
          scope: 'https://www.googleapis.com/auth/gmail.send',
        }),
      }))
      const ok = await verifyGmailApiHealth()
      assert.equal(ok.ok, true)
      assert.equal(ok.provider, 'gmail-api')
      assert.equal(ok.sender, 'otp@businesscraftguide.com')

      mock.restoreAll()
      mock.method(globalThis, 'fetch', async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'wrong-scope-token',
          expires_in: 3600,
          scope: 'https://www.googleapis.com/auth/userinfo.email',
        }),
      }))
      const badScope = await verifyGmailApiHealth()
      assert.equal(badScope.ok, false)
      assert.match(badScope.error, /gmail\.send/)
    })
  })
})

describe('UT-PAY: JazzCash hosted checkout (services/jazzCashService.js)', () => {
  const env = {
    JAZZCASH_MERCHANT_ID: 'MC1',
    JAZZCASH_PASSWORD: 'pw',
    JAZZCASH_INTEGRITY_SALT: 'salt-0123456789',
    JAZZCASH_PAYMENT_URL: 'https://sandbox.jazzcash.com.pk/pay',
    PUBLIC_API_URL: 'https://api.bcg.pk',
  }
  const withEnv = (fn) => {
    const saved = {}
    for (const [k, val] of Object.entries(env)) {
      saved[k] = process.env[k]
      process.env[k] = val
    }
    try {
      return fn()
    } finally {
      for (const k of Object.keys(env)) {
        if (saved[k] === undefined) delete process.env[k]
        else process.env[k] = saved[k]
      }
    }
  }

  it('UT-PAY-01 signs sorted, non-empty pp* fields with HMAC-SHA256 (uppercase hex)', () => {
    const sig = jazzCashSignature({ pp_b: '2', pp_a: '1', pp_empty: '', other: 'x' }, 'salt')
    assert.match(sig, /^[A-F0-9]{64}$/)
    assert.equal(
      sig,
      jazzCashSignature({ pp_a: '1', pp_b: '2' }, 'salt'),
      'order and empty/non-pp fields do not matter'
    )
  })

  it('UT-PAY-02 verifies genuine callbacks and rejects tampered ones', () =>
    withEnv(() => {
      const fields = { pp_Amount: '150000', pp_TxnRefNo: 'T1', pp_ResponseCode: '000' }
      fields.pp_SecureHash = jazzCashSignature(fields)
      assert.equal(verifyJazzCashSignature(fields), true)
      assert.equal(verifyJazzCashSignature({ ...fields, pp_Amount: '1' }), false)
      assert.equal(verifyJazzCashSignature({ ...fields, pp_SecureHash: 'zz' }), false)
    }))

  it('UT-PAY-03 is only configured with HTTPS, non-placeholder endpoints', () => {
    assert.equal(isJazzCashConfigured(), false)
    withEnv(() => assert.equal(isJazzCashConfigured(), true))
    withEnv(() => {
      process.env.PUBLIC_API_URL = 'http://localhost:5001'
      assert.equal(isJazzCashConfigured(), false)
    })
  })

  it('UT-PAY-04 builds a signed checkout whose expiry never exceeds the 15-minute hold', () =>
    withEnv(() => {
      const booking = { paymentExpiresAt: new Date(Date.now() + 5 * 60 * 1000) }
      const { action, fields } = createJazzCashCheckout({
        booking,
        bookingId: oid(),
        transactionReference: 'T123',
        amountMinor: 150000,
      })
      assert.equal(action, env.JAZZCASH_PAYMENT_URL)
      assert.equal(fields.pp_Amount, '150000')
      assert.equal(fields.pp_TxnCurrency, 'PKR')
      assert.equal(fields.pp_ReturnURL, 'https://api.bcg.pk/api/mentors/jazzcash/return')
      assert.equal(verifyJazzCashSignature(fields), true)
      assert.ok(
        fields.pp_TxnExpiryDateTime <=
          booking.paymentExpiresAt
            .toISOString()
            .replace(/[-:TZ.]/g, '')
            .slice(0, 14)
      )
    }))
})

describe('UT-ZOOM: Zoom Server-to-Server provisioning (services/zoomService.js)', () => {
  it('UT-ZOOM-01 creates a waiting-room meeting using a cached OAuth token', async () => {
    Object.assign(process.env, {
      ZOOM_ACCOUNT_ID: 'a',
      ZOOM_CLIENT_ID: 'b',
      ZOOM_CLIENT_SECRET: 'c',
      ZOOM_HOST_USER_ID: 'host@x',
    })
    assert.equal(isZoomConfigured(), true)
    const calls = []
    mock.method(globalThis, 'fetch', async (url, init) => {
      calls.push(String(url))
      if (String(url).includes('oauth/token'))
        return { ok: true, status: 200, json: async () => ({ access_token: 'tok', expires_in: 3600 }) }
      const body = JSON.parse(init.body)
      assert.equal(body.settings.waiting_room, true)
      return {
        ok: true,
        status: 201,
        json: async () => ({
          id: 99,
          join_url: 'https://zoom.us/j/99',
          start_url: 'https://zoom.us/s/99',
          password: 'pw',
        }),
      }
    })
    const booking = { scheduledStartUtc: new Date('2030-01-01T10:00:00Z'), durationMins: 45 }
    const m1 = await createZoomMeeting(booking)
    await createZoomMeeting(booking)
    assert.deepEqual(m1, {
      meetingId: '99',
      joinUrl: 'https://zoom.us/j/99',
      hostStartUrl: 'https://zoom.us/s/99',
      passcode: 'pw',
    })
    assert.equal(calls.filter((u) => u.includes('oauth/token')).length, 1, 'token is cached')
    for (const k of ['ZOOM_ACCOUNT_ID', 'ZOOM_CLIENT_ID', 'ZOOM_CLIENT_SECRET', 'ZOOM_HOST_USER_ID'])
      delete process.env[k]
  })
})

describe('UT-AI: Advisor engines (utils/advisorEngine.js, utils/deepThinkingAdvisor.js)', () => {
  it('UT-AI-01 routes intents to the matching offline playbook', () => {
    const cases = [
      ['Give me a full business plan for a bakery', /plan/i],
      ['What capex and payback for a dairy farm?', /./],
      ['How do I register with SECP and get an NTN?', /SECP|FBR/],
      ['Show me a 90 day roadmap', /./],
    ]
    for (const [msg, pattern] of cases) {
      const r = generateResponse(msg)
      assert.ok(r.text.length > 50, msg)
      assert.match(r.text, pattern)
    }
  })

  it('UT-AI-04 keeps the sector from earlier turns when the follow-up omits it', () => {
    const r = generateResponse('What is the payback and capex?', [
      { role: 'user', content: 'I want to open a bakery cafe' },
    ])
    assert.match(r.text, /Food|Kitchen|Cafe/i)
  })

  it('UT-AI-02 falls back to the offline advisor when no provider key is configured', async () => {
    const r = await dispatchDeepThinkingQuery({ message: 'How do I register with FBR?' })
    assert.equal(r.provider, 'Business Craft Advisor')
    assert.ok(r.text.length > 0)
    assert.ok(Array.isArray(r.suggestions) && r.suggestions.length >= 1)
  })

  it('sends the Groq reasoning settings and keeps an incomplete response out of the chat', async () => {
    let sent
    mock.method(globalThis, 'fetch', async (url, options) => {
      sent = { url, ...JSON.parse(options.body) }
      return { ok: true, json: async () => ({ choices: [{ message: { content: '<think>unfinished' } }] }) }
    })
    const result = await dispatchDeepThinkingQuery({
      provider: 'groq',
      model: 'gemini-2.5-flash',
      userApiKey: 'test-only',
      message: 'Ideas?',
    })
    assert.equal(sent.model, 'openai/gpt-oss-120b')
    assert.equal(sent.reasoning_effort, 'high')
    assert.equal(sent.include_reasoning, false)
    assert.equal(result.source, 'offline')
    assert.ok(!result.text.includes('unfinished'))
  })

  it('keeps the selected script above prior turns without rewriting the actual question', async () => {
    const requests = []
    mock.method(globalThis, 'fetch', async (url, init) => {
      requests.push(JSON.parse(init.body))
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: requests.length === 1 ? 'پہلے والدین سے بات کریں۔' : 'Pehle walidain se baat karein.',
              },
            },
          ],
        }),
      }
    })
    for (const language of ['Urdu', 'Roman Urdu']) {
      const result = await dispatchDeepThinkingQuery({
        message: 'Find a customer',
        language,
        provider: 'groq',
        userApiKey: 'test-only',
        history: [{ role: 'user', content: 'Use English' }],
      })
      const messages = requests.at(-1).messages
      assert.equal(messages[0].role, 'system')
      assert.match(messages[0].content, language === 'Urdu' ? /Urdu alphabet/ : /Latin letters only/)
      assert.equal(messages.at(-1).content, 'Find a customer')
      assert.equal(
        result.suggestions.every((x) => /\p{Script=Arabic}/u.test(x)),
        language === 'Urdu'
      )
    }
  })

  it('matches offline replies and prompts to explicit and automatic Urdu preferences', async () => {
    for (const [language, message, urdu] of [
      ['Urdu', 'What will it cost?', true],
      ['Roman Urdu', 'Business ideas?', false],
      ['Auto', 'پہلا گاہک کیسے ملے گا؟', true],
      ['Auto', 'Mujhe kya karna chahiye?', false],
    ]) {
      const reply = await dispatchDeepThinkingQuery({ language, message })
      assert.equal(reply.source, 'offline')
      assert.equal(/\p{Script=Arabic}/u.test(reply.text), urdu)
      if (!urdu) assert.match(reply.text, /grahak/i)
      assert.equal(
        reply.suggestions.some((v) => /\p{Script=Arabic}/u.test(v)),
        urdu
      )
    }
  })

  it('UT-AI-03 strips <think> blocks and emojis from OpenAI-compatible replies', async () => {
    mock.method(globalThis, 'fetch', async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '<think>secret reasoning</think>Answer 🚀 about capex' } }],
      }),
    }))
    const r = await dispatchDeepThinkingQuery({ message: 'hi', provider: 'groq', userApiKey: 'gsk_test_key_123' })
    assert.equal(r.text, 'Answer  about capex')
    assert.ok(!r.text.includes('secret'))
  })
})

describe('UT-PDF: Business plan PDF generator (utils/pdfGenerator.js)', () => {
  it('UT-PDF-01 detects Arabic-script text for Urdu font selection', () => {
    assert.equal(containsArabic('کاروبار'), true)
    assert.equal(containsArabic('business'), false)
    assert.equal(selectFont('business'), 'Helvetica')
    assert.equal(selectFont('کاروبار'), 'NotoArabic')
  })

  it('UT-PDF-02 streams a valid PDF document for a populated plan', async () => {
    const chunks = []
    const sink = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk)
        cb()
      },
    })
    const plan = {
      businessName: 'Chai Co',
      industry: 'service',
      stage: 'idea',
      entityType: 'pvt_ltd',
      budgetRange: '500k_2m',
      executiveSummary: 'Tea delivery for offices. ہم چائے پہنچاتے ہیں',
      stages: [1, 2, 3, 4].map((n) => ({
        stageNumber: n,
        title: `Stage ${n}`,
        tasks: [{ taskTitle: 'Task', answers: { q1: 'Answer text' } }],
      })),
      sections: {},
    }
    const tasks = [{ stageNumber: 1, status: 'COMPLETED', title: 'Task', isMandatory: true }]
    const capexModel = {
      title: 'Model',
      result: {
        totalInvestment: 1000000,
        fixedCapital: 600000,
        workingCapital: 400000,
        byCategory: { equipment: 600000 },
        monthly: { revenue: 200000, net: 50000 },
        annualRoi: 0.6,
        paybackMonths: 20,
        viability: 'Viable',
      },
    }
    await generateBusinessPlanPdf({ plan, profile: { businessName: 'Chai Co' }, tasks, capexModel }, sink)
    const pdf = Buffer.concat(chunks)
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
    assert.ok(pdf.length > 3000)
  })

  it('UT-PDF-03 formats raw domain slugs and sprint question keys into executive labels', () => {
    assert.equal(formatDomainLabel('industry', 'saas'), 'Technology & B2B SaaS')
    assert.equal(formatDomainLabel('entity', 'pvt_ltd'), 'SECP Private Limited (Pvt. Ltd.)')
    assert.equal(formatDomainLabel('stage', 'revenue'), 'Revenue Generating (Scaling)')
    assert.equal(formatDomainLabel('budget', '500k_2m'), 'PKR 500,000 - 2,000,000')
    assert.equal(formatDomainLabel('industry', 'Custom Textiles'), 'Custom Textiles')
    assert.equal(humanizeQuestionKey('q1'), 'Strategic Question 1')
    assert.equal(humanizeQuestionKey('target_customer_segment'), 'Target customer segment')
    assert.equal(humanizeQuestionKey('پیداواری گنجائش'), 'پیداواری گنجائش')
  })

  it('UT-PDF-04 renders multi-page CapEx schedules, resolved question prompts, and balanced pages without trailing blank pages', async () => {
    const chunks = []
    const sink = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk)
        cb()
      },
    })
    const lines = Array.from({ length: 16 }, (_, idx) => ({
      key: `item_${idx + 1}`,
      name: `Industrial Stitching Unit Model ${idx + 1}`,
      category: idx % 2 === 0 ? 'equipment' : 'civil',
      unitCost: 185000,
      qty: 2,
      amount: 370000,
    }))
    const tasks = [
      {
        masterTaskId: 'val-01',
        stageNumber: 1,
        status: 'COMPLETED',
        title: 'Customer Discovery Interviews',
        isMandatory: true,
        sprintQuestions: [{ id: 'q1', question: 'What validated pain point did buyers confirm?' }],
      },
      {
        masterTaskId: 'leg-01',
        stageNumber: 2,
        status: 'ACTIVE',
        title: 'SECP Name Reservation & Incorporation',
        isMandatory: true,
      },
      {
        masterTaskId: 'fin-01',
        stageNumber: 3,
        status: 'LOCKED',
        title: 'Corporate Bank Account & FBR NTN',
        isMandatory: true,
      },
    ]
    const plan = {
      businessName: 'Lahore Precision Garments',
      industry: 'manufacturing',
      stage: 'mvp',
      entityType: 'pvt_ltd',
      budgetRange: 'above5m',
      executiveSummary: 'Export-grade knitwear manufacturing unit targeting European boutique labels.',
      stages: [
        {
          stageNumber: 1,
          title: 'Validation & Problem-Solution Fit',
          tasks: [
            {
              taskId: 'val-01',
              taskTitle: 'Customer Discovery Interviews',
              answers: { q1: '18 apparel buyers confirmed 22% landed cost savings with 30-day lead times.' },
            },
          ],
        },
      ],
    }
    const capexModel = {
      title: 'Sialkot & Lahore Knitwear Export Facility',
      sectorName: 'Garments & Apparel',
      facilitySize: 'medium',
      result: {
        facilitySize: 'medium',
        employees: 24,
        avgSalary: 48000,
        utilization: 80,
        wcMonths: 3,
        pricePerUnit: 1450,
        unitLabel: 'garment',
        totalInvestment: 8420000,
        fixedCapital: 5920000,
        workingCapital: 2500000,
        workingCapitalDetail: { cashBuffer: 1800000, inventory: 600000, receivables: 450000, payables: 350000 },
        byCategory: { equipment: 4100000, civil: 1820000 },
        lines,
        monthly: {
          revenue: 3480000,
          cogs: 2088000,
          grossProfit: 1392000,
          payroll: 1152000,
          utilities: 145000,
          rent: 180000,
          opex: 1477000,
          net: 515000,
        },
        breakevenRevenue: 2461667,
        annualRoi: 0.734,
        paybackMonths: 16.3,
        viability: 'Viable',
        narrative: 'Strong export unit economics with 16.3-month capital recovery.',
      },
    }
    await generateBusinessPlanPdf(
      {
        plan,
        profile: {
          businessName: 'Lahore Precision Garments',
          industry: 'manufacturing',
          stage: 'mvp',
          entityType: 'pvt_ltd',
          budgetRange: 'above5m',
          teamSize: 24,
          country: 'Pakistan',
          region: { name: 'Lahore', province: 'Punjab' },
          primaryGoal: 'Commission 16-machine pilot line and ship first 3 export containers within 90 days.',
        },
        tasks,
        capexModel,
        user: { name: 'Hassan Raza', organization: 'Lahore Precision Garments (Pvt.) Ltd.' },
      },
      sink
    )
    const pdf = Buffer.concat(chunks)
    const rawPdf = pdf.toString('latin1')
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
    assert.match(rawPdf, /%%EOF\s*$/)
    const pageMatches = rawPdf.match(/\/Type\s*\/Page\b/g) || []
    assert.ok(pageMatches.length >= 2 && pageMatches.length <= 5, `Expected 2-5 pages, got ${pageMatches.length}`)
  })

  it('UT-PDF-05 computes 3-scenario sensitivity stress tests and streams standalone CapEx & Section-05 Annex PDFs', async () => {
    const scenarios = buildSensitivityScenarios({
      totalInvestment: 4000000,
      monthly: { revenue: 1000000, cogs: 500000, opex: 300000, net: 200000 },
    })
    assert.equal(scenarios.length, 3)
    assert.ok(scenarios[0].net < scenarios[1].net && scenarios[1].net < scenarios[2].net)

    const capexChunks = []
    const capexSink = new Writable({
      write(chunk, _enc, cb) {
        capexChunks.push(chunk)
        cb()
      },
    })
    await generateCapexReportPdf(
      {
        model: {
          title: 'Dairy Processing Unit',
          sectorName: 'Dairy & Cold Chain',
          facilitySize: 'small',
          region: { name: 'Sahiwal', province: 'Punjab' },
          result: {
            totalInvestment: 4000000,
            fixedCapital: 2800000,
            workingCapital: 1200000,
            byCategory: { equipment: 2800000 },
            monthly: { revenue: 1000000, cogs: 500000, grossProfit: 500000, opex: 300000, net: 200000 },
            annualRoi: 0.6,
            paybackMonths: 20,
            viability: 'Viable',
          },
        },
        user: { name: 'Bilal Ahmed' },
      },
      capexSink
    )
    const capexPdf = Buffer.concat(capexChunks)
    assert.equal(capexPdf.subarray(0, 5).toString(), '%PDF-')
    assert.ok(capexPdf.length > 3000)

    const annexChunks = []
    const annexSink = new Writable({
      write(chunk, _enc, cb) {
        annexChunks.push(chunk)
        cb()
      },
    })
    await generateBusinessPlanPdf(
      {
        plan: { businessName: 'Annex Venture', stages: [] },
        profile: { businessName: 'Annex Venture' },
        tasks: [],
        complianceDeadlines: [{ title: 'Monthly Withholding Statement', agency: 'FBR', dueDate: '15th', daysLeft: 9 }],
        grantApplications: [
          {
            grantTitle: 'IGNITE Seed Fund',
            sponsor: 'IGNITE',
            requestedAmount: 'PKR 3M',
            status: 'SUBMITTED_EXTERNALLY',
          },
        ],
      },
      annexSink
    )
    const annexPdf = Buffer.concat(annexChunks)
    assert.equal(annexPdf.subarray(0, 5).toString(), '%PDF-')
    assert.ok(annexPdf.length > 3000)
  })
})

describe('UT-WRK: Compliance reminder worker (workers/complianceWorker.js)', () => {
  function stubWorld(users) {
    const deadline = {
      _id: oid(),
      title: 'Sales tax return',
      agency: 'FBR',
      dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
      reminderDays: [30, 14, 7],
      applicabilityRules: {},
      desc: 'd',
      sourceUrl: 'https://fbr.gov.pk',
    }
    mock.method(ComplianceDeadline, 'find', () => q([deadline]))
    mock.method(User, 'find', () => q(users))
    mock.method(BusinessProfile, 'find', () => q([]))
    mock.method(NotificationLog, 'findOne', async () => null)
    mock.method(NotificationLog.prototype, 'save', async function save() {
      return this
    })
    return deadline
  }

  it('UT-WRK-01 sends the nearest reminder milestone to each eligible user', async () => {
    stubWorld([{ _id: oid(), email: 'a@x.pk', notificationPreferences: { statutoryReminders: true } }])
    const r = await runComplianceScan()
    assert.equal(r.error, undefined)
    assert.equal(r.notificationsDispatched, 1)
    assert.equal(r.dispatchedAlerts[0].milestoneDay, 7)
  })

  it('UT-WRK-02 [regression BUG-07] honours the statutory-reminder opt-out', async () => {
    stubWorld([
      { _id: oid(), email: 'optout@x.pk', notificationPreferences: { statutoryReminders: false } },
      { _id: oid(), email: 'optin@x.pk', notificationPreferences: { statutoryReminders: true } },
    ])
    const r = await runComplianceScan()
    assert.equal(r.notificationsDispatched, 1)
    assert.deepEqual(
      r.dispatchedAlerts.map((a) => a.recipient),
      ['optin@x.pk']
    )
  })

  it('UT-WRK-03 suppresses duplicates already logged for the same cycle', async () => {
    stubWorld([{ _id: oid(), email: 'a@x.pk' }])
    mock.method(NotificationLog, 'findOne', async () => ({ _id: oid(), status: 'DELIVERED' }))
    const r = await runComplianceScan()
    assert.equal(r.notificationsDispatched, 0)
    assert.equal(r.duplicatesSuppressed, 1)
  })
})

describe('UT-QUE: Agenda job queue (workers/complianceQueue.js)', () => {
  it('UT-QUE-01 [regression BUG-29] the installed Agenda 6 + MongoBackend accepts the queue configuration', async () => {
    const { Agenda } = await import('agenda')
    const { MongoBackend } = await import('@agendajs/mongo-backend')
    // The queue uses Agenda 6 + @agendajs/mongo-backend: backend option and define(name, handler, options).
    // A stand-in Mongo handle keeps the test offline; the real queue passes { address, collection }.
    const fakeCollection = { createIndex: async () => 'ok', createIndexes: async () => [] }
    const backend = new MongoBackend({
      mongo: { collection: () => fakeCollection },
      collection: 'agendaJobs',
    })
    const agenda = new Agenda({ backend, processEvery: '1 minute', maxConcurrency: 2 })
    assert.doesNotThrow(() => agenda.define('noop', async () => {}, { priority: 'normal', concurrency: 1 }))
    for (const method of ['start', 'every', 'schedule', 'now', 'stop', 'on'])
      assert.equal(typeof agenda[method], 'function', method)
  })
})

describe('UT-SLOT: Mentor availability and slot generation (routes/mentors.js helpers)', () => {
  it('UT-SLOT-01 converts zoned wall-clock times to UTC for Karachi and London (DST)', () => {
    assert.equal(getUtcDateFromZoned(2026, 12, 14, 15, 0, 'Asia/Karachi').toISOString(), '2026-12-14T10:00:00.000Z')
    assert.equal(getUtcDateFromZoned(2026, 7, 14, 15, 0, 'Europe/London').toISOString(), '2026-07-14T14:00:00.000Z')
    const parts = getZonedParts(new Date('2026-12-14T10:00:00Z'), 'Asia/Karachi')
    assert.deepEqual([parts.weekday, parts.hour], ['Monday', 15])
  })

  it('UT-SLOT-02 checks whether a session fits inside a published window', () => {
    const slots = [
      { weekday: 'Monday', startTime: '14:00', endTime: '18:00' },
      { dayOfWeek: 'Tuesday', timeSlot: '09:00 - 10:00 UTC' },
    ]
    assert.equal(slotFitsAvailability(new Date('2026-12-14T09:00:00Z'), 60, slots), true) // Mon 14:00 PKT
    assert.equal(slotFitsAvailability(new Date('2026-12-14T12:30:00Z'), 60, slots), false) // runs past 18:00
    assert.equal(slotFitsAvailability(new Date('2026-12-15T04:00:00Z'), 60, slots), true) // Tue 09:00 legacy format
    assert.equal(slotFitsAvailability(new Date('2026-12-16T09:00:00Z'), 30, slots), false) // Wednesday
  })

  it('UT-SLOT-03 generates future 30-minute-stepped slots and skips held bookings', async () => {
    const mentor = {
      _id: oid(),
      isVerified: true,
      timezone: 'Asia/Karachi',
      availability: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => ({
        weekday: d,
        startTime: '10:00',
        endTime: '12:00',
      })),
    }
    mock.method(MentorProfile, 'findById', async () => mentor)
    mock.method(Booking, 'updateMany', async () => ({ modifiedCount: 0 }))
    mock.method(Booking, 'find', () => q([]))
    const free = await generateMentorUtcSlots(mentor._id, 7, 60)
    assert.ok(free.length >= 6)
    const lead = Date.now() + 60 * 60 * 1000
    assert.ok(
      free.every((s) => new Date(s.startUtc).getTime() > lead),
      'one-hour minimum lead time'
    )
    assert.ok(free.every((s) => new Date(s.endUtc) - new Date(s.startUtc) === 3600000))

    mock.restoreAll()
    const held = new Date(free[0].startUtc)
    mock.method(MentorProfile, 'findById', async () => mentor)
    mock.method(Booking, 'updateMany', async () => ({ modifiedCount: 0 }))
    mock.method(Booking, 'find', () => q([{ scheduledStartUtc: held, durationMins: 60, paymentStatus: 'CONFIRMED' }]))
    const after = await generateMentorUtcSlots(mentor._id, 7, 60)
    assert.ok(!after.some((s) => s.startUtc === free[0].startUtc), 'confirmed booking removes its slot')
  })

  it('UT-SLOT-04 returns no slots for unverified mentors', async () => {
    mock.method(MentorProfile, 'findById', async () => ({ isVerified: false }))
    assert.deepEqual(await generateMentorUtcSlots(oid()), [])
  })
})

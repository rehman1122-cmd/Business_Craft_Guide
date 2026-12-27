import assert from 'node:assert/strict'
import { jazzCashSignature, verifyJazzCashSignature, createJazzCashCheckout } from '../services/jazzCashService.js'
import { isZoomConfigured, createZoomMeeting } from '../services/zoomService.js'
import { isEmailConfigured } from '../services/emailService.js'
import { normalizeWeekday, parseTimeString, parseTimeSlotString } from '../scripts/migrateMentorAvailability.js'
import { escapeHtml, stripNewlines } from '../utils/escapeHtml.js'
import { escapeIcsText, foldIcsLine } from '../utils/escapeIcs.js'

async function runMockIntegrationTests() {
  console.log('Running mock unit tests for JazzCash and Zoom services...')

  // ──────────────────── 1. JAZZCASH SIGNATURE TESTS ────────────────────
  console.log('Testing JazzCash HMAC-SHA256 signature generation & verification...')
  const testSalt = '1234567890abcdef1234567890abcdef'
  process.env.JAZZCASH_INTEGRITY_SALT = testSalt

  const testFields = {
    pp_Amount: '150000',
    pp_BankID: 'TBANK',
    pp_BillReference: 'BCG1234567890',
    pp_Language: 'EN',
    pp_MerchantID: 'MC12345',
    pp_Password: 'test-password',
    pp_ProductID: 'RETL',
    pp_ReturnURL: 'https://api.example.com/api/mentors/jazzcash/return',
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: '20261127120000',
    pp_TxnExpiryDateTime: '20261127121500',
    pp_TxnRefNo: 'T20261127120000123456',
    pp_TxnType: 'MWALLET',
    pp_Version: '1.1',
  }

  // Generate signature
  const signature = jazzCashSignature(testFields, testSalt)
  assert.ok(typeof signature === 'string', 'Signature must be a string')
  assert.equal(signature.length, 64, 'HMAC-SHA256 signature must be 64 hexadecimal characters')
  assert.equal(signature, signature.toUpperCase(), 'Signature must be uppercase')

  // Verification with identical signature
  const verified = verifyJazzCashSignature({
    ...testFields,
    pp_SecureHash: signature,
  })
  assert.equal(verified, true, 'Original unmodified payload must verify successfully')

  // Verification fails on tampered field
  const tampered = verifyJazzCashSignature({
    ...testFields,
    pp_Amount: '999999', // altered amount
    pp_SecureHash: signature,
  })
  assert.equal(tampered, false, 'Tampered payload must fail verification')

  // Verification fails on malformed hash
  const malformed = verifyJazzCashSignature({
    ...testFields,
    pp_SecureHash: 'invalid-hash-not-64-hex',
  })
  assert.equal(malformed, false, 'Malformed hash must safely return false')

  // ──────────────────── 2. JAZZCASH CHECKOUT PAYLOAD TESTS ────────────────────
  console.log('Testing JazzCash checkout payload generation...')
  process.env.JAZZCASH_MERCHANT_ID = 'MC12345'
  process.env.JAZZCASH_PASSWORD = 'password123'
  process.env.JAZZCASH_PAYMENT_URL = 'https://sandbox.jazzcash.com.pk/CustomerPortal'
  process.env.PUBLIC_API_URL = 'https://api.businesscraftguide.com'

  const mockBooking = {
    paymentExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
  }

  const checkout = createJazzCashCheckout({
    booking: mockBooking,
    bookingId: '507f1f77bcf86cd799439011',
    transactionReference: 'T20261127120000123456',
    amountMinor: 250000,
  })

  assert.equal(checkout.action, process.env.JAZZCASH_PAYMENT_URL)
  assert.equal(checkout.fields.pp_MerchantID, 'MC12345')
  assert.equal(checkout.fields.pp_Amount, '250000')
  assert.ok(checkout.fields.pp_SecureHash.length === 64, 'Checkout payload must include valid hash')

  // ──────────────────── 3. ZOOM SERVICE MOCK TESTS ────────────────────
  console.log('Testing Zoom OAuth & Meeting provisioning (mocked fetch)...')
  process.env.ZOOM_ACCOUNT_ID = 'test-zoom-acc-id'
  process.env.ZOOM_CLIENT_ID = 'test-zoom-client-id'
  process.env.ZOOM_CLIENT_SECRET = 'test-zoom-client-secret'
  process.env.ZOOM_HOST_USER_ID = 'consultant@example.com'

  assert.equal(isZoomConfigured(), true, 'Zoom must report configured when credentials are set')

  // Mock global fetch to test Zoom meeting creation without external requests
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    const urlStr = String(url)

    // Token request
    if (urlStr.includes('zoom.us/oauth/token')) {
      assert.equal(options.method, 'POST')
      assert.ok(options.headers.Authorization.startsWith('Basic '), 'Token request must use Basic auth')
      return {
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'mock-s2s-token-xyz123',
          token_type: 'bearer',
          expires_in: 3600,
        }),
      }
    }

    // Meeting creation request
    if (urlStr.includes('/meetings')) {
      assert.equal(options.method, 'POST')
      assert.equal(options.headers.Authorization, 'Bearer mock-s2s-token-xyz123')
      const body = JSON.parse(options.body)
      assert.equal(body.duration, 45)
      assert.equal(body.settings?.waiting_room, true, 'Waiting room must be enabled')

      return {
        ok: true,
        status: 201,
        json: async () => ({
          id: 98765432101,
          join_url: 'https://zoom.us/j/98765432101?pwd=mockpasscode',
          start_url: 'https://zoom.us/s/98765432101?token=mocktoken',
          password: 'mockpasscode',
        }),
      }
    }

    throw new Error(`Unexpected mock fetch target: ${urlStr}`)
  }

  try {
    const zoomResult = await createZoomMeeting({
      scheduledStartUtc: new Date(Date.now() + 86400000),
      durationMins: 45,
    })

    assert.equal(zoomResult.meetingId, '98765432101')
    assert.equal(zoomResult.joinUrl, 'https://zoom.us/j/98765432101?pwd=mockpasscode')
    assert.equal(zoomResult.passcode, 'mockpasscode')
    assert.ok(zoomResult.hostStartUrl.length > 0)
    console.log('Zoom mock meeting created successfully with waiting room.')
  } finally {
    // Restore global fetch
    globalThis.fetch = originalFetch
  }

  // ──────────────────── 4. EMAIL SERVICE HELPER TEST ────────────────────
  console.log('Testing isEmailConfigured helper...')
  const previousHost = process.env.SMTP_HOST
  process.env.SMTP_HOST = ''
  assert.equal(isEmailConfigured(), false, 'isEmailConfigured must return false when SMTP_HOST is empty')
  process.env.SMTP_HOST = previousHost

  // ──────────────────── 5. MENTOR AVAILABILITY MIGRATION TESTS ────────────────────
  console.log('Testing mentor availability normalization and parser...')
  assert.equal(normalizeWeekday('mon'), 'Monday')
  assert.equal(normalizeWeekday('friday'), 'Friday')
  assert.equal(normalizeWeekday('wednesday'), 'Wednesday')
  assert.equal(normalizeWeekday('invalidDay'), null)

  const parsed12h = parseTimeString('2:30 pm')
  assert.equal(parsed12h?.formatted, '14:30')
  const parsed12hAm = parseTimeString('10am')
  assert.equal(parsed12hAm?.formatted, '10:00')
  const parsed24h = parseTimeString('09:45')
  assert.equal(parsed24h?.formatted, '09:45')
  assert.equal(parseTimeString('25:00'), null)

  const parsedSlot = parseTimeSlotString('14:00 - 15:00 UTC')
  assert.equal(parsedSlot?.startTime, '14:00')
  assert.equal(parsedSlot?.endTime, '15:00')

  const parsedSlot12h = parseTimeSlotString('2:00 PM - 3:00 PM PKT')
  assert.equal(parsedSlot12h?.startTime, '14:00')
  assert.equal(parsedSlot12h?.endTime, '15:00')
  console.log('Mentor availability parser tests passed successfully.')

  // ──────────────────── 6. ESCAPE HTML & STRIP NEWLINES TESTS ────────────────────
  console.log('Testing escapeHtml and stripNewlines helpers...')
  assert.equal(
    escapeHtml('Hello & Welcome <script>alert("xss")</script> \'quotes\''),
    'Hello &amp; Welcome &lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &#039;quotes&#039;'
  )
  assert.equal(escapeHtml(null), '')
  assert.equal(escapeHtml(''), '')
  assert.equal(stripNewlines('hello\r\nworld\nagain\r'), 'hello world again')
  assert.equal(stripNewlines('clean text'), 'clean text')

  // ──────────────────── 7. ESCAPE ICS TEXT & LINE FOLDING TESTS ────────────────────
  console.log('Testing escapeIcsText and foldIcsLine RFC 5545 helpers...')
  assert.equal(
    escapeIcsText('Hello; World, with \\ backslash\r\nand newline'),
    'Hello\\; World\\, with \\\\ backslash\\nand newline'
  )
  assert.equal(escapeIcsText('raw\r\nCRLF\rCR\nLF'), 'raw\\nCRLF\\nCR\\nLF')
  assert.equal(escapeIcsText(null), '')

  const longLine =
    'SUMMARY:This is a very long subject line that definitely exceeds seventy five characters in total length for calendar testing'
  const folded = foldIcsLine(longLine, 75)
  assert.ok(folded.includes('\r\n '), 'Long ICS line must be folded with CRLF + space')
  assert.ok(folded.split('\r\n')[0].length <= 75, 'First line of folded ICS must be <= 75 chars')

  console.log('All mock integration tests passed successfully!')
}

runMockIntegrationTests().catch((err) => {
  console.error('Mock integration test failed:', err)
  process.exit(1)
})

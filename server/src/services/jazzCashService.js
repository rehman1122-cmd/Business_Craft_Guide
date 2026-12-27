import crypto from 'crypto'

const requiredSettings = [
  'JAZZCASH_MERCHANT_ID',
  'JAZZCASH_PASSWORD',
  'JAZZCASH_INTEGRITY_SALT',
  'JAZZCASH_PAYMENT_URL',
  'PUBLIC_API_URL',
]

export function isCheckoutHttpsUrl(value) {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !['localhost', 'example.com', '127.0.0.1', '[::1]', '0.0.0.0'].includes(url.hostname)
    )
  } catch {
    return false
  }
}

export function isJazzCashConfigured() {
  return (
    requiredSettings.every((key) => Boolean(process.env[key]?.trim())) &&
    isCheckoutHttpsUrl(process.env.JAZZCASH_PAYMENT_URL) &&
    isCheckoutHttpsUrl(process.env.PUBLIC_API_URL)
  )
}

export function jazzCashSignature(fields, salt = process.env.JAZZCASH_INTEGRITY_SALT) {
  if (!salt) throw new Error('JazzCash integrity salt is not configured')
  const message = Object.entries(fields)
    .filter(
      ([key, value]) =>
        /^pp/i.test(key) &&
        !/^pp_SecureHash$/i.test(key) &&
        value !== undefined &&
        value !== null &&
        String(value) !== ''
    )
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, value]) => String(value))
    .join('&')
  return crypto.createHmac('sha256', salt).update(`${salt}&${message}`, 'utf8').digest('hex').toUpperCase()
}

export function verifyJazzCashSignature(fields) {
  try {
    const salt = process.env.JAZZCASH_INTEGRITY_SALT
    if (!salt) return false
    const received = String(fields?.pp_SecureHash || '')
    if (!/^[a-f\d]{64}$/i.test(received)) return false
    const expected = jazzCashSignature(fields, salt)
    return crypto.timingSafeEqual(Buffer.from(received.toUpperCase(), 'ascii'), Buffer.from(expected, 'ascii'))
  } catch {
    return false
  }
}

function jazzTimestamp(date) {
  return date
    .toISOString()
    .replace(/[-:TZ.]/g, '')
    .slice(0, 14)
}

export function createJazzCashCheckout({ booking, bookingId, transactionReference, amountMinor }) {
  if (!isJazzCashConfigured()) throw new Error('JazzCash merchant configuration is incomplete')
  const now = new Date()
  const expires = new Date(Math.min(now.getTime() + 15 * 60 * 1000, booking.paymentExpiresAt.getTime()))
  const fields = {
    pp_Version: process.env.JAZZCASH_VERSION || '1.1',
    pp_TxnType: process.env.JAZZCASH_TXN_TYPE || 'MWALLET',
    pp_Language: 'EN',
    pp_MerchantID: process.env.JAZZCASH_MERCHANT_ID,
    pp_SubMerchantID: process.env.JAZZCASH_SUB_MERCHANT_ID || '',
    pp_Password: process.env.JAZZCASH_PASSWORD,
    pp_BankID: process.env.JAZZCASH_BANK_ID || 'TBANK',
    pp_ProductID: process.env.JAZZCASH_PRODUCT_ID || 'RETL',
    pp_TxnRefNo: transactionReference,
    pp_Amount: String(amountMinor),
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: jazzTimestamp(now),
    pp_TxnExpiryDateTime: jazzTimestamp(expires),
    pp_BillReference: `BCG${String(bookingId).slice(-10)}`,
    pp_Description: `Mentor consultation ${String(bookingId).slice(-8)}`,
    pp_ReturnURL: `${process.env.PUBLIC_API_URL.replace(/\/$/, '')}/api/mentors/jazzcash/return`,
    ppmpf_1: String(bookingId),
    ppmpf_2: '',
    ppmpf_3: '',
    ppmpf_4: '',
    ppmpf_5: '',
  }
  fields.pp_SecureHash = jazzCashSignature(fields)
  return { action: process.env.JAZZCASH_PAYMENT_URL, fields }
}

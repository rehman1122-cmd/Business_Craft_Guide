import crypto from 'crypto'

const UPPER_CHARS = 'ABDEFGHMNQRT'
const LOWER_CHARS = 'abdefghmnqrt'
const DIGIT_CHARS = '23456789'
export const SECURITY_CHECK_CHARSET = UPPER_CHARS + LOWER_CHARS + DIGIT_CHARS

const CHALLENGE_LENGTH = 5
const CHALLENGE_TTL_MS = 5 * 60 * 1000
const MAX_CONSUMED_CACHE = 20_000
const META_SIG_LEN = 22

// Track single-use challenge IDs so a challenge cannot be replayed or brute-forced.
const consumedChallenges = new Map()

/**
 * Clean geometric stroke paths on a normalized 40x100 cell grid:
 * - Cap-height: y = 14..68
 * - x-height:   y = 36..68
 * - Descenders: y = 36..86 (g, q)
 * Uses strictly unambiguous characters so uppercase vs lowercase vs digits remain clear.
 */
const VECTOR_GLYPHS = {
  A: 'M 7 68 L 20 14 L 33 68 M 11 49 L 29 49',
  B: 'M 9 14 L 9 68 M 9 14 L 22 14 C 31 14 31 40 22 40 L 9 40 M 22 40 C 33 40 33 68 22 68 L 9 68',
  D: 'M 9 14 L 9 68 L 20 68 C 33 68 33 14 20 14 L 9 14',
  E: 'M 30 14 L 9 14 L 9 68 L 30 68 M 9 40 L 26 40',
  F: 'M 30 14 L 9 14 L 9 68 M 9 41 L 26 41',
  G: 'M 31 24 C 28 15 21 14 16 15 C 8 18 7 28 7 41 C 7 58 10 68 21 68 C 28 68 32 62 32 54 L 32 43 L 21 43',
  H: 'M 9 14 L 9 68 M 31 14 L 31 68 M 9 40 L 31 40',
  M: 'M 7 68 L 7 14 L 20 48 L 33 14 L 33 68',
  N: 'M 8 68 L 8 14 L 32 68 L 32 14',
  Q: 'M 20 14 C 9 14 7 26 7 41 C 7 56 9 68 20 68 C 31 68 33 56 33 41 C 33 26 31 14 20 14 M 22 54 L 34 74',
  R: 'M 9 68 L 9 14 L 22 14 C 31 14 31 41 22 41 L 9 41 M 21 41 L 32 68',
  T: 'M 6 14 L 34 14 M 20 14 L 20 68',

  a: 'M 11 42 C 13 36 27 35 28 44 L 28 68 M 28 50 C 20 48 9 50 9 59 C 9 68 21 69 28 62',
  b: 'M 10 12 L 10 68 M 10 44 C 13 36 29 36 30 52 C 30 68 13 69 10 60',
  d: 'M 30 12 L 30 68 M 30 44 C 27 36 11 36 10 52 C 10 68 27 69 30 60',
  e: 'M 10 51 L 30 51 C 30 39 24 36 19 36 C 11 36 9 44 9 52 C 9 63 13 68 22 68 C 26 68 29 66 30 63',
  f: 'M 29 17 C 27 12 19 12 18 20 L 18 68 M 10 38 L 28 38',
  g: 'M 29 43 C 26 36 11 36 10 51 C 10 65 25 66 29 58 M 29 37 L 29 73 C 29 85 16 86 11 81',
  h: 'M 10 12 L 10 68 M 10 46 C 12 36 29 36 29 47 L 29 68',
  m: 'M 6 37 L 6 68 M 6 45 C 8 36 19 36 20 45 L 20 68 M 20 45 C 22 36 33 36 34 45 L 34 68',
  n: 'M 10 37 L 10 68 M 10 46 C 12 36 30 36 30 47 L 30 68',
  q: 'M 30 43 C 27 36 11 36 10 51 C 10 66 26 67 30 58 M 30 37 L 30 85 L 34 83',
  r: 'M 12 37 L 12 68 M 12 48 C 14 37 25 36 30 41',
  t: 'M 19 18 L 19 60 C 19 67 25 68 30 66 M 11 37 L 29 37',

  2: 'M 10 25 C 12 15 28 14 30 25 C 31 35 20 45 9 68 L 32 68',
  3: 'M 10 22 C 13 14 29 14 29 26 C 29 36 21 39 16 39 C 24 39 31 44 31 55 C 31 66 15 69 9 61',
  4: 'M 25 68 L 25 14 L 8 49 L 33 49',
  5: 'M 29 15 L 12 15 L 11 37 C 19 34 31 38 31 52 C 31 66 15 69 9 62',
  6: 'M 28 18 C 22 12 11 16 10 35 C 9 54 11 68 21 68 C 30 68 31 56 31 49 C 31 39 13 38 10 49',
  7: 'M 8 15 L 32 15 L 15 68',
  8: 'M 20 39 C 11 38 10 15 20 15 C 30 15 29 38 20 39 C 9 40 8 68 20 68 C 32 68 31 40 20 39',
  9: 'M 30 37 C 27 47 10 46 9 32 C 9 16 28 14 30 28 C 32 45 27 65 14 68',
}

function deriveSecurityCheckKey() {
  const secretKey = process.env.JWT_SECRET
  if (!secretKey) {
    throw new Error('JWT_SECRET must be defined in environment variables')
  }
  return crypto.createHmac('sha256', secretKey).update('bcg:security-check:v1').digest()
}

function signChallenge(id, expiresAt, code) {
  return crypto.createHmac('sha256', deriveSecurityCheckKey()).update(`${id}.${expiresAt}.${code}`).digest('base64url')
}

function signMetadata(id, expiresAt) {
  return crypto
    .createHmac('sha256', deriveSecurityCheckKey())
    .update(`meta:${id}.${expiresAt}`)
    .digest('base64url')
    .slice(0, META_SIG_LEN)
}

function safeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function pickChar(pool) {
  return pool[crypto.randomInt(0, pool.length)]
}

/**
 * Generate a 5-character case-sensitive challenge containing at least
 * one uppercase letter, one lowercase letter, and one digit.
 */
export function generateChallengeCode(length = CHALLENGE_LENGTH) {
  const chars = [pickChar(UPPER_CHARS), pickChar(LOWER_CHARS), pickChar(DIGIT_CHARS)]
  while (chars.length < length) {
    chars.push(pickChar(SECURITY_CHECK_CHARSET))
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

function perturbPath(pathData) {
  return pathData.replace(/-?\d+/g, (token) => {
    const jitter = crypto.randomInt(-5, 6) / 10
    return (Number(token) + jitter).toFixed(1)
  })
}

function generateLayoutSpecs(code) {
  return [...code].map((ch, idx) => ({
    char: ch,
    x: 24 + idx * 40 + crypto.randomInt(-2, 3),
    y: 4 + crypto.randomInt(-1, 2),
    rotate: crypto.randomInt(-8, 9),
    scale: (0.46 + crypto.randomInt(-1, 2) * 0.015).toFixed(3),
    strokeWidth: (4.4 + crypto.randomInt(-2, 3) * 0.15).toFixed(2),
    path: perturbPath(VECTOR_GLYPHS[ch] || VECTOR_GLYPHS.A),
  }))
}

function generateInterferenceSpec() {
  const lineStartY = 26 + crypto.randomInt(-3, 4)
  const lineEndY = 27 + crypto.randomInt(-3, 4)
  const ctrlY1 = 23 + crypto.randomInt(-4, 5)
  const ctrlY2 = 30 + crypto.randomInt(-4, 5)
  const dots = Array.from({ length: 12 }, () => ({
    cx: crypto.randomInt(10, 220),
    cy: crypto.randomInt(7, 49),
    r: (0.7 + crypto.randomInt(0, 6) * 0.12).toFixed(2),
  }))
  const arcY1 = crypto.randomInt(10, 22)
  const arcY2 = crypto.randomInt(34, 46)
  return {
    strikePath: `M 8 ${lineStartY} C 75 ${ctrlY1}, 155 ${ctrlY2}, 222 ${lineEndY}`,
    secondaryArc: `M 14 ${arcY2} Q 115 ${arcY1}, 216 ${arcY2 - 6}`,
    dots,
  }
}

function buildSvgFromLayout(glyphSpecs, interference, theme = 'dark') {
  const isDark = theme !== 'light'
  const glyphColor = isDark ? '#ef6c3b' : '#c64316'
  const strikeColor = isDark ? 'rgba(214, 211, 209, 0.34)' : 'rgba(90, 82, 72, 0.30)'
  const decoyColor = isDark ? 'rgba(239, 108, 59, 0.22)' : 'rgba(198, 67, 22, 0.18)'
  const guideColor = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(23, 32, 26, 0.07)'

  const glyphMarkup = glyphSpecs
    .map(
      (g) =>
        `<g transform="translate(${g.x} ${g.y}) rotate(${g.rotate} 12 22) scale(${g.scale})">` +
        `<path d="${g.path}" fill="none" stroke="${glyphColor}" stroke-width="${g.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />` +
        `</g>`
    )
    .join('')

  const dotsMarkup = interference.dots
    .map((d) => `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${decoyColor}" />`)
    .join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 56" width="230" height="56" role="img" aria-label="Security check challenge">` +
    `<line x1="10" y1="38" x2="220" y2="38" stroke="${guideColor}" stroke-width="0.9" stroke-dasharray="2 4" />` +
    `<path d="${interference.secondaryArc}" fill="none" stroke="${decoyColor}" stroke-width="1.1" stroke-linecap="round" />` +
    dotsMarkup +
    glyphMarkup +
    `<path d="${interference.strikePath}" fill="none" stroke="${strikeColor}" stroke-width="1.25" stroke-linecap="round" />` +
    `</svg>`
  )
}

function toSvgDataUri(svgMarkup) {
  return `data:image/svg+xml;base64,${Buffer.from(svgMarkup, 'utf8').toString('base64')}`
}

function pruneConsumedCache(now = Date.now()) {
  for (const [key, exp] of consumedChallenges.entries()) {
    if (exp <= now) {
      consumedChallenges.delete(key)
    }
  }
  while (consumedChallenges.size > MAX_CONSUMED_CACHE) {
    const oldestKey = consumedChallenges.keys().next().value
    if (oldestKey === undefined) break
    consumedChallenges.delete(oldestKey)
  }
}

export function createChallengeForCode(code, ttlMs = CHALLENGE_TTL_MS) {
  const id = crypto.randomUUID()
  const expiresAt = Date.now() + ttlMs
  const m = signMetadata(id, expiresAt)
  const payloadB64 = Buffer.from(JSON.stringify({ id, exp: expiresAt, m }), 'utf8').toString('base64url')
  const signature = signChallenge(id, expiresAt, code)
  const challengeToken = `${payloadB64}.${signature}`

  const glyphSpecs = generateLayoutSpecs(code)
  const interference = generateInterferenceSpec()
  const darkSvg = buildSvgFromLayout(glyphSpecs, interference, 'dark')
  const lightSvg = buildSvgFromLayout(glyphSpecs, interference, 'light')

  return {
    challengeToken,
    expiresAt,
    expiresInSeconds: Math.round(ttlMs / 1000),
    darkImage: toSvgDataUri(darkSvg),
    lightImage: toSvgDataUri(lightSvg),
  }
}

/**
 * Generates a fresh case-sensitive visual security challenge.
 * The plaintext code is never stored in memory or included in the returned payload.
 */
export function createSecurityChallenge() {
  const code = generateChallengeCode(CHALLENGE_LENGTH)
  return createChallengeForCode(code)
}

/**
 * Verifies a user's case-sensitive answer against a signed challenge token.
 * Every parsed token ID is consumed on first verification attempt to block replay or brute-force guessing.
 */
export function verifySecurityChallenge(token, answer) {
  if (!token || typeof token !== 'string' || typeof answer !== 'string') {
    return {
      ok: false,
      reason: 'missing',
      message: 'Please complete the case-sensitive security check.',
    }
  }

  const trimmedAnswer = answer.trim()
  if (!trimmedAnswer) {
    return {
      ok: false,
      reason: 'missing',
      message: 'Please enter the characters shown in the security check.',
    }
  }

  const dotIdx = token.indexOf('.')
  if (dotIdx <= 0 || dotIdx === token.length - 1) {
    return {
      ok: false,
      reason: 'malformed',
      message: 'Invalid security check token. Please refresh and try again.',
    }
  }

  const payloadB64 = token.slice(0, dotIdx)
  const sigB64 = token.slice(dotIdx + 1)

  let payload
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
  } catch {
    return {
      ok: false,
      reason: 'malformed',
      message: 'Invalid security check token. Please refresh and try again.',
    }
  }

  if (
    !payload ||
    typeof payload.id !== 'string' ||
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.exp) ||
    typeof payload.m !== 'string'
  ) {
    return {
      ok: false,
      reason: 'malformed',
      message: 'Invalid security check token. Please refresh and try again.',
    }
  }

  // Authenticate token metadata BEFORE touching the replay cache so forged payloads
  // cannot evict previously consumed challenges or exhaust memory.
  if (!safeEqualStrings(payload.m, signMetadata(payload.id, payload.exp))) {
    return {
      ok: false,
      reason: 'malformed',
      message: 'Invalid security check token. Please refresh and try again.',
    }
  }

  const now = Date.now()
  if (payload.exp <= now || payload.exp > now + CHALLENGE_TTL_MS + 60_000) {
    return {
      ok: false,
      reason: 'expired',
      message: 'Security check has expired. Please enter the refreshed code.',
    }
  }

  pruneConsumedCache(now)
  if (consumedChallenges.has(payload.id)) {
    return {
      ok: false,
      reason: 'replayed',
      message: 'This security check has already been used. Please solve the refreshed challenge.',
    }
  }

  // Consume before HMAC verification so bots cannot brute-force a single challenge token.
  consumedChallenges.set(payload.id, payload.exp)

  const expectedSig = signChallenge(payload.id, payload.exp, trimmedAnswer)
  if (!safeEqualStrings(sigB64, expectedSig)) {
    return {
      ok: false,
      reason: 'mismatch',
      message: 'Incorrect security check code (it is case-sensitive). Please try the new code.',
    }
  }

  return { ok: true }
}

export function resetSecurityCheckCacheForTest() {
  consumedChallenges.clear()
}

export function getConsumedCacheSizeForTest() {
  return consumedChallenges.size
}

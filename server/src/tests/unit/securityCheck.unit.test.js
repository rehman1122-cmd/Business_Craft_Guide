/**
 * UT-SEC: Case-sensitive visual security check (CAPTCHA) engine & route protection.
 */
import './_setup.js'
import { describe, it, mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'

import { app } from '../../index.js'
import { User } from '../../models/User.js'
import { Region } from '../../models/Region.js'
import { SupportTicket } from '../../models/SupportTicket.js'
import { q, oid } from './_setup.js'
import {
  SECURITY_CHECK_CHARSET,
  generateChallengeCode,
  createSecurityChallenge,
  createChallengeForCode,
  verifySecurityChallenge,
  resetSecurityCheckCacheForTest,
  getConsumedCacheSizeForTest,
} from '../../utils/securityCheck.js'

afterEach(() => {
  mock.restoreAll()
  resetSecurityCheckCacheForTest()
  delete process.env.REQUIRE_SECURITY_CHECK
  delete process.env.SECURITY_CHECK_ENABLED
})

describe('UT-SEC: Case-sensitive visual security check', () => {
  it('UT-SEC-01 generates 5-character codes with upper, lower, and numeric characters from unambiguous charset', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateChallengeCode()
      assert.equal(code.length, 5)
      assert.match(code, /[A-Z]/)
      assert.match(code, /[a-z]/)
      assert.match(code, /[2-9]/)
      for (const ch of code) {
        assert.ok(SECURITY_CHECK_CHARSET.includes(ch), `unexpected char ${ch}`)
      }
    }
  })

  it('UT-SEC-02 renders dark/light vector SVG challenges with zero <text> tags or plaintext answer leaks', () => {
    const code = 'Ab2dE'
    const challenge = createChallengeForCode(code)
    assert.ok(challenge.challengeToken.includes('.'))
    assert.ok(challenge.darkImage.startsWith('data:image/svg+xml;base64,'))
    assert.ok(challenge.lightImage.startsWith('data:image/svg+xml;base64,'))
    assert.equal(challenge.code, undefined)

    const darkSvg = Buffer.from(challenge.darkImage.split(',')[1], 'base64').toString('utf8')
    const lightSvg = Buffer.from(challenge.lightImage.split(',')[1], 'base64').toString('utf8')
    assert.match(darkSvg, /^<svg\b/)
    assert.match(darkSvg, /<path\b/)
    assert.equal(darkSvg.includes('<text'), false, 'SVG must not expose plaintext <text> nodes')
    assert.equal(lightSvg.includes('<text'), false)
    assert.equal(darkSvg.includes(code), false)

    // Ensure the token itself does not contain the plaintext answer
    const [payloadB64] = challenge.challengeToken.split('.')
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    assert.equal(payload.code, undefined)
  })

  it('UT-SEC-03 enforces strict case-sensitivity and consumes tokens after first check', () => {
    const wrongCase = createChallengeForCode('Ab2dE')
    const mismatch = verifySecurityChallenge(wrongCase.challengeToken, 'ab2de')
    assert.equal(mismatch.ok, false)
    assert.equal(mismatch.reason, 'mismatch')

    // Reusing the same token even with the exact answer must fail because the failed attempt consumed it
    const afterMismatch = verifySecurityChallenge(wrongCase.challengeToken, 'Ab2dE')
    assert.equal(afterMismatch.ok, false)
    assert.equal(afterMismatch.reason, 'replayed')

    // Fresh challenge with exact casing succeeds once, then rejects replay
    const fresh = createChallengeForCode('Ab2dE')
    assert.deepEqual(verifySecurityChallenge(fresh.challengeToken, 'Ab2dE'), { ok: true })
    const replay = verifySecurityChallenge(fresh.challengeToken, 'Ab2dE')
    assert.equal(replay.ok, false)
    assert.equal(replay.reason, 'replayed')
  })

  it('UT-SEC-04 rejects missing, malformed, expired, and tampered challenge tokens', () => {
    assert.equal(verifySecurityChallenge('', 'Ab2dE').reason, 'missing')
    assert.equal(verifySecurityChallenge('not-a-valid-token', 'Ab2dE').reason, 'malformed')

    const expired = createChallengeForCode('Ab2dE', -1000)
    assert.equal(verifySecurityChallenge(expired.challengeToken, 'Ab2dE').reason, 'expired')

    const valid = createSecurityChallenge()
    const [payloadB64, sigB64] = valid.challengeToken.split('.')
    const tamperedSig = `${payloadB64}.${sigB64.slice(0, -2)}AA`
    assert.equal(verifySecurityChallenge(tamperedSig, 'Ab2dE').ok, false)
  })

  it('UT-SEC-05 GET /api/security-check serves a fresh non-cacheable visual challenge', async () => {
    const res = await request(app).get('/api/security-check')
    assert.equal(res.status, 200)
    assert.match(res.headers['cache-control'] || '', /no-store/)
    assert.ok(typeof res.body.challengeToken === 'string' && res.body.challengeToken.includes('.'))
    assert.equal(res.body.expiresInSeconds, 300)
    assert.ok(res.body.darkImage.startsWith('data:image/svg+xml;base64,'))
    assert.ok(res.body.lightImage.startsWith('data:image/svg+xml;base64,'))
    assert.equal(res.body.code, undefined)
    assert.equal(res.body.answer, undefined)
  })

  it('UT-SEC-06 blocks protected public routes when REQUIRE_SECURITY_CHECK=true and passes when solved', async () => {
    process.env.REQUIRE_SECURITY_CHECK = 'true'

    // 1. Login blocked without challenge
    const loginMissing = await request(app).post('/api/auth/login').send({ email: 'nobody@x.pk', password: 'secret' })
    assert.equal(loginMissing.status, 400)
    assert.equal(loginMissing.body.code, 'SECURITY_CHECK_REQUIRED')

    // 2. Forgot password blocked with wrong case
    const wrongChallenge = createChallengeForCode('Mn4Qr')
    const forgotWrong = await request(app).post('/api/auth/forgot-password').send({
      email: 'nobody@x.pk',
      securityCheckToken: wrongChallenge.challengeToken,
      securityCheckAnswer: 'mn4qr',
    })
    assert.equal(forgotWrong.status, 400)
    assert.equal(forgotWrong.body.code, 'INVALID_SECURITY_CHECK')

    // 3. Support contact blocked without challenge
    const contactMissing = await request(app).post('/api/support/contact').send({
      name: 'Ayesha Khan',
      email: 'ayesha@x.pk',
      subject: 'Account inquiry',
      message: 'Need help reviewing my business roadmap details.',
    })
    assert.equal(contactMissing.status, 400)
    assert.equal(contactMissing.body.code, 'SECURITY_CHECK_REQUIRED')

    // 4. Login reaches User.findOne cleanly when security check is solved with exact casing
    let findCalled = false
    mock.method(User, 'findOne', () => {
      findCalled = true
      return q(null)
    })
    const validChallenge = createChallengeForCode('Rt7Bm')
    const loginOk = await request(app).post('/api/auth/login').send({
      email: 'nobody@x.pk',
      password: 'secret',
      securityCheckToken: validChallenge.challengeToken,
      securityCheckAnswer: 'Rt7Bm',
    })
    assert.equal(findCalled, true)
    assert.equal(loginOk.status, 401)
  })

  it('UT-SEC-07 [Property] renders all 32 characters inside viewport bounds without NaN or clipping', () => {
    const chars = [...SECURITY_CHECK_CHARSET]
    for (let start = 0; start < chars.length; start += 5) {
      const slice = Array.from({ length: 5 }, (_, k) => chars[(start + k) % chars.length]).join('')
      const { darkImage, lightImage } = createChallengeForCode(slice)
      for (const dataUri of [darkImage, lightImage]) {
        const svg = Buffer.from(dataUri.split(',')[1], 'base64').toString('utf8')
        assert.equal(svg.includes('NaN'), false, `NaN coordinate for ${slice}`)
        assert.equal(svg.includes('undefined'), false, `undefined token for ${slice}`)
        assert.equal(svg.includes('Infinity'), false, `Infinity coordinate for ${slice}`)

        // Extract every glyph group transform & path coordinates to verify viewport containment (230x56)
        const groupRegex =
          /<g transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+) 12 22\) scale\(([-\d.]+)\)">\s*<path d="([^"]+)"/g
        let match
        let groupCount = 0
        while ((match = groupRegex.exec(svg)) !== null) {
          groupCount++
          const tx = Number(match[1])
          const ty = Number(match[2])
          const scale = Number(match[4])
          const nums = match[5].match(/-?\d+(?:\.\d+)?/g).map(Number)
          assert.ok(nums.length >= 4, 'path must contain vertices')
          for (let i = 0; i + 1 < nums.length; i += 2) {
            const px = tx + nums[i] * scale
            const py = ty + nums[i + 1] * scale
            assert.ok(px >= 10 && px <= 222, `X coordinate ${px} out of safe bounds for ${slice}`)
            assert.ok(py >= 3 && py <= 53, `Y coordinate ${py} clipped for ${slice}`)
          }
        }
        assert.equal(groupCount, 5, 'must render 5 transformed glyph groups')
      }
    }
  })

  it('UT-SEC-08 [Fuzz] resists NoSQL injection objects, homoglyphs, zero-width chars, and signature swaps', async () => {
    const chA = createChallengeForCode('Ab2dE')
    const chB = createChallengeForCode('Mn4Qr')
    const [payA] = chA.challengeToken.split('.')
    const [, sigB] = chB.challengeToken.split('.')

    // Unit-level hostile inputs (Cyrillic 'А', zero-width space, null byte, objects, cross-token swap)
    const hostileDirect = [
      [null, 'Ab2dE'],
      [undefined, 'Ab2dE'],
      [{ $ne: '' }, 'Ab2dE'],
      [chA.challengeToken, { $ne: '' }],
      [chA.challengeToken, ['Ab2dE']],
      [chA.challengeToken, '\u0410b2dE'], // Cyrillic А homoglyph
      [chA.challengeToken, 'Ab2\u200BdE'], // Zero-width space
      [chA.challengeToken, 'Ab2dE\x00'], // Null byte
      [`${payA}.${sigB}`, 'Mn4Qr'], // Swapped signature from token B onto payload A
      ['x'.repeat(4000) + '.' + sigB, 'Ab2dE'],
    ]
    for (const [tok, ans] of hostileDirect) {
      assert.equal(verifySecurityChallenge(tok, ans).ok, false)
    }

    // HTTP layer NoSQL object payloads rejected by Zod with 400
    process.env.REQUIRE_SECURITY_CHECK = 'true'
    const nosqlRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'nobody@x.pk',
        password: 'secret',
        securityCheckToken: { $gt: '' },
        securityCheckAnswer: { $ne: '' },
      })
    assert.equal(nosqlRes.status, 400)
  })

  it('UT-SEC-09 [Security DoS] 25,000 forged fake-ID tokens cannot evict legitimate replay entries', () => {
    const legit = createChallengeForCode('Ab2dE')
    assert.equal(verifySecurityChallenge(legit.challengeToken, 'Ab2dE').ok, true)
    assert.equal(getConsumedCacheSizeForTest(), 1)

    // Flood 25,000 forged tokens (> MAX_CONSUMED_CACHE) with arbitrary future expiries
    for (let i = 0; i < 25_000; i++) {
      const fakePayload = Buffer.from(
        JSON.stringify({ id: `fake-id-${i}`, exp: Date.now() + 9e12, m: 'forged-meta-tag' }),
        'utf8'
      ).toString('base64url')
      const res = verifySecurityChallenge(`${fakePayload}.forged-sig-${i}`, 'Ab2dE')
      assert.equal(res.ok, false)
      assert.equal(res.reason, 'malformed')
    }

    // Legitimate replay entry must remain intact in cache (zero cache pollution occurred)
    assert.equal(getConsumedCacheSizeForTest(), 1)
    const replayAttempt = verifySecurityChallenge(legit.challengeToken, 'Ab2dE')
    assert.equal(replayAttempt.ok, false)
    assert.equal(replayAttempt.reason, 'replayed')
  })

  it('UT-SEC-10 [Concurrency] simultaneous replay race allows at most 1 redemption of a challenge token', async () => {
    process.env.REQUIRE_SECURITY_CHECK = 'true'
    mock.method(Region, 'findById', () => q({ _id: oid(), name: 'Lahore' }))
    mock.method(User, 'findOne', () => q(null))
    const regionId = oid()

    const challenge = createChallengeForCode('Gh5Tn')
    const responses = await Promise.all(
      Array.from({ length: 15 }, (_, idx) =>
        request(app)
          .post('/api/auth/register')
          .send({
            name: 'Race Tester',
            email: `race-${idx}@example.pk`,
            password: 'StrongPassword123!',
            regionId,
            termsAccepted: true,
            securityCheckToken: challenge.challengeToken,
            securityCheckAnswer: 'Gh5Tn',
          })
      )
    )

    const passedCaptcha = responses.filter((r) => !(r.status === 400 && r.body.code === 'INVALID_SECURITY_CHECK'))
    const blockedReplay = responses.filter((r) => r.status === 400 && r.body.code === 'INVALID_SECURITY_CHECK')
    assert.equal(passedCaptcha.length, 1, 'exactly 1 concurrent request may consume the challenge')
    assert.equal(blockedReplay.length, 14, 'all 14 competing clones must fail replay check')
  })

  it('UT-SEC-11 [Route Matrix] register and support contact validate fields before consuming challenge', async () => {
    process.env.REQUIRE_SECURITY_CHECK = 'true'
    const regionId = oid()
    mock.method(Region, 'findById', () => q({ _id: regionId, name: 'Lahore' }))
    mock.method(User, 'findOne', () => q(null))
    mock.method(SupportTicket, 'create', async (doc) => ({ _id: oid(), ...doc }))

    // 1. Register validation error happens BEFORE securityCheck runs, preserving the user's solved challenge
    const chReg = createChallengeForCode('De6Mq')
    const regShortPass = await request(app).post('/api/auth/register').send({
      name: 'Ali Raza',
      email: 'ali@example.pk',
      password: '123', // too short
      regionId,
      termsAccepted: true,
      securityCheckToken: chReg.challengeToken,
      securityCheckAnswer: 'De6Mq',
    })
    assert.equal(regShortPass.status, 400)
    assert.equal(regShortPass.body.code, undefined, 'syntax validation must fail without consuming challenge')

    // Re-submit with valid password using the STILL-VALID challenge token
    mock.method(User, 'create', async () => {
      const err = new Error('simulated downstream stop')
      err.status = 418
      throw err
    })
    const regWithValidChallenge = await request(app).post('/api/auth/register').send({
      name: 'Ali Raza',
      email: 'ali@example.pk',
      password: 'StrongPassword123!',
      regionId,
      termsAccepted: true,
      securityCheckToken: chReg.challengeToken,
      securityCheckAnswer: 'De6Mq',
    })
    assert.equal(regWithValidChallenge.status, 418, 'valid challenge should pass into register handler')

    // 2. Support contact enforces challenge strictly when valid body submitted
    const chContact = createChallengeForCode('Bn8Qa')
    const wrongCase = await request(app).post('/api/support/contact').send({
      name: 'Sara Tariq',
      email: 'sara@example.pk',
      subject: 'Roadmap assistance',
      message: 'Please review my stage 2 onboarding task list.',
      securityCheckToken: chContact.challengeToken,
      securityCheckAnswer: 'bn8qa',
    })
    assert.equal(wrongCase.status, 400)
    assert.equal(wrongCase.body.code, 'INVALID_SECURITY_CHECK')
  })
})

/**
 * UT-VAL / UT-AUTH: Zod request schemas, validation middleware factories,
 * JWT issuing/verification, and the requireAuth / requireRole guards.
 */
import './_setup.js'
import { describe, it, mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'

import * as v from '../../middleware/validate.js'
import {
  requireAuth,
  requireRole,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../middleware/auth.js'
import { User } from '../../models/User.js'
import { oid } from './_setup.js'

const OID = '507f1f77bcf86cd799439011'

function mockRes() {
  const res = { statusCode: 200, body: undefined }
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (payload) => {
    res.body = payload
    return res
  }
  return res
}

describe('UT-VAL: Request validation schemas (middleware/validate.js)', () => {
  it('UT-VAL-01 safeNumberSchema accepts numeric strings and rejects NaN/Infinity/out-of-range', () => {
    const s = v.safeNumberSchema(1, 10, 'N')
    assert.equal(s.parse('5'), 5)
    assert.equal(s.parse(7), 7)
    for (const bad of ['abc', 'Infinity', 0, 11, NaN, null]) assert.equal(s.safeParse(bad).success, false, String(bad))
  })

  it('UT-VAL-02 registerSchema normalises email and requires terms acceptance', () => {
    const ok = v.registerSchema.parse({
      name: ' Ali ',
      email: ' Ali@Example.COM ',
      password: 'longenough',
      regionId: OID,
      termsAccepted: true,
    })
    assert.equal(ok.email, 'ali@example.com')
    assert.equal(ok.name, 'Ali')
    assert.equal(ok.organization, '')
    assert.equal(v.registerSchema.safeParse({ ...ok, termsAccepted: false }).success, false)
    assert.equal(v.registerSchema.safeParse({ ...ok, password: 'short' }).success, false)
    assert.equal(v.registerSchema.safeParse({ ...ok, regionId: 'not-an-id' }).success, false)
  })

  it('UT-VAL-03 loginOtpSchema accepts either "otp" or "code" and requires 6 characters', () => {
    assert.deepEqual(v.loginOtpSchema.parse({ email: 'a@b.co', code: '123456' }), { email: 'a@b.co', otp: '123456' })
    assert.deepEqual(v.loginOtpSchema.parse({ email: 'a@b.co', otp: '654321' }), { email: 'a@b.co', otp: '654321' })
    assert.equal(v.loginOtpSchema.safeParse({ email: 'a@b.co' }).success, false)
    assert.equal(v.loginOtpSchema.safeParse({ email: 'a@b.co', otp: '123' }).success, false)
  })

  it('UT-VAL-04 resetPasswordSchema enforces an 8-character new password', () => {
    assert.equal(
      v.resetPasswordSchema.safeParse({ email: 'a@b.co', otp: '123456', newPassword: 'short' }).success,
      false
    )
    assert.equal(
      v.resetPasswordSchema.parse({ email: 'a@b.co', code: '123456', newPassword: 'longenough' }).otp,
      '123456'
    )
  })

  it('UT-VAL-05 [regression BUG-17] changeEmailSchema trims and lower-cases the new address', () => {
    const r = v.changeEmailSchema.safeParse({ newEmail: '  New.Owner@Example.COM ', currentPassword: 'x' })
    assert.equal(r.success, true)
    assert.equal(r.data.newEmail, 'new.owner@example.com')
  })

  it('UT-VAL-06 [regression BUG-06] roadmap intake defaults entityType to a valid code', () => {
    const r = v.roadmapIntakeSchema.parse({ businessName: 'Chai Co', industry: 'service', stage: 'idea' })
    assert.equal(r.entityType, 'pvt_ltd')
    assert.equal(r.teamSize, 1)
    assert.equal(r.country, 'Pakistan')
    assert.equal(
      v.roadmapIntakeSchema.safeParse({ businessName: 'X', industry: 'service', stage: 'idea' }).success,
      false
    )
  })

  it('UT-VAL-07 roadmapTaskUpdateSchema restricts status values', () => {
    assert.equal(v.roadmapTaskUpdateSchema.safeParse({ status: 'COMPLETED', sprintAnswers: { q1: 'a' } }).success, true)
    assert.equal(v.roadmapTaskUpdateSchema.safeParse({ status: 'DONE' }).success, false)
  })

  it('UT-VAL-08 masterTask schemas coerce stage strings and reject unknown update keys', () => {
    assert.equal(
      v.masterTaskSchema.parse({ stageNumber: '3', title: 'Title', description: 'Valid description' }).stageNumber,
      3
    )
    assert.equal(
      v.masterTaskSchema.safeParse({ stageNumber: 5, title: 'Title', description: 'Valid description' }).success,
      false
    )
    assert.equal(v.masterTaskUpdateSchema.safeParse({ taskId: 'renamed' }).success, false, 'taskId is immutable')
  })

  it('UT-VAL-09 mentorBookingSchema allows only 30/45/60 minute sessions with accepted terms', () => {
    const base = { mentorId: OID, scheduledStartUtc: '2030-01-01T10:00:00Z', durationMins: 45, termsAccepted: true }
    assert.equal(v.mentorBookingSchema.safeParse(base).success, true)
    assert.equal(v.mentorBookingSchema.safeParse({ ...base, durationMins: 40 }).success, false)
    assert.equal(v.mentorBookingSchema.safeParse({ ...base, termsAccepted: false }).success, false)
    assert.equal(v.mentorBookingSchema.safeParse({ ...base, scheduledStartUtc: 'tomorrow-ish' }).success, false)
  })

  it('UT-VAL-10 complianceDeadlineSchema requires an HTTPS source and is strict', () => {
    const base = {
      title: 'Sales tax',
      agency: 'FBR',
      dueDate: '18th of each month',
      desc: 'Monthly return',
      sourceUrl: 'https://fbr.gov.pk/x',
    }
    assert.equal(v.complianceDeadlineSchema.safeParse(base).success, true)
    assert.equal(v.complianceDeadlineSchema.safeParse({ ...base, sourceUrl: 'http://fbr.gov.pk/x' }).success, false)
    assert.equal(v.complianceDeadlineSchema.safeParse({ ...base, active: true }).success, false)
  })

  it('UT-VAL-11 capexPreviewSchema is strict and validates ObjectIds', () => {
    assert.equal(v.capexPreviewSchema.safeParse({ templateId: OID, facilitySize: 'large' }).success, true)
    assert.equal(v.capexPreviewSchema.safeParse({ templateId: OID, hack: 1 }).success, false)
    assert.equal(v.capexPreviewSchema.safeParse({ templateId: 'x' }).success, false)
    for (const fields of [{ pricePerUnit: 0 }, { avgSalary: 10000 }, { utilization: 0 }]) {
      assert.equal(v.capexPreviewSchema.safeParse({ templateId: OID, ...fields }).success, false)
    }
    assert.equal(v.capexCreateSchema.safeParse({ templateId: OID, regionId: OID, title: 'ab' }).success, false)
  })

  it('UT-VAL-12 outreachEventSchema validates service type and counts', () => {
    const base = { title: 'Workshop', serviceType: 'workshop', regionId: OID, smeCount: 10, date: '2026-12-01' }
    assert.equal(v.outreachEventSchema.parse(base).attendeeCap, 50)
    assert.equal(v.outreachEventSchema.safeParse({ ...base, serviceType: 'party' }).success, false)
    assert.equal(v.outreachEventSchema.safeParse({ ...base, smeCount: 0 }).success, false)
  })

  it('UT-VAL-13 advisorChatSchema caps message length at 3000 characters', () => {
    assert.equal(v.advisorChatSchema.safeParse({ message: 'x'.repeat(3000) }).success, true)
    assert.equal(v.advisorChatSchema.safeParse({ message: 'x'.repeat(3001) }).success, false)
    assert.equal(v.advisorChatSchema.safeParse({ message: '   ' }).success, false)
  })

  it('UT-VAL-13b advisorChatSchema accepts long assistant history replies and truncates cleanly', () => {
    const parsed = v.advisorChatSchema.safeParse({
      message: 'Follow-up question',
      history: [
        { role: 'user', content: '90-day roadmap' },
        { role: 'assistant', content: 'a'.repeat(3500) },
      ],
    })
    assert.equal(parsed.success, true)
    assert.equal(parsed.data.history[1].content.length, 1500)
  })

  it('UT-VAL-14 userRoleUpdateSchema only allows the five platform roles', () => {
    for (const role of ['admin', 'consultant', 'sme_owner', 'founder', 'mentor'])
      assert.equal(v.userRoleUpdateSchema.safeParse({ role }).success, true)
    assert.equal(v.userRoleUpdateSchema.safeParse({ role: 'root' }).success, false)
  })

  it('UT-VAL-15 validateBody/Query/Params reply 400 with the field path, or pass parsed data on', () => {
    const mw = v.validateBody(v.loginSchema)
    const bad = { body: { email: 'nope', password: 'x' } }
    const res = mockRes()
    let called = false
    mw(bad, res, () => {
      called = true
    })
    assert.equal(called, false)
    assert.equal(res.statusCode, 400)
    assert.match(res.body.message, /^email: /)
    assert.ok(res.body.errors.email)

    const good = { body: { email: ' USER@X.CO ', password: 'pw' } }
    mw(good, mockRes(), () => {
      called = true
    })
    assert.equal(called, true)
    assert.equal(good.body.email, 'user@x.co')

    const pres = mockRes()
    v.validateParams(v.idParamSchema)({ params: { id: '123' } }, pres, () => {})
    assert.equal(pres.statusCode, 400)
    const qres = mockRes()
    v.validateQuery(v.idParamSchema)({ query: {} }, qres, () => {})
    assert.equal(qres.statusCode, 400)
  })
})

describe('UT-AUTH: Token issuing and route guards (middleware/auth.js)', () => {
  afterEach(() => mock.restoreAll())
  const user = { _id: oid(), role: 'founder', tokenVersion: 2 }

  it('UT-AUTH-01 access tokens carry id, role, tokenVersion and type=access', () => {
    const payload = jwt.verify(signAccessToken(user), process.env.JWT_SECRET)
    assert.equal(payload.id, String(user._id))
    assert.equal(payload.role, 'founder')
    assert.equal(payload.tokenVersion, 2)
    assert.equal(payload.type, 'access')
  })

  it('UT-AUTH-02 refresh tokens use a separate secret, a unique jti, and type=refresh', () => {
    const a = signRefreshToken(user)
    const b = signRefreshToken(user)
    assert.notEqual(verifyRefreshToken(a).jti, verifyRefreshToken(b).jti)
    assert.throws(() => jwt.verify(a, process.env.JWT_SECRET))
    assert.throws(() => verifyRefreshToken(signAccessToken(user)))
  })

  it('UT-AUTH-03 refuses to sign refresh tokens when both secrets are identical', () => {
    const saved = process.env.JWT_REFRESH_SECRET
    process.env.JWT_REFRESH_SECRET = process.env.JWT_SECRET
    try {
      assert.throws(() => signRefreshToken(user), /must not be identical/)
    } finally {
      process.env.JWT_REFRESH_SECRET = saved
    }
  })

  it('UT-AUTH-04 requireAuth rejects missing, malformed and refresh-type tokens with 401', async () => {
    for (const header of [undefined, 'Basic abc', 'Bearer not-a-jwt', `Bearer ${signRefreshToken(user)}`]) {
      const res = mockRes()
      await requireAuth({ headers: { authorization: header } }, res, () => assert.fail('must not call next'))
      assert.equal(res.statusCode, 401, String(header))
    }
  })

  it('UT-AUTH-05 requireAuth rejects tokens of deleted accounts and revoked token versions', async () => {
    mock.method(User, 'findById', async () => null)
    let res = mockRes()
    await requireAuth({ headers: { authorization: `Bearer ${signAccessToken(user)}` } }, res, () => assert.fail())
    assert.equal(res.statusCode, 401)
    assert.match(res.body.message, /no longer exists/)

    mock.restoreAll()
    mock.method(User, 'findById', async () => ({ ...user, tokenVersion: 3, lastActiveAt: new Date() }))
    res = mockRes()
    await requireAuth({ headers: { authorization: `Bearer ${signAccessToken(user)}` } }, res, () => assert.fail())
    assert.equal(res.statusCode, 401)
    assert.match(res.body.message, /password changed/)
  })

  it('UT-AUTH-06 requireAuth attaches the user and refreshes a stale lastActiveAt', async () => {
    let saved = 0
    const dbUser = {
      ...user,
      lastActiveAt: new Date(Date.now() - 20 * 60 * 1000),
      save: async () => {
        saved += 1
      },
    }
    mock.method(User, 'findById', async () => dbUser)
    const req = { headers: { authorization: `Bearer ${signAccessToken(user)}` } }
    let nextCalled = false
    await requireAuth(req, mockRes(), () => {
      nextCalled = true
    })
    assert.equal(nextCalled, true)
    assert.equal(req.user, dbUser)
    assert.equal(saved, 1)
  })

  it('UT-AUTH-07 requireRole returns 403 for roles outside the allow-list', () => {
    const guard = requireRole('admin', 'consultant')
    const res = mockRes()
    guard({ user: { role: 'founder' } }, res, () => assert.fail())
    assert.equal(res.statusCode, 403)
    let ok = false
    guard({ user: { role: 'consultant' } }, mockRes(), () => {
      ok = true
    })
    assert.equal(ok, true)
  })
})

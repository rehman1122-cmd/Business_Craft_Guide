/**
 * UT-RT: HTTP-level unit tests for the Express application (src/index.js).
 * Requests go through the real middleware stack (Helmet, CORS, JSON parsing, auth, Zod,
 * routers, error handler) while Mongoose model methods are stubbed, so no database is needed.
 */
import './_setup.js'
import { describe, it, mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import request from 'supertest'

import { app } from '../../index.js'
import { quotaWindow } from '../../routes/advisor.js'
import { signAccessToken } from '../../middleware/auth.js'
import { User } from '../../models/User.js'
import { BusinessProfile } from '../../models/BusinessProfile.js'
import { SupportTicket } from '../../models/SupportTicket.js'
import { AuditLog } from '../../models/AuditLog.js'
import { MasterTask } from '../../models/MasterTask.js'
import { UserTask } from '../../models/UserTask.js'
import { Booking } from '../../models/Booking.js'
import { CapexModel } from '../../models/CapexModel.js'
import { Outreach } from '../../models/Outreach.js'
import { Meta } from '../../models/Meta.js'
import { AdvisorUsage } from '../../models/AdvisorUsage.js'
import { NotificationLog } from '../../models/NotificationLog.js'
import { ComplianceDeadline } from '../../models/ComplianceDeadline.js'
import { Template } from '../../models/Template.js'
import { MentorProfile } from '../../models/MentorProfile.js'
import { templates } from '../../seed/data.js'
import { q, oid } from './_setup.js'

afterEach(() => mock.restoreAll())

function fakeUser(overrides = {}) {
  const user = {
    _id: oid(),
    name: 'Test Founder',
    email: 'founder@test.pk',
    role: 'founder',
    tokenVersion: 0,
    region: oid(),
    lastActiveAt: new Date(),
    notificationPreferences: { statutoryReminders: true, sessionAlerts: true, weeklyDigest: false },
    revokedRefreshTokens: [],
    ...overrides,
  }
  user.updateOne = async () => ({ matchedCount: 1 })
  user.populate = async () => user
  user.save = async () => user
  user.checkPassword = async (pw) => pw === (overrides.password || 'correct-password')
  return user
}

/** Stubs User.findById so requireAuth (and route reloads) resolve to the given user. */
function signIn(user) {
  mock.method(User, 'findById', () => q(user))
  return `Bearer ${signAccessToken(user)}`
}

describe('UT-RT-PLAT: Platform endpoints and cross-cutting middleware', () => {
  it('UT-RT-01 /api/health and /api/ready report 503 while the database is disconnected', async () => {
    const health = await request(app).get('/api/health')
    assert.equal(health.status, 503)
    assert.equal(health.body.service, 'business-craft-guide-api')
    assert.equal(health.body.database, 'disconnected')
    const ready = await request(app).get('/api/ready')
    assert.equal(ready.status, 503)
    assert.equal(ready.body.ready, false)
  })

  it('UT-RT-02 unknown API routes return a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist')
    assert.equal(res.status, 404)
    assert.equal(res.body.message, 'Endpoint not found')
  })

  it('UT-RT-03 sets security headers (Helmet CSP, nosniff) on API responses', async () => {
    const res = await request(app).get('/api/health')
    assert.match(res.headers['content-security-policy'], /default-src 'self'/)
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.match(res.headers['x-request-id'], /^[0-9a-f-]{36}$/)
  })

  it('UT-RT-03b [regression BUG-30] accepts a well-formed upstream request ID and replaces a malformed one', async () => {
    const ok = await request(app).get('/api/health').set('X-Request-Id', 'lb-7f3a_01')
    assert.equal(ok.headers['x-request-id'], 'lb-7f3a_01')
    const bad = await request(app).get('/api/health').set('X-Request-Id', '<script>'.repeat(20))
    assert.match(bad.headers['x-request-id'], /^[0-9a-f-]{36}$/)
  })

  it('UT-RT-03c applies global rate-limit headers to public API routes while exempting /health and /ready', async () => {
    const grants = await request(app).get('/api/compliance/grants')
    assert.equal(grants.status, 200)
    assert.ok(grants.headers['ratelimit-limit'], 'public API endpoints carry global rate-limit headers')
    const health = await request(app).get('/api/health')
    assert.equal(health.headers['ratelimit-limit'], undefined, '/api/health must be exempt from rate limiting')
    const ready = await request(app).get('/api/ready')
    assert.equal(ready.headers['ratelimit-limit'], undefined, '/api/ready must be exempt from rate limiting')
  })

  it('UT-RT-04 rejects disallowed CORS origins and allows the dev client origin', async () => {
    const bad = await request(app).get('/api/health').set('Origin', 'https://evil.example')
    assert.equal(bad.status, 403)
    const good = await request(app).get('/api/health').set('Origin', 'http://localhost:5173')
    assert.equal(good.headers['access-control-allow-origin'], 'http://localhost:5173')
  })

  it('UT-RT-05 malformed JSON bodies produce a 400, not a 500', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ')
    assert.equal(res.status, 400)
  })

  it('UT-RT-06 every protected endpoint returns 401 without a bearer token', async () => {
    const endpoints = [
      ['get', '/api/roadmap'],
      ['post', '/api/roadmap/intake'],
      ['put', '/api/roadmap/profile'],
      ['delete', '/api/roadmap/profile'],
      ['get', '/api/roadmap/business-plan/export'],
      ['get', '/api/capex'],
      ['get', '/api/dashboard'],
      ['get', '/api/outreach/summary'],
      ['get', '/api/users/me/profile'],
      ['delete', '/api/users/me/account'],
      ['get', '/api/mentors/my-bookings'],
      ['post', '/api/mentors/book'],
      ['get', '/api/compliance/notifications'],
      ['post', '/api/compliance/notifications/mark-seen'],
      ['post', '/api/compliance/worker/run'],
      ['get', '/api/support/tickets'],
      ['get', '/api/users/admin/audit-logs'],
      ['get', '/api/auth/me'],
    ]
    for (const [method, path] of endpoints) {
      const res = await request(app)[method](path)
      assert.equal(res.status, 401, `${method.toUpperCase()} ${path}`)
    }
  })

  it('UT-RT-07 admin-only endpoints return 403 for a founder', async () => {
    const auth = signIn(fakeUser())
    for (const [method, path] of [
      ['get', '/api/users'],
      ['get', '/api/users/admin/audit-logs'],
      ['get', '/api/support/tickets'],
      ['post', '/api/compliance/worker/run'],
      ['get', '/api/dashboard/outcomes'],
      ['get', '/api/roadmap/admin/master-tasks'],
      ['get', '/api/mentors/workspace/admin/payouts/export'],
      ['get', '/api/health/email'],
    ]) {
      const res = await request(app)[method](path).set('Authorization', auth)
      assert.equal(res.status, 403, `${method.toUpperCase()} ${path}`)
    }
  })

  it('UT-RT-08 [regression BUG-14] Mongoose validation errors are reported as 400', async () => {
    const user = fakeUser()
    const auth = signIn(user)
    mock.method(BusinessProfile, 'findOneAndUpdate', async () => {
      const err = new mongoose.Error.ValidationError()
      err.addError('industry', new mongoose.Error.ValidatorError({ message: 'industry is invalid', path: 'industry' }))
      throw err
    })
    const res = await request(app)
      .put('/api/users/me/profile')
      .set('Authorization', auth)
      .send({ industry: 'spaceships' })
    assert.equal(res.status, 400)
  })

  it('UT-RT-09 [regression BUG-13] GET /api/auth/me reports failures instead of hanging', async () => {
    const user = fakeUser()
    user.populate = async () => {
      throw new Error('db down')
    }
    const auth = signIn(user)
    const res = await request(app).get('/api/auth/me').set('Authorization', auth).timeout(3000)
    assert.equal(res.status, 500)
    assert.equal(res.body.message, 'Something went wrong on the server')
  })
})

describe('UT-RT-AUTH: Authentication routes', () => {
  it('UT-RT-10 register validates input before touching the database', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad' })
    assert.equal(res.status, 400)
  })

  it('UT-RT-11 removed passwordless login OTP endpoints return 404', async () => {
    const sendRes = await request(app).post('/api/auth/send-login-otp').send({ email: 'nobody@x.pk' })
    assert.equal(sendRes.status, 404)
    const verifyRes = await request(app)
      .post('/api/auth/verify-login-otp')
      .send({ email: 'nobody@x.pk', otp: '123456' })
    assert.equal(verifyRes.status, 404)
  })

  it('UT-RT-12 login with an unknown email returns a generic 401', async () => {
    mock.method(User, 'findOne', () => q(null))
    const res = await request(app).post('/api/auth/login').send({ email: 'nobody@x.pk', password: 'whatever' })
    assert.equal(res.status, 401)
    assert.equal(res.body.message, 'Email or password is incorrect')
  })

  it('UT-RT-13 refresh rejects an access token presented as a refresh token', async () => {
    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: signAccessToken(fakeUser()) })
    assert.equal(res.status, 401)
  })

  it('UT-RT-14 the removed founder-special-login backdoor stays removed', async () => {
    const res = await request(app).post('/api/auth/founder-special-login').send({})
    assert.equal(res.status, 404)
  })

  it('UT-RT-47 forgot-password that cannot deliver the email clears the code and lifts the cooldown', async () => {
    const user = fakeUser({ email: 'resetfail@x.pk' })
    mock.method(User, 'findOne', () => q(user))
    mock.method(NotificationLog.prototype, 'save', async () => {
      throw new Error('simulated delivery failure')
    })

    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'resetfail@x.pk' })
    assert.equal(res.status, 503)
    assert.equal(user.resetPasswordOtp, null)
    assert.equal(user.resetPasswordExpires, null)
    assert.equal(user.lastResetSentAt, null)
  })

  it('UT-RT-48 reset-password with a valid code verifies the email and returns a session', async () => {
    const crypto = await import('node:crypto')
    const otp = '654321'
    const otpHash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(otp).digest('hex')
    const user = fakeUser({
      email: 'verifyreset@x.pk',
      isEmailVerified: false,
      resetPasswordOtp: otpHash,
      resetPasswordExpires: new Date(Date.now() + 10 * 60 * 1000),
      resetAttempts: 0,
    })
    mock.method(User, 'findOne', () => q(user))
    mock.method(NotificationLog.prototype, 'save', async function save() {
      return this
    })

    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: 'verifyreset@x.pk', otp, newPassword: 'NewStrongPassword123!' })
    assert.equal(res.status, 200)
    assert.equal(res.body.success, true)
    assert.equal(user.isEmailVerified, true)
    assert.equal(user.resetPasswordOtp, null)
    assert.ok(res.body.token && res.body.refreshToken)
  })
})

describe('UT-RT-USR: Account, notification and admin routes', () => {
  it('UT-RT-15 [regression BUG-01] password-change email carries a body with the escaped name', async () => {
    const user = fakeUser({ name: '<b>Eve</b>' })
    const auth = signIn(user)
    const saved = []
    mock.method(NotificationLog.prototype, 'save', async function save() {
      saved.push(this.toObject())
      return this
    })
    const res = await request(app)
      .post('/api/users/me/change-password')
      .set('Authorization', auth)
      .send({ currentPassword: 'correct-password', newPassword: 'brand-new-password' })
    assert.equal(res.status, 200)
    const html = saved.at(-1).htmlMessage
    assert.ok(html.includes('password was changed successfully'), 'email body is rendered')
    assert.ok(html.includes('&lt;b&gt;Eve&lt;/b&gt;'), 'name is escaped')
    assert.ok(!html.includes('<b>Eve</b>'))
  })

  it('UT-RT-15b [regression BUG-24] password change keeps the current tab signed in with a new token pair', async () => {
    const user = fakeUser({ tokenVersion: 2 })
    const auth = signIn(user)
    mock.method(NotificationLog.prototype, 'save', async function save() {
      return this
    })
    const res = await request(app)
      .post('/api/users/me/change-password')
      .set('Authorization', auth)
      .send({ currentPassword: 'correct-password', newPassword: 'brand-new-password' })
    assert.equal(res.status, 200)
    assert.equal(user.tokenVersion, 3, 'every earlier token is revoked')
    assert.ok(res.body.token && res.body.refreshToken, 'a fresh pair is returned')
    const payload = JSON.parse(Buffer.from(res.body.token.split('.')[1], 'base64url').toString())
    assert.equal(payload.tokenVersion, 3, 'the new access token carries the new version')
  })

  it('UT-RT-15c [regression BUG-24] confirming an email change returns a token pair for the new version', async () => {
    const crypto = await import('node:crypto')
    const code = '123456'
    const hash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(code).digest('hex')
    const user = fakeUser({
      tokenVersion: 5,
      googleSubject: 'test-id',
      markModified: mock.fn(),
      pendingEmail: 'new.owner@x.pk',
      pendingEmailOtp: hash,
      pendingEmailExpires: new Date(Date.now() + 600000),
      pendingEmailAttempts: 0,
    })
    const auth = signIn(user)
    mock.method(User, 'findOne', () => q(null))
    mock.method(User, 'findOneAndUpdate', async () => user)
    mock.method(NotificationLog.prototype, 'save', async function save() {
      return this
    })
    const res = await request(app).post('/api/users/me/verify-change-email').set('Authorization', auth).send({ code })
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.equal(user.email, 'new.owner@x.pk')
    assert.equal(user.googleSubject, undefined)
    assert.equal(user.markModified.mock.calls[0].arguments[0], 'googleSubject')
    assert.ok(res.body.token && res.body.refreshToken)
  })

  it('UT-RT-15d [regression BUG-27] profile time zone must be a real IANA zone', async () => {
    const auth = signIn(fakeUser())
    const res = await request(app)
      .put('/api/users/me/profile')
      .set('Authorization', auth)
      .send({ timezone: 'Mars/Olympus' })
    assert.equal(res.status, 400)
    assert.match(res.body.message, /time zone/)
  })

  it('UT-RT-16 [regression BUG-03] notifications API never selects stored bodies or retry payloads', async () => {
    const auth = signIn(fakeUser())
    const chain = q([])
    mock.method(NotificationLog, 'find', () => chain)
    const res = await request(app).get('/api/compliance/notifications').set('Authorization', auth)
    assert.equal(res.status, 200)
    const select = chain.calls.find(([m]) => m === 'select')?.[1] || ''
    assert.ok(select, 'a projection is applied')
    assert.ok(!/htmlMessage|payload/.test(select))
    assert.ok(/\bmessage\b/.test(select), 'redacted summary stays available to the UI')
  })

  it('UT-RT-17 [regression BUG-16] audit-log search escapes regex input and rejects bad dates', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    let filter
    mock.method(AuditLog, 'find', (f) => {
      filter = f
      return q([])
    })
    mock.method(AuditLog, 'countDocuments', async () => 0)
    const ok = await request(app)
      .get('/api/users/admin/audit-logs')
      .query({ actor: '(a+)+$', target: '.*' })
      .set('Authorization', auth)
    assert.equal(ok.status, 200)
    assert.equal(filter.actorEmail.$regex, '\\(a\\+\\)\\+\\$')
    assert.equal(filter.$or[0].targetType.$regex, '\\.\\*')
    const bad = await request(app)
      .get('/api/users/admin/audit-logs')
      .query({ startDate: 'not-a-date' })
      .set('Authorization', auth)
    assert.equal(bad.status, 400)
  })

  it('UT-RT-18 [regression BUG-15] role changes are audited with the caller IP and user agent', async () => {
    const admin = fakeUser({ role: 'admin' })
    const target = fakeUser({ role: 'founder', email: 'target@x.pk' })
    mock.method(User, 'findById', (id) => q(String(id) === String(target._id) ? target : admin))
    const entries = []
    mock.method(AuditLog, 'create', async (doc) => {
      entries.push(doc)
      return doc
    })
    const res = await request(app)
      .patch(`/api/users/${target._id}/role`)
      .set('Authorization', `Bearer ${signAccessToken(admin)}`)
      .set('User-Agent', 'unit-test-agent')
      .send({ role: 'consultant' })
    assert.equal(res.status, 200)
    assert.equal(entries[0].action, 'ADMIN_ROLE_CHANGED')
    assert.equal(entries[0].userAgent, 'unit-test-agent')
    assert.ok(entries[0].ip, 'IP is recorded')
  })

  it('UT-RT-19 [regression BUG-13] support contact errors return 500 instead of an unhandled rejection', async () => {
    mock.method(SupportTicket, 'create', async () => {
      throw new Error('insert failed')
    })
    const res = await request(app)
      .post('/api/support/contact')
      .timeout(3000)
      .send({ name: 'Ali', email: 'ali@x.pk', subject: 'Help me', message: 'Something is not working right' })
    assert.equal(res.status, 500)
  })

  it('UT-RT-20 [regression BUG-16] ticket filters ignore operator objects and escape search terms', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    let filter
    mock.method(SupportTicket, 'find', (f) => {
      filter = f
      return q([])
    })
    mock.method(SupportTicket, 'countDocuments', async () => 0)
    const res = await request(app)
      .get('/api/support/tickets?status[$ne]=RESOLVED&search=a.b*')
      .set('Authorization', auth)
    assert.equal(res.status, 200)
    assert.equal(filter.status, undefined)
    assert.equal(filter.$or[0].ticketNumber.$regex, 'a\\.b\\*')
  })
})

describe('UT-RT-ROAD: Roadmap routes', () => {
  it('UT-RT-21 [regression BUG-05] first roadmap load copies task prerequisites', async () => {
    const auth = signIn(fakeUser())
    let inserted = []
    let findCalls = 0
    mock.method(BusinessProfile, 'findOne', () => q(null))
    mock.method(UserTask, 'find', () => q(() => (findCalls++ === 0 ? [] : [])))
    mock.method(MasterTask, 'find', () =>
      q([
        {
          taskId: 'val-01',
          stageNumber: 1,
          stageName: 'Validation',
          title: 'A',
          description: 'desc',
          prerequisites: [],
          order: 1,
        },
        {
          taskId: 'val-02',
          stageNumber: 1,
          stageName: 'Validation',
          title: 'B',
          description: 'desc',
          prerequisites: ['val-01'],
          order: 2,
        },
      ])
    )
    mock.method(UserTask, 'insertMany', async (docs) => {
      inserted = docs
      return docs
    })
    const res = await request(app).get('/api/roadmap').set('Authorization', auth)
    assert.equal(res.status, 200)
    assert.deepEqual(inserted.find((t) => t.masterTaskId === 'val-02').prerequisites, ['val-01'])
  })

  it('UT-RT-22 [regression BUG-04] admin-created tasks default to universal filter tags', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    let created
    mock.method(MasterTask, 'findOne', () => q(null))
    mock.method(MasterTask, 'find', () => q([]))
    mock.method(MasterTask, 'create', async (doc) => {
      created = doc
      return { _id: oid(), ...doc }
    })
    mock.method(AuditLog, 'create', async (d) => d)
    const res = await request(app).post('/api/roadmap/admin/master-tasks').set('Authorization', auth).send({
      stageNumber: 2,
      title: 'Register for PST',
      description: 'Register with the provincial revenue authority',
    })
    assert.equal(res.status, 201)
    for (const key of ['stages', 'industries', 'entityTypes', 'budgetTiers', 'countries']) {
      assert.deepEqual(created.filterTags[key], [], `${key} must not contain display labels`)
    }
  })

  it('UT-RT-23 rejects master-task prerequisites that would create a cycle', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    mock.method(MasterTask, 'findOne', () => q(null))
    mock.method(MasterTask, 'find', (filter) =>
      q(filter?.taskId ? [{ taskId: 'x-1' }] : [{ taskId: 'x-1', prerequisites: ['new-task'] }])
    )
    const res = await request(app)
      .post('/api/roadmap/admin/master-tasks')
      .set('Authorization', auth)
      .send({
        taskId: 'new-task',
        stageNumber: 1,
        title: 'Loop',
        description: 'This would loop',
        prerequisites: ['x-1'],
      })
    assert.equal(res.status, 400)
    assert.match(res.body.message, /Circular/)
  })

  it('UT-RT-24 blocks progress on a task whose prerequisites are incomplete', async () => {
    const auth = signIn(fakeUser())
    const task = { _id: oid(), stageNumber: 1, status: 'ACTIVE', prerequisites: ['val-01'], sprintQuestions: [] }
    mock.method(UserTask, 'findOne', () => q(task))
    mock.method(UserTask, 'find', () => q([{ masterTaskId: 'val-01', status: 'ACTIVE' }]))
    const res = await request(app)
      .put(`/api/roadmap/tasks/${task._id}`)
      .set('Authorization', auth)
      .send({ status: 'COMPLETED' })
    assert.equal(res.status, 403)
    assert.deepEqual(res.body.incompletePrerequisites, ['val-01'])
  })

  it('UT-RT-25 intake rejects unsupported industry codes', async () => {
    const auth = signIn(fakeUser())
    const res = await request(app)
      .post('/api/roadmap/intake')
      .set('Authorization', auth)
      .send({ businessName: 'Chai Co', industry: 'spaceships', stage: 'idea' })
    assert.equal(res.status, 400)
  })

  it('UT-RT-25b saves partial sprint answers as a draft when status is ACTIVE', async () => {
    const auth = signIn(fakeUser())
    const task = {
      _id: oid(),
      masterTaskId: 'val-01',
      stageNumber: 1,
      status: 'ACTIVE',
      prerequisites: [],
      sprintQuestions: [
        { id: 'q1', question: 'Target customer?' },
        { id: 'q2', question: 'Pain point?' },
      ],
      sprintAnswers: new Map(),
      async save() {
        return this
      },
    }
    mock.method(UserTask, 'findOne', () => q(task))
    mock.method(UserTask, 'find', () => q([task]))
    mock.method(AuditLog, 'create', async (d) => d)

    const draftRes = await request(app)
      .put(`/api/roadmap/tasks/${task._id}`)
      .set('Authorization', auth)
      .send({ status: 'ACTIVE', sprintAnswers: { q1: 'Retail shopkeepers in Lahore', q2: '' } })
    assert.equal(draftRes.status, 200)
    assert.equal(task.status, 'ACTIVE')
    assert.deepEqual(task.sprintAnswers, { q1: 'Retail shopkeepers in Lahore' })
  })

  it('UT-RT-25c updates venture profile in-place without resetting tasks', async () => {
    const user = fakeUser()
    const auth = signIn(user)
    let updateFilter
    let updateDoc
    let deletedCalled = false
    const updatedProfile = {
      _id: oid(),
      user: user._id,
      businessName: 'PakScale Cloud',
      industry: 'saas',
      stage: 'mvp',
      entityType: 'llc_smc',
      budgetRange: '2m_5m',
      country: 'Pakistan',
      teamSize: 6,
      primaryGoal: 'Launch beta with 20 SMEs',
    }
    mock.method(BusinessProfile, 'findOneAndUpdate', async (filter, doc) => {
      updateFilter = filter
      updateDoc = doc
      return updatedProfile
    })
    mock.method(UserTask, 'deleteMany', async () => {
      deletedCalled = true
      return { deletedCount: 0 }
    })
    mock.method(AuditLog, 'create', async (d) => d)

    const res = await request(app).put('/api/roadmap/profile').set('Authorization', auth).send({
      businessName: '  PakScale Cloud  ',
      industry: 'saas',
      stage: 'mvp',
      entityType: 'llc_smc',
      budgetRange: '2m_5m',
      country: 'Pakistan',
      teamSize: 6,
      primaryGoal: 'Launch beta with 20 SMEs',
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.success, true)
    assert.equal(String(updateFilter.user), String(user._id))
    assert.equal(updateDoc.businessName, 'PakScale Cloud')
    assert.equal(updateDoc.teamSize, 6)
    assert.equal(deletedCalled, false, 'editing profile must preserve roadmap tasks')
  })

  it('UT-RT-25d returns 404 when editing a nonexistent venture profile', async () => {
    const auth = signIn(fakeUser())
    mock.method(BusinessProfile, 'findOneAndUpdate', async () => null)

    const res = await request(app).put('/api/roadmap/profile').set('Authorization', auth).send({
      businessName: 'Ghost Venture',
      industry: 'saas',
      stage: 'idea',
    })
    assert.equal(res.status, 404)
  })

  it('UT-RT-25e deletes venture profile and clears roadmap tasks', async () => {
    const user = fakeUser()
    const auth = signIn(user)
    let deleteTasksFilter
    mock.method(BusinessProfile, 'findOneAndDelete', async (filter) => ({
      _id: oid(),
      user: filter.user,
      businessName: 'PakScale Cloud',
    }))
    mock.method(UserTask, 'deleteMany', async (filter) => {
      deleteTasksFilter = filter
      return { deletedCount: 12 }
    })
    mock.method(AuditLog, 'create', async (d) => d)

    const res = await request(app).delete('/api/roadmap/profile').set('Authorization', auth)
    assert.equal(res.status, 200)
    assert.equal(res.body.success, true)
    assert.equal(res.body.removedTasks, 12)
    assert.equal(String(deleteTasksFilter.user), String(user._id))
  })
})

describe('UT-RT-FIN: CapEx, dashboard, mentor finance routes', () => {
  it('UT-RT-26 capex preview computes a feasibility result from the template', async () => {
    const auth = signIn(fakeUser())
    const tpl = { _id: oid(), ...templates[0] }
    mock.method(Template, 'findById', async () => tpl)
    const res = await request(app)
      .post('/api/capex/preview')
      .set('Authorization', auth)
      .send({ templateId: String(tpl._id), facilitySize: 'medium' })
    assert.equal(res.status, 200)
    assert.equal(res.body.result.facilitySize, 'medium')
    assert.ok(res.body.result.totalInvestment > 0)
  })

  it('UT-RT-27 [regression BUG-11] the dashboard limits a mentor to their own CapEx models', async () => {
    const mentor = fakeUser({ role: 'mentor' })
    const auth = signIn(mentor)
    const filters = []
    mock.method(CapexModel, 'countDocuments', async (f) => {
      filters.push(f)
      return 0
    })
    mock.method(CapexModel, 'find', (f) => {
      filters.push(f)
      return q([])
    })
    mock.method(Outreach, 'aggregate', async () => [])
    mock.method(Meta, 'findOne', () => q(null))
    const res = await request(app).get('/api/dashboard').set('Authorization', auth)
    assert.equal(res.status, 200)
    for (const f of filters) {
      assert.equal(String(f.user), String(mentor._id))
      assert.equal(f.region, undefined, 'no region-wide visibility for mentors')
    }
  })

  it('UT-RT-27b [regression BUG-20] consultants see their region plus their own CapEx models', async () => {
    const consultant = fakeUser({ role: 'consultant' })
    const auth = signIn(consultant)
    let filter
    mock.method(CapexModel, 'find', (f) => {
      filter = f
      return q([])
    })
    const res = await request(app).get('/api/capex').set('Authorization', auth)
    assert.equal(res.status, 200)
    assert.deepEqual(
      filter.$or.map((c) => String(c.region || c.user)),
      [String(consultant.region), String(consultant._id)]
    )

    mock.restoreAll()
    const noRegion = fakeUser({ role: 'consultant', region: null })
    const auth2 = signIn(noRegion)
    mock.method(CapexModel, 'find', (f) => {
      filter = f
      return q([])
    })
    await request(app).get('/api/capex').set('Authorization', auth2)
    assert.deepEqual(Object.keys(filter), ['user'], 'no region means own models only')
  })

  it('UT-RT-28 [regression BUG-08] payout ledger uses stored fees so gross = fee + mentor net', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    const paidOutAt = new Date('2026-12-01T00:00:00Z')
    mock.method(Booking, 'find', () =>
      q([
        {
          _id: oid(),
          amountPaid: 11500,
          platformFeeAmount: 1500,
          mentorPayoutAmount: 10000,
          status: 'COMPLETED',
          paymentStatus: 'CONFIRMED',
          payoutStatus: 'PAID',
          paidOutAt,
          founder: { name: 'F', email: 'f@x.pk' },
          mentor: { name: 'M', user: { email: 'mentor@x.pk' } },
        },
      ])
    )
    const res = await request(app).get('/api/mentors/workspace/admin/payouts/export').set('Authorization', auth)
    assert.equal(res.status, 200)
    const row = res.body.ledger[0]
    assert.equal(row.platformFeePkr, 1500)
    assert.equal(row.mentorNetPayoutPkr, 10000)
    assert.equal(row.grossAmountPkr, row.platformFeePkr + row.mentorNetPayoutPkr)
    assert.equal(row.mentorEmail, 'mentor@x.pk')
    assert.equal(row.payoutPaidAt, paidOutAt.toISOString())
    assert.equal(res.body.totalGrossPkr, res.body.totalPlatformFeePkr + res.body.totalMentorPayoutPkr)
  })

  it('UT-RT-29 [regression BUG-09] rescheduling a paid booking keeps the amounts charged', async () => {
    const admin = fakeUser({ role: 'admin' })
    const auth = signIn(admin)
    const start = new Date(Date.now() + 3 * 86400000)
    start.setUTCHours(9, 0, 0, 0)
    const mentor = {
      _id: oid(),
      hourlyRate: 99999,
      timezone: 'UTC',
      availability: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => ({
        weekday: d,
        startTime: '00:00',
        endTime: '23:30',
      })),
    }
    const booking = {
      _id: oid(),
      founder: oid(),
      mentor,
      status: 'CONFIRMED',
      paymentStatus: 'CONFIRMED',
      durationMins: 60,
      amountPaid: 11500,
      platformFeeAmount: 1500,
      mentorPayoutAmount: 10000,
      scheduledStartUtc: new Date(),
      save: async () => booking,
    }
    mock.method(Booking, 'updateMany', async () => ({ modifiedCount: 0 }))
    mock.method(Booking, 'findById', () => q(booking))
    mock.method(Booking, 'find', () => q([]))
    mock.method(AuditLog, 'create', async (d) => d)
    const res = await request(app)
      .patch(`/api/mentors/bookings/${booking._id}/reschedule`)
      .set('Authorization', auth)
      .send({ scheduledStartUtc: start.toISOString(), durationMins: 60 })
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.equal(booking.amountPaid, 11500)
    assert.equal(booking.mentorPayoutAmount, 10000)
  })

  it('UT-RT-30 [regression BUG-10] an expired, released hold cannot be rescheduled back into a slot', async () => {
    const founder = fakeUser()
    const auth = signIn(founder)
    const booking = {
      _id: oid(),
      founder: founder._id,
      mentor: { availability: [] },
      status: 'CANCELLED',
      paymentStatus: 'CANCELLED',
      durationMins: 45,
      save: async () => assert.fail('must not save'),
    }
    mock.method(Booking, 'updateMany', async () => ({ modifiedCount: 1 }))
    mock.method(Booking, 'findById', () => q(booking))
    const start = new Date(Date.now() + 2 * 86400000)
    start.setUTCMinutes(0, 0, 0)
    const res = await request(app)
      .patch(`/api/mentors/bookings/${booking._id}/reschedule`)
      .set('Authorization', auth)
      .send({ scheduledStartUtc: start.toISOString(), durationMins: 45 })
    assert.equal(res.status, 409)
  })

  it('UT-RT-31 booking rejects times in the past or off the 15-minute grid', async () => {
    const auth = signIn(fakeUser())
    const res = await request(app)
      .post('/api/mentors/book')
      .set('Authorization', auth)
      .send({
        mentorId: String(oid()),
        scheduledStartUtc: '2020-01-01T10:00:00Z',
        durationMins: 45,
        termsAccepted: true,
      })
    assert.equal(res.status, 400)
  })

  it('UT-RT-32 a founder cannot book a session with their own mentor profile', async () => {
    const founder = fakeUser()
    const auth = signIn(founder)
    const start = new Date(Date.now() + 2 * 86400000)
    start.setUTCMinutes(0, 0, 0)
    mock.method(MentorProfile, 'findOne', async () => ({
      _id: oid(),
      user: founder._id,
      isVerified: true,
      availability: [],
    }))
    const res = await request(app)
      .post('/api/mentors/book')
      .set('Authorization', auth)
      .send({ mentorId: String(oid()), scheduledStartUtc: start.toISOString(), durationMins: 45, termsAccepted: true })
    assert.equal(res.status, 400)
    assert.match(res.body.message, /yourself/)
  })

  it('UT-RT-33 JazzCash return rejects callbacks with an invalid signature', async () => {
    const res = await request(app)
      .post('/api/mentors/jazzcash/return')
      .type('form')
      .send({ ppmpf_1: String(oid()), pp_SecureHash: 'bad' })
    assert.equal(res.status, 401)
  })
})

describe('UT-RT-AI: Advisor quota governance', () => {
  it('validates advisor language before quota use and passes it through to the offline answer', async () => {
    let used = 0
    mock.method(AdvisorUsage, 'findOneAndUpdate', async () => {
      used++
      return { count: used }
    })
    const chat = (language) =>
      request(app).post('/api/advisor/chat').send({ message: 'How can I test demand?', language })
    await chat('unknown').expect(400)
    assert.equal(used, 0)
    const answer = await chat('Urdu').expect(200)
    assert.match(answer.body.text, /\p{Script=Arabic}/u)
    assert.equal(answer.body.source, 'offline')
    assert.equal(used, 1)
  })

  it('UT-RT-34 [regression BUG-12] quota exhaustion is detected atomically (duplicate-key on upsert)', async () => {
    mock.method(AdvisorUsage, 'findOneAndUpdate', async (filter, _update, options) => {
      if (!options.upsert) return null
      assert.deepEqual(filter.count, { $lt: 5 }, 'guest limit enforced inside the update filter')
      const err = new Error('E11000 duplicate key')
      err.code = 11000
      throw err
    })
    const res = await request(app).post('/api/advisor/chat').send({ message: 'How do I get an NTN?' })
    assert.equal(res.status, 429)
    assert.equal(res.body.quotaExceeded, true)
    assert.ok(Number(res.headers['retry-after']) > 0)
  })

  it('allows the second simultaneous first question when a new counter already exists', async () => {
    const spend = mock.method(AdvisorUsage, 'findOneAndUpdate', async (filter, update, options) => {
      assert.equal(filter.count.$lt, 5)
      assert.equal(update.$inc.count, 1)
      if (options.upsert) throw Object.assign(new Error('Concurrent insert'), { code: 11000 })
      return { count: 2 }
    })
    const result = await request(app).post('/api/advisor/chat').send({ message: 'How can I test demand?' }).expect(200)
    assert.equal(result.body.quota, undefined)
    assert.equal(spend.mock.callCount(), 2)
  })

  it('UT-RT-35 rejects stale credentials without spending either allowance', async () => {
    const user = fakeUser({ tokenVersion: 4 })
    const stale = signAccessToken({ ...user, tokenVersion: 3 })
    mock.method(User, 'findById', async () => user)
    const spend = mock.method(AdvisorUsage, 'findOneAndUpdate', async () => ({ count: 1 }))
    await request(app)
      .post('/api/advisor/chat')
      .set('Authorization', 'Bearer ' + stale)
      .send({ message: 'hello' })
      .expect(401)
    assert.equal(spend.mock.callCount(), 0)
  })

  it('rolls the quota over at midnight in Karachi including the year boundary', () => {
    const user = fakeUser()
    const before = quotaWindow(user, '', new Date('2026-12-31T18:59:59Z'))
    const after = quotaWindow(user, '', new Date('2026-12-31T19:00:00Z'))
    assert.equal(before.key.date, '2026-12-31')
    assert.equal(before.resetsAt, '2026-12-31T19:00:00.000Z')
    assert.equal(after.key.date, '2027-01-01')
    assert.equal(after.limit, 30)
  })

  it('releases a reserved question if profile lookup fails', async () => {
    const user = fakeUser()
    const bearer = signIn(user)
    mock.method(AdvisorUsage, 'findOneAndUpdate', async () => ({ count: 1 }))
    mock.method(BusinessProfile, 'findOne', () => {
      throw Error('Simulated failure')
    })
    const release = mock.method(AdvisorUsage, 'updateOne', async () => ({}))
    await request(app).post('/api/advisor/chat').set('Authorization', bearer).send({ message: 'Hello' }).expect(502)
    assert.equal(release.mock.callCount(), 1)
    const [key, update] = release.mock.calls[0].arguments
    assert.equal(key.identifier, String(user._id))
    assert.equal(update.$inc.count, -1)
  })

  it('UT-RT-36 signed-in founders get the 30/day quota and an offline answer without provider keys', async () => {
    const user = fakeUser()
    mock.method(User, 'findById', async () => user)
    let filter
    mock.method(AdvisorUsage, 'findOneAndUpdate', async (f) => {
      filter = f
      return { count: 1 }
    })
    mock.method(BusinessProfile, 'findOne', () => q({ businessName: 'Chai Co', industry: 'service' }))
    const res = await request(app)
      .post('/api/advisor/chat')
      .set('Authorization', `Bearer ${signAccessToken(user)}`)
      .send({ message: 'Business plan please' })
    assert.equal(res.status, 200)
    assert.equal(filter.identifier, String(user._id))
    assert.deepEqual(filter.count, { $lt: 30 })
    assert.equal(res.body.provider, 'Business Craft Advisor')
  })
})

describe('UT-RT-COMP: Compliance routes', () => {
  it('UT-RT-37 public deadlines list only reviewed, resolvable rules sorted by urgency', async () => {
    let filter
    const soon = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    const later = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10)
    mock.method(ComplianceDeadline, 'find', (f) => {
      filter = f
      return q([
        { _id: oid(), title: 'Later', dueDate: later, reminderDays: [30] },
        { _id: oid(), title: 'Unparseable', dueDate: 'rolling basis' },
        { _id: oid(), title: 'Soon', dueDate: soon },
      ])
    })
    const res = await request(app).get('/api/compliance/deadlines')
    assert.equal(res.status, 200)
    assert.deepEqual(
      res.body.deadlines.map((d) => d.title),
      ['Soon', 'Later']
    )
    assert.equal(filter.active, true)
    assert.ok(filter.reviewedAt.$gte instanceof Date)
  })

  it('UT-RT-38 [regression BUG-21] a one-time deadline in the past cannot be created', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    const res = await request(app).post('/api/compliance/deadlines').set('Authorization', auth).send({
      title: 'Old filing',
      agency: 'FBR',
      dueDate: '2020-01-01',
      desc: 'An old one',
      sourceUrl: 'https://fbr.gov.pk/x',
    })
    assert.equal(res.status, 400)
    assert.match(res.body.message, /past/)
  })

  it('UT-RT-39 [regression BUG-22] deadline PATCH rejects a non-boolean "active" flag', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    const res = await request(app)
      .patch(`/api/compliance/deadlines/${oid()}`)
      .set('Authorization', auth)
      .send({ active: 'false' })
    assert.equal(res.status, 400)
  })

  it('UT-RT-40 grants list marks stale source reviews as needing review', async () => {
    const res = await request(app).get('/api/compliance/grants')
    assert.equal(res.status, 200)
    for (const grant of res.body.grants) {
      assert.equal(typeof grant.acceptingApplications, 'boolean')
      if (!grant.acceptingApplications) assert.ok(['Review required', 'Closed', 'Open'].includes(grant.status))
    }
  })

  it('UT-RT-41 excludes seen notifications unless includeSeen=true is requested', async () => {
    const auth = signIn(fakeUser())
    const seenFilters = []
    mock.method(NotificationLog, 'find', (filter) => {
      seenFilters.push(filter)
      return q([])
    })

    const unseenRes = await request(app).get('/api/compliance/notifications').set('Authorization', auth)
    assert.equal(unseenRes.status, 200)
    assert.equal(seenFilters[0].seenAt, null)

    const allRes = await request(app).get('/api/compliance/notifications?includeSeen=true').set('Authorization', auth)
    assert.equal(allRes.status, 200)
    assert.equal('seenAt' in seenFilters[1], false)
  })

  it('UT-RT-42 marks selected notifications as seen and validates IDs', async () => {
    const user = fakeUser()
    const auth = signIn(user)
    const n1 = String(oid())
    let updateFilter
    let updatePatch

    mock.method(NotificationLog, 'updateMany', async (filter, patch) => {
      updateFilter = filter
      updatePatch = patch
      return { modifiedCount: 1 }
    })

    const badRes = await request(app)
      .post('/api/compliance/notifications/mark-seen')
      .set('Authorization', auth)
      .send({ ids: ['not-an-id'] })
    assert.equal(badRes.status, 400)

    const okRes = await request(app)
      .post('/api/compliance/notifications/mark-seen')
      .set('Authorization', auth)
      .send({ ids: [n1] })
    assert.equal(okRes.status, 200)
    assert.equal(okRes.body.success, true)
    assert.equal(okRes.body.seenCount, 1)
    assert.equal(String(updateFilter.user), String(user._id))
    assert.equal(updateFilter.seenAt, null)
    assert.deepEqual(updateFilter._id.$in, [n1])
    assert.ok(updatePatch.$set.seenAt instanceof Date)
  })

  it('UT-RT-43 POST /api/compliance/scan/trigger enforces admin role and runs scan', async () => {
    const founderAuth = signIn(fakeUser({ role: 'founder' }))
    const forbidden = await request(app).post('/api/compliance/scan/trigger').set('Authorization', founderAuth)
    assert.equal(forbidden.status, 403)

    mock.restoreAll()
    const adminAuth = signIn(fakeUser({ role: 'admin' }))
    mock.method(ComplianceDeadline, 'find', () => q([]))
    mock.method(User, 'find', () => q([]))
    mock.method(BusinessProfile, 'find', () => q([]))
    const ok = await request(app).post('/api/compliance/scan/trigger').set('Authorization', adminAuth)
    assert.equal(ok.status, 200)
    assert.equal(ok.body.success, true)
  })

  it('UT-RT-44 mentor approve escapes name HTML and mentor reject links to /app/mentors', async () => {
    const admin = fakeUser({ role: 'admin' })
    const mentorUser = fakeUser({ name: '<b>Ayesha</b>', email: 'ayesha@x.pk', role: 'founder' })
    const mentor = {
      _id: oid(),
      user: mentorUser._id,
      name: '<b>Ayesha</b>',
      isVerified: false,
      status: 'PENDING',
      save: async () => mentor,
    }
    const savedLogs = []
    mock.method(User, 'findById', (id) => q(String(id) === String(mentorUser._id) ? mentorUser : admin))
    mock.method(User, 'updateOne', async () => ({ modifiedCount: 1 }))
    mock.method(MentorProfile, 'findById', () => q(mentor))
    mock.method(MentorProfile, 'countDocuments', async () => 0)
    mock.method(Booking, 'updateMany', async () => ({ modifiedCount: 0 }))
    mock.method(AuditLog, 'create', async (doc) => doc)
    mock.method(NotificationLog, 'findOne', async () => null)
    mock.method(NotificationLog.prototype, 'save', async function save() {
      savedLogs.push(this.toObject())
      return this
    })

    const auth = `Bearer ${signAccessToken(admin)}`
    const approveRes = await request(app).patch(`/api/mentors/${mentor._id}/approve`).set('Authorization', auth)
    assert.equal(approveRes.status, 200)
    const approveHtml = savedLogs.at(-1).htmlMessage
    assert.ok(approveHtml.includes('&lt;b&gt;Ayesha&lt;/b&gt;'))
    assert.ok(!approveHtml.includes('<b>Ayesha</b>'))

    const rejectRes = await request(app)
      .patch(`/api/mentors/${mentor._id}/reject`)
      .set('Authorization', auth)
      .send({ reason: 'Incomplete credentials' })
    assert.equal(rejectRes.status, 200)
    const rejectHtml = savedLogs.at(-1).htmlMessage
    assert.ok(rejectHtml.includes('/app/mentors"'))
  })

  it('UT-RT-45 dashboard integration status checks active AI_PROVIDER and HTTPS CLIENT_ORIGIN', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    const prev = {
      AI_PROVIDER: process.env.AI_PROVIDER,
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
      CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
    }
    try {
      process.env.AI_PROVIDER = 'openai'
      process.env.OPENAI_API_KEY = 'sk-valid-production-key-1234567890'
      process.env.CLIENT_ORIGIN = 'http://localhost:5173'
      const res = await request(app).get('/api/dashboard/integrations/status').set('Authorization', auth)
      assert.equal(res.status, 200)
      assert.equal(res.body.integrations.aiAdvisor.provider, 'openai')
      assert.equal(res.body.integrations.aiAdvisor.configured, true)
      assert.equal(res.body.booking.enabled, false)
      assert.ok(res.body.booking.reasonsNotReady.some((r) => /CLIENT_ORIGIN/i.test(r)))
    } finally {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete process.env[k]
        else process.env[k] = v
      }
    }
  })

  it('UT-RT-46 support ticket reply reports delivery status accurately when SMTP delivery fails', async () => {
    const auth = signIn(fakeUser({ role: 'admin' }))
    const ticket = {
      _id: oid(),
      ticketNumber: 'TICK-1',
      name: 'Ali',
      email: 'ali@x.pk',
      subject: 'Billing',
      message: 'Need help with invoice',
      status: 'OPEN',
      replies: [],
      save: async () => ticket,
    }
    mock.method(SupportTicket, 'findById', async () => ticket)
    mock.method(NotificationLog.prototype, 'save', async () => {
      throw new Error('simulated failure')
    })

    const res = await request(app)
      .patch(`/api/support/tickets/${ticket._id}`)
      .set('Authorization', auth)
      .send({ replyMessage: 'We are looking into this.' })
    assert.equal(res.status, 200)
    assert.equal(res.body.message, 'Ticket updated successfully.')
  })
})

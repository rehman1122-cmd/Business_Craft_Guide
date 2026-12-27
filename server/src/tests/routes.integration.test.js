import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { mock } from 'node:test'

if (!process.env.JWT_REFRESH_SECRET) {
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-min-32-chars-long-for-testing-only'
}

import request from 'supertest'
import { connectDb } from '../config/db.js'
import { runProductionBootstrap } from '../seed/bootstrapProduction.js'
import { jazzCashSignature } from '../services/jazzCashService.js'
import { app } from '../index.js'
import { User } from '../models/User.js'
import { Region } from '../models/Region.js'
import { Review } from '../models/Review.js'
import { MasterTask } from '../models/MasterTask.js'
import { UserTask } from '../models/UserTask.js'
import { SupportTicket } from '../models/SupportTicket.js'
import { AdvisorUsage } from '../models/AdvisorUsage.js'
import { ComplianceDeadline } from '../models/ComplianceDeadline.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { NotificationLog } from '../models/NotificationLog.js'
import { computeDynamicDaysLeft } from '../utils/complianceDates.js'
import { runComplianceScan } from '../workers/complianceWorker.js'
import {
  renderEmailTemplate,
  renderAuthCodeEmail,
  renderComplianceReminderTemplate,
  htmlToPlainText,
  processEmailRetry,
} from '../services/emailService.js'
import { signToken } from '../middleware/auth.js'
import { generateMentorUtcSlots } from '../routes/mentors.js'
import { generateBusinessPlanPdf } from '../utils/pdfGenerator.js'
import { Writable } from 'stream'

async function runIntegrationTests() {
  console.log('Running real Supertest route integration tests...')
  const connection = await connectDb()
  const quotaIndexes = await AdvisorUsage.collection.indexes()
  assert.ok(
    quotaIndexes.some((index) => index.unique && index.key.identifier === 1 && index.key.date === 1),
    'Quota uniqueness must be enforced before the first request'
  )
  // CI starts with an empty database. Insert missing reference data without
  // clearing existing collections or using configured bootstrap credentials.
  await runProductionBootstrap({})

  // 1. Health Endpoint
  console.log('Testing GET /api/health...')
  const healthRes = await request(app).get('/api/health')
  assert.equal(healthRes.body.service, 'business-craft-guide-api')

  // 2. Auth Security: Register Code Leak Prevention
  console.log('Testing POST /api/auth/register (No Code Leak)...')
  const regFail = await request(app).post('/api/auth/register').send({ name: 'A', email: 'invalid-email' })
  assert.equal(regFail.status, 400, 'Must validate input data')

  // 3. Auth Security: Passwordless Login OTP Endpoints Removed
  console.log('Testing POST /api/auth/send-login-otp (Must Be 404 / Removed)...')
  const otpRes = await request(app)
    .post('/api/auth/send-login-otp')
    .send({ email: 'nonexistent.user.test@businesscraftguide.com' })
  assert.equal(otpRes.status, 404, 'Passwordless login OTP endpoint must be removed')

  // 4. Auth Security: Forgot Password (No Reset Code Leak)
  console.log('Testing POST /api/auth/forgot-password (No Reset Code in Response)...')
  const forgotRes = await request(app).post('/api/auth/forgot-password').send({ email: 'random.founder@example.com' })
  assert.equal(forgotRes.status, 200)
  assert.equal(forgotRes.body.resetOtp, undefined, 'CRITICAL: resetOtp must NEVER be returned in response')

  // 5. Auth Security: Founder Special Login Backdoor Removed
  console.log('Testing POST /api/auth/founder-special-login (Must Be 404 / Removed)...')
  const invalidCodeRes = await request(app)
    .post('/api/auth/founder-special-login')
    .send({ email: 'founder@test.pk', specialCode: 'INVALID-CODE-XYZ' })
  assert.equal(invalidCodeRes.status, 404, 'Backdoor endpoint must be removed')

  // 6. RBAC Protection: Protected Endpoints
  console.log('Testing RBAC: Unauthenticated Access Blocked...')
  const unauthRoadmap = await request(app).get('/api/roadmap')
  assert.equal(unauthRoadmap.status, 401)

  const unauthWorker = await request(app).post('/api/compliance/worker/run')
  assert.equal(unauthWorker.status, 401)

  // 7. RBAC Protection: Non-Admin Worker Run Forbidden
  console.log('Testing RBAC: Non-Admin Forbidden on Compliance Worker...')
  let founderUser = await User.findOne({ email: 'test.integration.founder@businesscraftguide.com' })
  if (!founderUser) {
    const region = await Region.findOne()
    founderUser = await User.create({
      name: 'Integration Test Founder',
      email: 'test.integration.founder@businesscraftguide.com',
      password: 'SecurePassword123!',
      role: 'founder',
      region: region ? region._id : null,
      isEmailVerified: true,
    })
  } else if (founderUser.role !== 'founder') {
    founderUser.role = 'founder'
    await founderUser.save()
  }

  const founderToken = signToken(founderUser)
  const forbiddenWorker = await request(app)
    .post('/api/compliance/worker/run')
    .set('Authorization', `Bearer ${founderToken}`)
  assert.equal(forbiddenWorker.status, 403, 'Founders must not run the compliance worker')

  // 8. Mentors Directory & Booking Validation
  console.log('Testing Mentors: Directory & Booking Validations...')
  const mentorsRes = await request(app).get('/api/mentors')
  assert.equal(mentorsRes.status, 200)
  assert(Array.isArray(mentorsRes.body.mentors))

  // Past-date booking must be rejected
  const pastBookingRes = await request(app)
    .post('/api/mentors/book')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      mentorId: '65f000000000000000000099',
      scheduledStartUtc: '2020-01-01T10:00:00Z',
      durationMins: 45,
      termsAccepted: true,
    })
  assert.equal(pastBookingRes.status, 400, 'Past date bookings must be rejected')

  // Negative duration must be rejected
  const negativeDurationRes = await request(app)
    .post('/api/mentors/book')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      mentorId: '65f000000000000000000099',
      scheduledStartUtc: '2028-01-01T10:00:00Z',
      durationMins: -45,
      termsAccepted: true,
    })
  assert.equal(negativeDurationRes.status, 400, 'Negative duration bookings must be rejected')

  // 9. Compliance Notifications Endpoint
  console.log('Testing GET /api/compliance/notifications...')
  const notifRes = await request(app)
    .get('/api/compliance/notifications')
    .set('Authorization', `Bearer ${founderToken}`)
  assert.equal(notifRes.status, 200)
  assert(Array.isArray(notifRes.body.notifications))

  // 10. CapEx ObjectId Validation
  console.log('Testing GET /api/capex/invalid-id...')
  const invalidCapex = await request(app)
    .get('/api/capex/invalid-id-123')
    .set('Authorization', `Bearer ${founderToken}`)
  assert.equal(invalidCapex.status, 400, 'Invalid ObjectId must return 400')

  // 11. PDF Export Endpoint Test
  console.log('Testing GET /api/roadmap/business-plan/export (Server-Generated PDF)...')
  const pdfRes = await request(app)
    .get('/api/roadmap/business-plan/export')
    .set('Authorization', `Bearer ${founderToken}`)
    .responseType('blob')
  assert.equal(pdfRes.status, 200)
  assert.equal(pdfRes.headers['content-type'], 'application/pdf')
  assert(pdfRes.headers['content-disposition'].includes('.pdf'))
  const pdfHeader = pdfRes.body.slice(0, 4).toString('utf8')
  assert.equal(pdfHeader, '%PDF', 'Exported document must be a valid PDF binary')

  // 11. Advisor Status Endpoint (No Key Leak)
  console.log('Testing GET /api/advisor/status...')
  const advisorStatus = await request(app).get('/api/advisor/status')
  assert.equal(advisorStatus.status, 200)
  assert.equal(advisorStatus.body.active, true)
  assert.equal(advisorStatus.body.engine, 'Business Craft Deep Thinking API 2.0')
  assert.equal(advisorStatus.body.providers, undefined, 'Must not leak configured provider keys')

  // 12. Advisor Chat Endpoint (Fallback / Resiliency Check)
  console.log('Testing POST /api/advisor/chat...')
  await AdvisorUsage.deleteMany({})
  const chatRes = await request(app).post('/api/advisor/chat').send({ message: 'Generate 90-day launch roadmap' })
  assert.equal(chatRes.status, 200)
  assert.equal(typeof chatRes.body.text, 'string')
  assert(chatRes.body.text.length > 50)
  assert(Array.isArray(chatRes.body.suggestions))

  const ask = () =>
    request(app)
      .post('/api/advisor/chat')
      .set('Authorization', 'Bearer ' + founderToken)
      .send({ message: 'What should I plan first?' })
  // Force the built-in fallback while exercising actual quota storage.
  const previousProvider = process.env.AI_PROVIDER
  const oldKey = process.env.GROQ_API_KEY
  try {
    process.env.AI_PROVIDER = 'groq'
    process.env.GROQ_API_KEY = ''
    const first = await Promise.all([ask(), ask()])
    assert.ok(first.every((r) => r.status === 200 && !('quota' in r.body)))
    const key = { identifier: String(founderUser._id) }
    assert.equal((await AdvisorUsage.findOne(key)).count, 2)
    await AdvisorUsage.updateOne(key, { $set: { count: 29 } })
    const pair = await Promise.all([ask(), ask()])
    assert.deepEqual(pair.map((r) => r.status).sort(), [200, 429])
    assert.equal((await AdvisorUsage.findOne(key)).count, 30)
  } finally {
    if (previousProvider === undefined) delete process.env.AI_PROVIDER
    else process.env.AI_PROVIDER = previousProvider
    if (oldKey === undefined) delete process.env.GROQ_API_KEY
    else process.env.GROQ_API_KEY = oldKey
  }
  console.log('Passed concurrent first and last questions and independent guest allowance.')

  for (const stage of ['idea', 'revenue', 'mvp']) {
    await request(app)
      .post('/api/roadmap/intake')
      .set('Authorization', 'Bearer ' + founderToken)
      .send({
        businessName: 'Demo Lab',
        industry: 'saas',
        stage,
        entityType: 'sole_prop',
        teamSize: 1,
        budgetRange: 'under500k',
      })
      .expect(200)
    const read = async () =>
      (
        await request(app)
          .get('/api/roadmap')
          .set('Authorization', 'Bearer ' + founderToken)
          .expect(200)
      ).body.stages
    const stages = await read()
    const tasks = stages.flatMap((s) => s.tasks)
    assert.equal(stages.length, 4)
    assert.ok(stages.every((s) => s.tasks.length > 0))
    assert.ok(tasks.every((t) => t.prerequisites.every((id) => tasks.some((other) => other.masterTaskId === id))))
    const first = tasks.find((t) => t.masterTaskId === 'val-01')
    const draft = 'a'.repeat(5000)
    await request(app)
      .put('/api/roadmap/tasks/' + first.id)
      .set('Authorization', 'Bearer ' + founderToken)
      .send({ status: 'ACTIVE', sprintAnswers: { q_buyer: draft } })
      .expect(200)
    if (stage === 'idea') await UserTask.deleteMany({ user: founderUser._id, stageNumber: 4 })
    const reopened = await read()
    assert.ok(reopened[3].tasks.length)
    assert.equal(reopened[0].tasks.find((t) => t.id === first.id).sprintAnswers.q_buyer, draft)
  }
  console.log('Passed all maturity stages, repair and 5000-character draft round trips')
  await UserTask.deleteMany({ user: founderUser._id })
  await BusinessProfile.deleteOne({ user: founderUser._id })

  // 13. Admin Routes RBAC & Mentor Approval / Master Task CRUD
  console.log('Testing Admin RBAC & Mentor Approval Endpoints...')
  let adminUser = await User.findOne({ role: 'admin' })
  if (!adminUser) {
    adminUser = await User.create({
      name: 'Integration Admin',
      email: 'admin.integration@businesscraftguide.com',
      password: 'AdminSecurePassword123!',
      role: 'admin',
      isEmailVerified: true,
    })
  }
  const adminToken = signToken(adminUser)

  // Non-admin forbidden on admin mentor directory
  const forbiddenMentorDir = await request(app)
    .get('/api/mentors/admin/all')
    .set('Authorization', `Bearer ${founderToken}`)
  assert.equal(forbiddenMentorDir.status, 403, 'Founders must not access admin mentor directory')

  // Non-admin forbidden on admin master tasks
  const forbiddenMasterTasks = await request(app)
    .get('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${founderToken}`)
  assert.equal(forbiddenMasterTasks.status, 403, 'Founders must not access admin master tasks')

  // Admin access to mentor directory
  const adminMentorDir = await request(app).get('/api/mentors/admin/all').set('Authorization', `Bearer ${adminToken}`)
  assert.equal(adminMentorDir.status, 200)
  assert(Array.isArray(adminMentorDir.body.mentors))

  // Test mentor approval lifecycle
  const { MentorProfile } = await import('../models/MentorProfile.js')
  const applicantEmail = `applicant.${Date.now()}@businesscraftguide.com`
  const applicantUser = await User.create({
    name: 'Integration Test Mentor Applicant',
    email: applicantEmail,
    password: 'SecurePassword123!',
    role: 'founder',
    isEmailVerified: true,
  })

  const testMentor = await MentorProfile.create({
    user: applicantUser._id,
    name: 'Integration Test Mentor Applicant',
    title: 'Venture Architect',
    domain: 'FinTech & Capital Structuring',
    bio: 'Institutional mentor applicant testing verification flow.',
    hourlyRate: 15000,
    isVerified: false,
  })

  const approveRes = await request(app)
    .patch(`/api/mentors/${testMentor._id}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(approveRes.status, 200)
  assert.equal(approveRes.body.mentor.isVerified, true, 'Mentor must be verified upon approval')

  const rejectRes = await request(app)
    .patch(`/api/mentors/${testMentor._id}/reject`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ reason: 'Profile requires further review.' })
  assert.equal(rejectRes.status, 200)
  assert.equal(rejectRes.body.mentor.isVerified, false, 'Mentor must be unverified upon reject/revoke')

  await MentorProfile.findByIdAndDelete(testMentor._id)
  await User.findByIdAndDelete(applicantUser._id)

  // Test Master Task CRUD
  console.log('Testing Admin Master Task CRUD Endpoints...')
  const masterTasksRes = await request(app)
    .get('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(masterTasksRes.status, 200)
  assert(Array.isArray(masterTasksRes.body.tasks))

  const testTaskId = `test-task-${Date.now().toString(36)}`
  const createMasterTaskRes = await request(app)
    .post('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      taskId: testTaskId,
      stageNumber: 1,
      title: 'Institutional Unit Economics Audit',
      description: 'Audit gross margins and customer acquisition unit economics before scaling.',
      isMandatory: true,
      order: 99,
      sprintQuestions: [{ question: 'What is your current gross margin percentage?', placeholder: 'e.g. 65%' }],
    })
  assert.equal(createMasterTaskRes.status, 201)
  assert.equal(createMasterTaskRes.body.task.taskId, testTaskId)
  const createdDbId = createMasterTaskRes.body.task._id

  const updateMasterTaskRes = await request(app)
    .put(`/api/roadmap/admin/master-tasks/${createdDbId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Institutional Unit Economics & CAC Audit',
      isMandatory: false,
    })
  assert.equal(updateMasterTaskRes.status, 200)
  assert.equal(updateMasterTaskRes.body.task.title, 'Institutional Unit Economics & CAC Audit')
  assert.equal(updateMasterTaskRes.body.task.isMandatory, false)

  const deleteMasterTaskRes = await request(app)
    .delete(`/api/roadmap/admin/master-tasks/${createdDbId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send()
  assert.equal(deleteMasterTaskRes.status, 200)
  assert.equal(deleteMasterTaskRes.body.success, true)

  // 12. Phase 1: Security & Token Lifecycle Tests
  console.log('Testing Phase 1: Refresh tokens, revocation, and input validation...')
  const testEmail = 'test.phase1.auth@businesscraftguide.com'
  let testAuthUser = await User.findOne({ email: testEmail })
  if (!testAuthUser) {
    testAuthUser = new User({
      name: 'Phase1 Test User',
      email: testEmail,
      password: 'SecurePassword123!',
      role: 'founder',
      isEmailVerified: true,
      emailOtpAttempts: 0,
      loginOtpAttempts: 0,
    })
    await testAuthUser.save()
  } else {
    testAuthUser.isEmailVerified = true
    testAuthUser.tokenVersion = 0
    testAuthUser.revokedRefreshTokens = []
    testAuthUser.emailOtpAttempts = 0
    testAuthUser.loginOtpAttempts = 0
    await testAuthUser.save()
  }

  // 1.1 Auth bypass prevention: /verify-email must NEVER return tokens for already verified users
  const verifyBypassRes = await request(app).post('/api/auth/verify-email').send({ email: testEmail, code: '123456' })
  assert.equal(verifyBypassRes.status, 200)
  assert.equal(verifyBypassRes.body.success, true)
  assert.equal(verifyBypassRes.body.message, 'Email is already verified')
  assert.equal(verifyBypassRes.body.token, undefined, 'Access token must NOT be returned for already verified user')
  assert.equal(
    verifyBypassRes.body.refreshToken,
    undefined,
    'Refresh token must NOT be returned for already verified user'
  )

  const loginRes = await request(app).post('/api/auth/login').send({ email: testEmail, password: 'SecurePassword123!' })
  assert.equal(loginRes.status, 200)
  assert.ok(loginRes.body.token, 'Must return access token')
  assert.ok(loginRes.body.refreshToken, 'Must return refresh token')

  // 1.6 Refresh token rotation: rotating must revoke old refresh token
  const firstRefreshToken = loginRes.body.refreshToken
  const refreshRes = await request(app).post('/api/auth/refresh').send({ refreshToken: firstRefreshToken })
  assert.equal(refreshRes.status, 200)
  assert.ok(refreshRes.body.token, 'Must return new access token')
  assert.ok(refreshRes.body.refreshToken, 'Must return new refresh token')
  const secondRefreshToken = refreshRes.body.refreshToken

  // A rotated token inside the grace window must be rejected without revoking other sessions.
  const reusedOldTokenRes = await request(app).post('/api/auth/refresh').send({ refreshToken: firstRefreshToken })
  assert.equal(reusedOldTokenRes.status, 401, 'Reused refresh token must be rejected with 401')
  assert.match(reusedOldTokenRes.body.message, /just been rotated/i)

  // A different active session remains valid after the grace-window replay.
  const secondTokenRes = await request(app).post('/api/auth/refresh').send({ refreshToken: secondRefreshToken })
  assert.equal(secondTokenRes.status, 200, 'A replay inside the grace window must not revoke other sessions')

  const firstTokenHash = crypto.createHash('sha256').update(firstRefreshToken).digest('hex')
  await User.updateOne(
    { _id: testAuthUser._id, 'revokedRefreshTokens.tokenHash': firstTokenHash },
    { $set: { 'revokedRefreshTokens.$.rotatedAt': new Date(Date.now() - 11_000) } }
  )
  const lateReuseRes = await request(app).post('/api/auth/refresh').send({ refreshToken: firstRefreshToken })
  assert.equal(lateReuseRes.status, 401)
  assert.match(lateReuseRes.body.message, /reuse detected/i)

  const thirdTokenRes = await request(app)
    .post('/api/auth/refresh')
    .send({ refreshToken: secondTokenRes.body.refreshToken })
  assert.equal(thirdTokenRes.status, 401, 'Refresh token reuse after the grace window must revoke all sessions')

  // Log in again to test logout
  const loginAgainRes = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'SecurePassword123!' })
  assert.equal(loginAgainRes.status, 200)

  // Logout invalidation
  const logoutRes = await request(app).post('/api/auth/logout').send({ refreshToken: loginAgainRes.body.refreshToken })
  assert.equal(logoutRes.status, 200)

  // Re-using logged-out refresh token must be rejected
  const revokedRefreshRes = await request(app)
    .post('/api/auth/refresh')
    .send({ refreshToken: loginAgainRes.body.refreshToken })
  assert.equal(revokedRefreshRes.status, 401, 'Revoked refresh token must be rejected')

  // Logout-all invalidation
  const loginThirdRes = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'SecurePassword123!' })
  assert.equal(loginThirdRes.status, 200)

  const logoutAllRes = await request(app)
    .post('/api/auth/logout-all')
    .set('Authorization', `Bearer ${loginThirdRes.body.token}`)
    .send()
  assert.equal(logoutAllRes.status, 200)

  // Access token used after logout-all must be rejected due to tokenVersion increment
  const revokedAccessRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${loginThirdRes.body.token}`)
  assert.equal(revokedAccessRes.status, 401, 'Access token after logout-all must be unauthorized')

  // 1.4 CORS rejection: blocked origin must return 403 Forbidden
  const blockedCorsRes = await request(app).get('/api/health').set('Origin', 'https://unauthorized-attacker-site.com')
  assert.equal(blockedCorsRes.status, 403, 'Disallowed CORS origin must receive HTTP 403')

  // 1.5 Separate OTP counters: verify counter separation
  const unverifiedEmail = 'unverified.counter.test@businesscraftguide.com'
  await User.deleteMany({ email: unverifiedEmail })
  const unverifiedUser = new User({
    name: 'Unverified User',
    email: unverifiedEmail,
    password: 'SecurePassword123!',
    role: 'founder',
    isEmailVerified: false,
    emailVerificationCode: 'HASHEDCODE123',
    emailOtpAttempts: 0,
    loginOtpAttempts: 0,
  })
  await unverifiedUser.save()

  // Attempt invalid email verification
  const badVerifyRes = await request(app)
    .post('/api/auth/verify-email')
    .send({ email: unverifiedEmail, code: '000000' })
  assert.equal(badVerifyRes.status, 400)
  const checkedUser = await User.findById(unverifiedUser._id)
  assert.equal(checkedUser.emailOtpAttempts, 1, 'emailOtpAttempts must be incremented')
  assert.equal(checkedUser.loginOtpAttempts, 0, 'loginOtpAttempts must remain 0')

  // Zod parameter validation on invalid capex id format
  const invalidIdRes = await request(app)
    .get('/api/capex/not-a-valid-object-id')
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(invalidIdRes.status, 400, 'Invalid ObjectId param must yield 400')

  // 13. Phase 3: Mentor Booking Quality, Double Booking, Expired Holds, Payment Signature & Brief
  console.log('Testing Phase 3: Mentor double booking, expired holds, signature failure & pre-call brief...')
  const { Booking } = await import('../models/Booking.js')

  const mentorUser = await User.create({
    name: 'Brief Test Mentor',
    email: `mentor.${crypto.randomUUID()}@example.com`,
    password: 'SecurePassword123!',
    role: 'mentor',
    isEmailVerified: true,
  })
  const targetMentor = await MentorProfile.create({
    user: mentorUser._id,
    name: mentorUser.name,
    title: 'Advisor',
    domain: 'General',
    bio: 'Dedicated integration test mentor',
    hourlyRate: 5000,
    isVerified: true,
    status: 'VERIFIED',
    timezone: 'Asia/Karachi',
    availability: [{ weekday: 'Monday', startTime: '10:00', endTime: '11:00' }],
  })

  // Determine an upcoming matching slot for this mentor using generateMentorUtcSlots
  const mentorSlots = await generateMentorUtcSlots(targetMentor._id, 14, 45)
  assert.ok(mentorSlots.length > 0, 'Mentor must have available slots generated')
  const scheduledStartUtc = mentorSlots[0].startUtc
  assert.match(scheduledStartUtc, /T05:00:00\.000Z$/, '10 AM PKT should be 05:00 UTC')

  // 1. Initial Booking
  const book1Res = await request(app).post('/api/mentors/book').set('Authorization', `Bearer ${founderToken}`).send({
    mentorId: targetMentor._id.toString(),
    scheduledStartUtc,
    durationMins: 45,
    termsAccepted: true,
    shareSprintBriefConsent: true,
    notes: 'Initial test reservation for double booking check',
  })
  assert.equal(book1Res.status, 201)
  const initialBookingId = book1Res.body.booking._id
  assert.equal(book1Res.body.booking.shareSprintBriefConsent, true)

  // 2. Double Booking Prevention: same slot must be rejected with 409
  const doubleBookRes = await request(app)
    .post('/api/mentors/book')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      mentorId: targetMentor._id.toString(),
      scheduledStartUtc,
      durationMins: 45,
      termsAccepted: true,
      notes: 'Conflicting simultaneous reservation attempt',
    })
  assert.equal(doubleBookRes.status, 409, 'Double booking exact slot must be rejected with 409 Conflict')

  // 3. Expired Holds: simulate past expiration
  await Booking.findByIdAndUpdate(initialBookingId, {
    paymentExpiresAt: new Date(Date.now() - 5 * 60 * 1000),
  })

  // Booking again should expire the hold automatically and succeed
  const rebookRes = await request(app).post('/api/mentors/book').set('Authorization', `Bearer ${founderToken}`).send({
    mentorId: targetMentor._id.toString(),
    scheduledStartUtc,
    durationMins: 45,
    termsAccepted: true,
    shareSprintBriefConsent: true,
    notes: 'Booking after hold expiration',
  })
  assert.equal(rebookRes.status, 201, 'Slot must become available after hold expiration')
  const activeBookingId = rebookRes.body.booking._id

  // 4. Payment Signature Failure Test
  process.env.JAZZCASH_INTEGRITY_SALT = 'TEST_INTEGRITY_SALT_1234567890'
  const badSigRes = await request(app).post('/api/mentors/jazzcash/return').send({
    pp_ResponseCode: '000',
    ppmpf_1: activeBookingId,
    pp_SecureHash: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  })
  assert.equal(badSigRes.status, 401, 'Invalid payment signature must return 401')
  assert.match(badSigRes.text, /invalid payment signature/i)

  // Exercise the hosted checkout and signed return locally, without contacting providers.
  Object.assign(process.env, {
    JAZZCASH_MERCHANT_ID: 'TEST_MERCHANT',
    JAZZCASH_PASSWORD: 'test-only',
    JAZZCASH_PAYMENT_URL: 'https://payments.example.test/checkout',
    PUBLIC_API_URL: 'https://api.example.test',
    ZOOM_ACCOUNT_ID: '',
  })
  async function preparePayment(id) {
    const checkout = await request(app)
      .post(`/api/mentors/checkout/${id}`)
      .set('Authorization', `Bearer ${founderToken}`)
      .send({})
      .expect(200)
    const { ppmpf_1, pp_TxnRefNo, pp_Amount, pp_MerchantID, pp_TxnCurrency } = checkout.body.checkout.fields
    const fields = { ppmpf_1, pp_TxnRefNo, pp_Amount, pp_MerchantID, pp_TxnCurrency, pp_ResponseCode: '000' }
    return { ...fields, pp_SecureHash: jazzCashSignature(fields) }
  }
  const payment = await preparePayment(activeBookingId)
  const retry = await preparePayment(activeBookingId)
  assert.equal(retry.pp_TxnRefNo, payment.pp_TxnRefNo)
  const paymentOrigin = new URL(process.env.JAZZCASH_PAYMENT_URL).origin
  const returnPayment = (fields) =>
    request(app).post('/api/mentors/jazzcash/return').set('Origin', paymentOrigin).type('form').send(fields)
  await returnPayment({ ...payment, pp_SecureHash: 'invalid' }).expect(401)
  await returnPayment(payment).set('Origin', 'https://unrelated.example.test').expect(403)
  await request(app).get('/api/health').set('Origin', paymentOrigin).expect(403)
  await returnPayment(payment)
    .expect(302)
    .expect((response) => assert.equal(response.headers['access-control-allow-origin'], undefined))
    .expect('Location', /payment=success/)
  const paidBooking = await Booking.findById(activeBookingId)
  assert.equal(paidBooking.paymentExpiresAt, null)
  await returnPayment(payment)
    .expect(302)
    .expect('Location', /payment=success/)
  assert.deepEqual((await Booking.findById(activeBookingId)).paidAt, paidBooking.paidAt)

  // A stale checkout tab must not cancel a paid booking with a legacy hold timestamp.
  await Booking.findByIdAndUpdate(activeBookingId, { paymentExpiresAt: new Date(Date.now() - 60000) })
  const retryCheckout = await request(app)
    .post(`/api/mentors/checkout/${activeBookingId}`)
    .set('Authorization', `Bearer ${founderToken}`)
    .send({})
  assert.equal(retryCheckout.status, 409)
  const afterRetry = await Booking.findById(activeBookingId)
  assert.equal(afterRetry.paymentStatus, 'CONFIRMED')
  assert.equal(afterRetry.status, 'CONFIRMED')
  assert.ok(afterRetry.slotKeys.length)
  assert.deepEqual(afterRetry.slotKeys, paidBooking.slotKeys)

  // A real unpaid expiry releases the slot. Late payment requires a refund, even on retry.
  const expiring = await Booking.create({
    mentor: targetMentor._id,
    founder: founderUser._id,
    scheduledStartUtc: mentorSlots[1].startUtc,
    slotKeys: [mentorSlots[1].startUtc],
    amountPaid: 5000,
    paymentExpiresAt: new Date(Date.now() + 60000),
  })
  const late = await preparePayment(expiring.id)
  await Booking.findByIdAndUpdate(expiring.id, { paymentExpiresAt: new Date(Date.now() - 60000) })
  await request(app)
    .post('/api/mentors/checkout')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({ bookingId: expiring.id })
    .expect(410)
  const expired = await Booking.findById(expiring.id)
  assert.equal(expired.paymentStatus, 'CANCELLED')
  assert.equal(expired.slotKeys.length, 0)
  await returnPayment(late)
    .expect(302)
    .expect('Location', /payment=refund-required/)
  await returnPayment(late)
    .expect(302)
    .expect('Location', /payment=refund-required/)
  const refund = await Booking.findById(expiring.id)
  assert.equal(refund.status, 'CANCELLED')
  assert.equal(refund.refundStatus, 'REQUESTED')
  assert.equal(refund.slotKeys.length, 0)
  await Booking.findByIdAndDelete(expiring.id)

  // 5. Pre-call Brief Dispatch
  const sendBriefRes = await request(app)
    .post(`/api/mentors/bookings/${activeBookingId}/send-brief`)
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(sendBriefRes.status, 200)
  assert.equal(sendBriefRes.body.result.success, true)

  const updatedBooking = await Booking.findById(activeBookingId)
  assert.ok(updatedBooking.briefEmailedAt, 'Booking must record briefEmailedAt timestamp')

  // Test skipping brief when mentor has no user or email
  const noEmailMentor = await MentorProfile.create({
    name: 'No Email Mentor',
    title: 'Advisor',
    domain: 'General',
    bio: 'Test bio',
    hourlyRate: 5000,
    isVerified: true,
    status: 'VERIFIED',
    user: null,
  })
  const noEmailBooking = await Booking.create({
    founder: founderUser._id,
    mentor: noEmailMentor._id,
    scheduledStartUtc: new Date(Date.now() + 48 * 60 * 60 * 1000),
    durationMins: 45,
    paymentStatus: 'CONFIRMED',
    status: 'CONFIRMED',
    shareSprintBriefConsent: true,
    amountPaid: 5000,
  })
  const skipBriefRes = await request(app)
    .post(`/api/mentors/bookings/${noEmailBooking._id}/send-brief`)
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(skipBriefRes.status, 200)
  assert.equal(skipBriefRes.body.result.success, false)
  assert.match(skipBriefRes.body.result.reason, /no email address/i)
  await Booking.findByIdAndDelete(noEmailBooking._id)
  await MentorProfile.findByIdAndDelete(noEmailMentor._id)

  // 6. Dynamic Available UTC Slots Search Endpoint
  const slotsRes = await request(app).get(`/api/mentors/${targetMentor._id}/slots?days=14&duration=45`)
  assert.equal(slotsRes.status, 200)
  assert.ok(Array.isArray(slotsRes.body.slots), 'Must return dynamic available UTC slots array')

  // Clean up test bookings
  await Booking.findByIdAndDelete(activeBookingId)
  await Booking.findByIdAndDelete(initialBookingId)

  console.log('Testing Phase 4: Master Task Prerequisites, DAG Cycle Detection & UserTask Snapshotting...')
  // Clean up any test tasks from previous aborted runs
  await MasterTask.deleteMany({ taskId: { $in: ['test-cycle-a', 'test-cycle-b', 'test-valid-c'] } })

  // 1. Create a task that introduces a circular dependency: task-cycle-a -> task-cycle-b -> task-cycle-a
  const createA = await request(app)
    .post('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      taskId: 'test-cycle-a',
      stageNumber: 1,
      title: 'Cycle Test Task A',
      description: 'Initial cyclic node A',
      isMandatory: false,
      prerequisites: [],
      sprintQuestions: [{ question: 'Sprint Question 1' }],
    })
  assert.equal(createA.status, 201, 'First node should create successfully')

  const createB = await request(app)
    .post('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      taskId: 'test-cycle-b',
      stageNumber: 1,
      title: 'Cycle Test Task B',
      description: 'Second cyclic node B closing loop to A',
      isMandatory: false,
      prerequisites: ['test-cycle-a'],
      sprintQuestions: [{ question: 'Sprint Question 1' }],
    })
  assert.equal(createB.status, 201, 'Second node depending on existing node should create successfully')

  const updateA = await request(app)
    .put(`/api/roadmap/admin/master-tasks/${createA.body.task._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      prerequisites: ['test-cycle-b'],
    })
  assert.equal(updateA.status, 400, 'Cycle-introducing task must be rejected with 400 Bad Request')
  assert.match(updateA.body.message, /circular prerequisite dependency/i)

  await MasterTask.findByIdAndDelete(createB.body.task._id)
  await MasterTask.findByIdAndDelete(createA.body.task._id)

  // 2. Test valid task creation with DAG dependency
  const createValid = await request(app)
    .post('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      taskId: 'test-valid-c',
      stageNumber: 1,
      title: 'Valid Task C',
      description: 'Non-cyclic prerequisite node',
      isMandatory: false,
      prerequisites: ['val-01'],
      sprintQuestions: [{ question: 'Valid sprint question' }],
    })
  assert.equal(createValid.status, 201)
  assert.deepEqual(createValid.body.task.prerequisites, ['val-01'])

  // 3. Test cycle rejection on PUT update
  const updateCycle = await request(app)
    .put(`/api/roadmap/admin/master-tasks/${createValid.body.task._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      prerequisites: ['test-valid-c'], // Self-dependency is a cycle!
    })
  assert.equal(updateCycle.status, 400, 'Updating task to create cycle must be rejected with 400 Bad Request')
  assert.match(updateCycle.body.message, /circular prerequisite dependency/i)

  // 4. Test UserTask snapshotting: founder roadmap retains original text after MasterTask update
  const intakeRes = await request(app).post('/api/roadmap/intake').set('Authorization', `Bearer ${founderToken}`).send({
    businessName: 'Snapshot Verification Venture',
    country: 'Pakistan',
    teamSize: 2,
    industry: 'saas',
    stage: 'idea',
    entityType: 'pvt_ltd',
    budgetRange: '500k_2m',
    primaryGoal: 'Verify immutable task snapshotting',
    confirmReset: true,
  })
  assert.equal(intakeRes.status, 200)

  // Admin updates MasterTask for val-01
  const masterVal01 = await MasterTask.findOne({ taskId: 'val-01' })
  const originalTitle = masterVal01.title
  await MasterTask.findByIdAndUpdate(masterVal01._id, {
    title: 'MODIFIED BY ADMIN - MUST NOT AFFECT EXISTING FOUNDER SNAPSHOT',
  })

  // Founder checks their roadmap
  const founderRoadmap = await request(app).get('/api/roadmap').set('Authorization', `Bearer ${founderToken}`)
  assert.equal(founderRoadmap.status, 200)
  const founderVal01 = founderRoadmap.body.stages[0].tasks.find((t) => t.masterTaskId === 'val-01')
  assert.equal(
    founderVal01.title,
    originalTitle,
    'Existing user roadmap must preserve snapshotted task title even after admin modifies master task'
  )

  // Restore MasterTask val-01
  await MasterTask.findByIdAndUpdate(masterVal01._id, { title: originalTitle })

  // Clean up created test tasks
  await MasterTask.deleteOne({ taskId: 'test-cycle-a' })
  await MasterTask.deleteOne({ taskId: 'test-valid-c' })

  // Phase 2: Booking & Payment Bug Fixes
  console.log(
    'Testing Phase 2: Mentor reject requires reason, review no admin bypass, cancelled slot index, send-brief ownership...'
  )

  // 2.1 Reject without reason must return 400
  const noReasonRejectRes = await request(app)
    .patch(`/api/mentors/${testMentor._id}/reject`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({})
  assert.equal(noReasonRejectRes.status, 400, 'Reject without reason must return 400')
  assert.match(noReasonRejectRes.body.message, /reason/i)

  // 2.2 Reject with reason must succeed
  // Re-create testMentor for rejection test
  const rejectApplicant = await User.create({
    name: 'Reject Test Mentor',
    email: 'reject.test@businesscraftguide.com',
    password: 'SecurePassword123!',
    role: 'founder',
    isEmailVerified: true,
  })
  const rejectMentor = await MentorProfile.create({
    user: rejectApplicant._id,
    name: 'Reject Test Mentor',
    title: 'Test Specialist',
    domain: 'Operations & SME',
    bio: 'Test bio for rejection test',
    hourlyRate: 5000,
    isVerified: true,
    status: 'VERIFIED',
  })
  const rejectWithReasonRes = await request(app)
    .patch(`/api/mentors/${rejectMentor._id}/reject`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ reason: 'Profile does not meet quality standards.' })
  assert.equal(rejectWithReasonRes.status, 200, 'Reject with reason must succeed')
  assert.equal(rejectWithReasonRes.body.mentor.isVerified, false, 'Mentor must be unverified after rejection')

  // Role should be reverted from mentor to founder
  const revertedUser = await User.findById(rejectApplicant._id)
  assert.ok(
    ['founder', 'sme_owner', 'consultant'].includes(revertedUser.role) || revertedUser.role !== 'mentor',
    'User role must revert from mentor after rejection'
  )
  await MentorProfile.findByIdAndDelete(rejectMentor._id)
  await User.findByIdAndDelete(rejectApplicant._id)

  // 2.3 Review submission requires a completed booking (no admin bypass)
  const noBookingReviewRes = await request(app)
    .post(`/api/mentors/${targetMentor._id}/reviews`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ rating: 5, comment: 'Admin bypass attempt' })
  assert.equal(noBookingReviewRes.status, 403, 'Admin must not bypass completed booking requirement for review')

  // 2.4 Public mentor list must not expose reviews or founder IDs
  const publicMentorRes = await request(app).get('/api/mentors')
  assert.equal(publicMentorRes.status, 200)
  const firstMentor = publicMentorRes.body.mentors[0]
  if (firstMentor) {
    assert.equal(firstMentor.reviews, undefined, 'Public mentor listing must not include reviews field')
  }

  // 2.5 Double cancel slot index: cancel two bookings for same mentor, then book again (no index collision)
  const cancelSlot1 = await Booking.create({
    founder: founderUser._id,
    mentor: targetMentor._id,
    scheduledStartUtc: new Date(Date.now() + 72 * 60 * 60 * 1000),
    durationMins: 45,
    paymentStatus: 'CANCELLED',
    status: 'CANCELLED',
    amountPaid: 5000,
    slotKeys: [], // cancelled bookings must have empty slotKeys
  })
  const cancelSlot2 = await Booking.create({
    founder: founderUser._id,
    mentor: targetMentor._id,
    scheduledStartUtc: new Date(Date.now() + 73 * 60 * 60 * 1000),
    durationMins: 45,
    paymentStatus: 'CANCELLED',
    status: 'CANCELLED',
    amountPaid: 5000,
    slotKeys: [], // second cancelled booking with same empty array must not collide
  })
  assert.ok(cancelSlot1._id, 'First cancelled booking must be created without index collision')
  assert.ok(cancelSlot2._id, 'Second cancelled booking with same mentor must not collide on empty slotKeys')
  await Booking.deleteMany({ _id: { $in: [cancelSlot1._id, cancelSlot2._id] } })

  // 2.6 Non-owner cannot dispatch pre-call brief — create a fresh confirmed booking
  const briefTestBooking = await Booking.create({
    founder: founderUser._id,
    mentor: targetMentor._id,
    scheduledStartUtc: new Date(Date.now() + 100 * 60 * 60 * 1000),
    durationMins: 45,
    paymentStatus: 'CONFIRMED',
    status: 'CONFIRMED',
    shareSprintBriefConsent: true,
    meetingUrl: 'https://example.com/consultation',
    notes: 'Keep this booking intact',
    amountPaid: 5000,
    slotKeys: [],
  })
  // founderToken owner of booking (not mentor) must be denied (not assigned mentor, not admin)
  const briefUnauthorizedRes = await request(app)
    .post(`/api/mentors/bookings/${briefTestBooking._id}/send-brief`)
    .set('Authorization', `Bearer ${founderToken}`)
  assert.equal(briefUnauthorizedRes.status, 403, 'Non-owner non-admin must receive 403 when dispatching pre-call brief')

  // 2.7 Calendar .ics download endpoint
  const icsRes = await request(app)
    .get(`/api/mentors/bookings/${briefTestBooking._id}/calendar.ics`)
    .set('Authorization', `Bearer ${founderToken}`)
  assert.equal(icsRes.status, 200)
  assert.match(icsRes.headers['content-type'], /text\/calendar/)
  assert.match(icsRes.text, /BEGIN:VCALENDAR/)
  assert.match(icsRes.text, /BEGIN:VEVENT/)

  // 2.8 Account deletion blocked on upcoming paid session
  const deleteBlockedRes = await request(app)
    .delete('/api/users/me/account')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({ password: 'SecurePassword123!' })
  assert.equal(deleteBlockedRes.status, 409, 'Account deletion must be blocked when founder has upcoming paid sessions')
  assert.match(deleteBlockedRes.body.message, /upcoming paid session/i)

  const blockedMentor = await request(app)
    .delete('/api/users/me/account')
    .set('Authorization', `Bearer ${signToken(mentorUser)}`)
    .send({ password: 'SecurePassword123!' })
  assert.equal(blockedMentor.status, 409)
  assert.match(blockedMentor.body.message, /upcoming paid session/i)
  const intact = await Booking.findById(briefTestBooking._id)
  assert.equal(String(intact.mentor), String(targetMentor._id))
  assert.equal(intact.meetingUrl, briefTestBooking.meetingUrl)
  assert.equal(intact.notes, briefTestBooking.notes)

  await Booking.findByIdAndDelete(briefTestBooking._id)

  // 2.9 Mentor edit after approval triggers RE_REVIEW
  const editApplicant = await User.create({
    name: 'ReReview Applicant',
    email: 'rereview.test@businesscraftguide.com',
    password: 'SecurePassword123!',
    role: 'founder',
    isEmailVerified: true,
  })
  const editApplicantToken = signToken(editApplicant)
  const editMentor = await MentorProfile.create({
    user: editApplicant._id,
    name: 'ReReview Applicant',
    title: 'Original Title',
    domain: 'Growth & Marketing',
    bio: 'Original bio content',
    hourlyRate: 5000,
    isVerified: true,
    status: 'VERIFIED',
  })
  const editProfileRes = await request(app)
    .post('/api/mentors/onboard')
    .set('Authorization', `Bearer ${editApplicantToken}`)
    .send({
      title: 'Modified Title Seeking Re-Review',
      domain: 'Growth & Marketing',
      bio: 'Updated bio content',
      hourlyRate: 7500,
    })
  assert.equal(editProfileRes.status, 200)
  const reReviewMentor = await MentorProfile.findById(editMentor._id)
  assert.equal(reReviewMentor.isVerified, false, 'Mentor isVerified must become false upon core field edits')
  assert.equal(reReviewMentor.status, 'RE_REVIEW', 'Mentor status must become RE_REVIEW upon core field edits')
  await MentorProfile.findByIdAndDelete(editMentor._id)
  await User.findByIdAndDelete(editApplicant._id)

  // Phase A: Testing Support & Contact Endpoint
  console.log('Testing POST /api/support/contact (Validation & Submission)...')
  const invalidContactRes = await request(app).post('/api/support/contact').send({ name: 'A', email: 'not-an-email' })
  assert.equal(invalidContactRes.status, 400, 'Invalid contact submission must return 400')

  const validContactRes = await request(app).post('/api/support/contact').send({
    name: 'Ahmed Tariq',
    email: 'ahmed.tariq@example.com',
    category: 'general',
    subject: 'Inquiry regarding CapEx feasibility templates',
    message: 'Could you please clarify whether the equipment depreciation model adheres to local FBR rates?',
  })
  assert.equal(validContactRes.status, 201, 'Valid contact submission must return 201')
  assert.equal(validContactRes.body.ok, true)
  assert.ok(validContactRes.body.ticketNumber, 'Must return ticketNumber')
  await SupportTicket.deleteOne({ ticketNumber: validContactRes.body.ticketNumber })

  // Validation: Reject <, >, and newlines in contact form
  const xssContactRes = await request(app).post('/api/support/contact').send({
    name: '<script>alert(1)</script>',
    email: 'ahmed.tariq@example.com',
    category: 'general',
    subject: 'Inquiry regarding CapEx',
    message: 'Hello, this is a test message for validation.',
  })
  assert.equal(xssContactRes.status, 400, 'Contact name with < must return 400')

  const newlineContactRes = await request(app).post('/api/support/contact').send({
    name: 'Ahmed Tariq',
    email: 'ahmed.tariq@example.com',
    category: 'general',
    subject: 'Inquiry\r\nBcc: evil@example.com',
    message: 'Hello, this is a test message for validation.',
  })
  assert.equal(newlineContactRes.status, 400, 'Contact subject with newline must return 400')

  // Phase 1: Testing Admin Audit Log View & Zod Validations
  console.log('Testing GET /api/users/admin/audit-logs (RBAC & Retrieval)...')
  const unauthAudit = await request(app).get('/api/users/admin/audit-logs')
  assert.equal(unauthAudit.status, 401, 'Unauthenticated audit log access must be 401')

  const adminAudit = await request(app).get('/api/users/admin/audit-logs').set('Authorization', `Bearer ${adminToken}`)
  assert.equal(adminAudit.status, 200, 'Admin audit log access must return 200')
  assert.ok(Array.isArray(adminAudit.body.auditLogs), 'Must return auditLogs array')
  assert.ok(adminAudit.body.total >= 0, 'Must include total count')

  console.log('Testing Zod validation on POST /api/advisor/chat and POST /api/outreach/events...')
  const badChat = await request(app).post('/api/advisor/chat').send({ message: '' })
  assert.equal(badChat.status, 400, 'Empty advisor message must fail Zod validation with 400')

  const badOutreach = await request(app)
    .post('/api/outreach/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ title: 'A', serviceType: 'invalid-type' })
  assert.equal(badOutreach.status, 400, 'Invalid outreach event must fail Zod validation with 400')

  // =========================================================================
  // PHASE 3 TESTS: VALIDATION, ROADMAP LOGIC, COMPLIANCE DATES & AI ADVISOR
  // =========================================================================
  console.log('Testing Phase 3.1: Zod v4 custom error messages...')
  const badRegisterTerms = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Test Founder',
      email: 'terms.test@example.com',
      password: 'StrongPassword123!',
      regionId: (await Region.findOne())._id,
      termsAccepted: false,
    })
  assert.equal(badRegisterTerms.status, 400)
  assert.match(badRegisterTerms.body.message, /accept the terms/i)

  const badServiceType = await request(app)
    .post('/api/outreach/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Valid Title Here',
      serviceType: 'unsupported-service',
      date: new Date().toISOString(),
      location: 'Karachi',
    })
  assert.equal(badServiceType.status, 400)
  assert.match(badServiceType.body.message, /invalid service type/i)

  console.log('Testing Phase 3.2: Rejection of NaN and non-finite numbers...')
  const badMentorRate = await request(app)
    .post('/api/mentors/onboard')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      title: 'Mentor Title',
      domain: 'Technology',
      bio: 'Bio content here exceeding minimum characters',
      hourlyRate: 'not-a-number',
    })
  assert.equal(badMentorRate.status, 400)
  assert.match(badMentorRate.body.message, /valid number/i)

  console.log('Testing Phase 3.3: Dropped fields preservation & schema strictness...')
  const deadlineRes = await request(app)
    .post('/api/compliance/deadlines')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Phase 3 Verification Deadline',
      agency: 'SECP',
      dueDate: '15th of each month',
      desc: 'Monthly return verification rule',
      sourceUrl: 'https://secp.gov.pk/rules',
      applicability: 'All incorporated private entities',
      applicabilityRules: { requiresProfile: true, industries: ['Technology & B2B SaaS'] },
      reminderDays: [30, 14, 3],
    })
  assert.equal(deadlineRes.status, 201)
  assert.ok(deadlineRes.body.deadline.applicabilityRules, 'applicabilityRules must be preserved')
  assert.equal(deadlineRes.body.deadline.applicabilityRules.requiresProfile, true)
  assert.deepEqual(deadlineRes.body.deadline.applicabilityRules.industries, ['Technology & B2B SaaS'])
  await ComplianceDeadline.findByIdAndDelete(deadlineRes.body.deadline._id)

  const updateProfileRes = await request(app)
    .put('/api/users/me/profile')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      teamSize: 12,
      primaryGoal: 'Scale into MENA export markets',
    })
  assert.equal(updateProfileRes.status, 200)
  const savedProfile = await BusinessProfile.findOne({ user: founderUser._id })
  assert.equal(savedProfile.teamSize, 12, 'teamSize must be saved on BusinessProfile')
  assert.equal(
    savedProfile.primaryGoal,
    'Scale into MENA export markets',
    'primaryGoal must be saved on BusinessProfile'
  )

  const strictFail = await request(app)
    .put('/api/users/me/profile')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      teamSize: 12,
      unknownInjectedField: 'malicious',
    })
  assert.equal(strictFail.status, 400, 'Unknown fields must be rejected on strict schemas')

  console.log('Testing Phase 3.4: Admin master-task Zod validation, prerequisite checks & delete blocking...')
  const badPrereqTask = await request(app)
    .post('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      taskId: 'test-bad-prereq',
      stageNumber: 1,
      stageName: 'Validation',
      title: 'Task with unknown prereq',
      description: 'Test description',
      order: 99,
      prerequisites: ['non-existent-task-id-xyz'],
    })
  assert.equal(badPrereqTask.status, 400)
  assert.match(badPrereqTask.body.message, /unknown task/i)

  const parentTaskRes = await request(app)
    .post('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      taskId: 'test-parent-task',
      stageNumber: 1,
      stageName: 'Validation',
      title: 'Parent Master Task',
      description: 'Parent task description',
      order: 100,
      prerequisites: [],
    })
  assert.equal(parentTaskRes.status, 201)

  const childTaskRes = await request(app)
    .post('/api/roadmap/admin/master-tasks')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      taskId: 'test-child-task',
      stageNumber: 1,
      stageName: 'Validation',
      title: 'Child Master Task',
      description: 'Child task description',
      order: 101,
      prerequisites: ['test-parent-task'],
    })
  assert.equal(childTaskRes.status, 201)

  const blockedDelete = await request(app)
    .delete(`/api/roadmap/admin/master-tasks/${parentTaskRes.body.task._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(blockedDelete.status, 409, 'Deleting a task depended on by other tasks must return 409')

  await MasterTask.findByIdAndDelete(childTaskRes.body.task._id)
  await MasterTask.findByIdAndDelete(parentTaskRes.body.task._id)

  console.log('Testing Phase 3.5: Roadmap sprint questions completion & prerequisite enforcement...')
  const sprintTask = await UserTask.create({
    user: founderUser._id,
    masterTaskId: 'test-sprint-q-task',
    stageNumber: 1,
    stageName: 'Validation',
    title: 'Sprint Question Task',
    description: 'Task with required sprint questions',
    status: 'ACTIVE',
    prerequisites: [],
    sprintQuestions: [{ id: 'q1', question: 'Who is the target customer segment?' }],
  })

  const incompleteSprintRes = await request(app)
    .put(`/api/roadmap/tasks/${sprintTask._id}`)
    .set('Authorization', `Bearer ${founderToken}`)
    .send({ status: 'COMPLETED' })
  assert.equal(incompleteSprintRes.status, 400)
  assert.match(incompleteSprintRes.body.message, /sprint questions must be answered/i)

  const completeSprintRes = await request(app)
    .put(`/api/roadmap/tasks/${sprintTask._id}`)
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      status: 'COMPLETED',
      sprintAnswers: { q1: 'Small retail merchants in Lahore' },
    })
  assert.equal(completeSprintRes.status, 200)
  assert.equal(completeSprintRes.body.task.status, 'COMPLETED')
  await UserTask.findByIdAndDelete(sprintTask._id)

  console.log('Testing Phase 3.6: Dynamic compliance date parser with Asia/Karachi time...')
  const sep30Days = computeDynamicDaysLeft('30 September')
  assert.ok(
    typeof sep30Days === 'number' && sep30Days > 0 && sep30Days <= 366,
    '30 September must resolve to positive days (not -9189)'
  )

  const sep30RevDays = computeDynamicDaysLeft('September 30')
  assert.equal(sep30RevDays, sep30Days, 'September 30 must match 30 September')

  const feb28Days = computeDynamicDaysLeft('28 February')
  assert.ok(typeof feb28Days === 'number' && feb28Days > 0 && feb28Days <= 366)

  const jan5Days = computeDynamicDaysLeft('Jan 5')
  assert.ok(typeof jan5Days === 'number' && jan5Days > 0 && jan5Days <= 366)

  const month15Days = computeDynamicDaysLeft('15th of each month')
  assert.ok(typeof month15Days === 'number' && month15Days >= 0 && month15Days <= 31)

  assert.equal(computeDynamicDaysLeft('within 30 days of registration'), null)
  assert.equal(computeDynamicDaysLeft('random text'), null)

  console.log('Testing Phase 3.7: AI Advisor daily quota & status check...')
  const advisorStatusCheck = await request(app).get('/api/advisor/status')
  assert.equal(advisorStatusCheck.status, 200)
  assert.notEqual(
    advisorStatusCheck.body.mode,
    'built-in institutional intelligence',
    'Must not contain misleading phrase'
  )

  const kFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' })
  const todayStr = kFormatter.format(new Date())
  const testIps = ['127.0.0.1', '::ffff:127.0.0.1', '::1']
  for (const ip of testIps) {
    await AdvisorUsage.deleteMany({ identifier: ip })
    await AdvisorUsage.create({ identifier: ip, date: todayStr, isAnonymous: true, count: 5 })
  }

  const quotaExceededRes = await request(app)
    .post('/api/advisor/chat')
    .send({ message: 'Can you help me with marketing?' })
  assert.equal(quotaExceededRes.status, 429, 'Guest exceeding quota must return 429')
  assert.match(quotaExceededRes.body.message, /limit reached/i)
  for (const ip of testIps) {
    await AdvisorUsage.deleteMany({ identifier: ip })
  }

  console.log('Testing Phase 3.8: Support ticket persistence & notification dispatch...')
  const ticketRes = await request(app).post('/api/support/contact').send({
    name: 'Fatima Noor',
    email: 'fatima.noor@example.com',
    category: 'compliance',
    subject: 'SECP Annual Return Filing clarification',
    message: 'Does our single-member company need to file Form 29 within 30 days?',
  })
  assert.equal(ticketRes.status, 201)
  assert.ok(ticketRes.body.ticketNumber)
  const savedTicket = await SupportTicket.findOne({ ticketNumber: ticketRes.body.ticketNumber })
  assert.ok(savedTicket)
  assert.equal(savedTicket.status, 'OPEN')
  assert.equal(savedTicket.name, 'Fatima Noor')
  await SupportTicket.findByIdAndDelete(savedTicket._id)

  console.log('Testing Phase 3.9: Terms acceptance on registration & User persistence...')
  const regWithoutTerms = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'No Terms Founder',
      email: 'noterms@example.com',
      password: 'StrongPassword123!',
      regionId: (await Region.findOne())._id,
    })
  assert.equal(regWithoutTerms.status, 400)

  const regWithTerms = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Terms Founder',
      email: 'withterms@example.com',
      password: 'StrongPassword123!',
      regionId: (await Region.findOne())._id,
      termsAccepted: true,
    })
  assert.equal(regWithTerms.status, 201)
  assert.ok(regWithTerms.body.token, 'Direct registration must return an access token immediately')
  const registeredUser = await User.findOne({ email: 'withterms@example.com' })
  assert.equal(registeredUser.isEmailVerified, true, 'Registered user must be activated immediately')
  assert.ok(registeredUser.termsAcceptedAt, 'termsAcceptedAt must be stored')
  assert.equal(registeredUser.termsVersion, '1.0', 'termsVersion must be stored')
  await User.findByIdAndDelete(registeredUser._id)

  // =========================================================================
  // PHASE 4 TESTS: JOBS & EMAIL RELIABILITY
  // =========================================================================
  console.log('Testing Phase 4.1: Idempotent compliance scans & duplicate prevention...')
  const scanDueDateIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const scanDeadline = await ComplianceDeadline.create({
    title: 'Phase 4 Compliance Scan Verification',
    agency: 'SECP',
    dueDate: scanDueDateIso,
    daysLeft: 10,
    desc: 'Statutory compliance verification',
    sourceUrl: 'https://secp.gov.pk/test-rule',
    reviewedAt: new Date(),
    active: true,
    reminderDays: [30, 14, 3],
  })

  // First run: dispatches notification
  const firstScan = await runComplianceScan()
  assert.ok(firstScan.deadlinesChecked > 0)
  assert.ok(firstScan.notificationsDispatched > 0, 'First scan must dispatch notifications for active deadline')

  // Immediate second run: must suppress duplicates and dispatch 0
  const secondScan = await runComplianceScan()
  assert.equal(secondScan.notificationsDispatched, 0, 'Second run must dispatch 0 duplicate notifications')
  assert.ok(secondScan.duplicatesSuppressed > 0, 'Second run must suppress duplicate reminders')

  // Clean up test deadline and its notification logs
  await NotificationLog.deleteMany({ 'metadata.deadlineId': scanDeadline._id })
  await ComplianceDeadline.findByIdAndDelete(scanDeadline._id)

  console.log('Testing Phase 4.2: Structured responsive email templates & plain text alternates...')
  const sampleHtml = renderEmailTemplate({
    title: 'Operational Advisory Alert',
    subtitle: 'Business Craft Guide System',
    contentHtml: '<p>Testing responsive email rendering with brand layout.</p>',
    ctaText: 'Access Workspace',
    ctaUrl: 'https://app.businesscraftguide.com',
  })
  assert.match(sampleHtml, /<!DOCTYPE html>/i)
  assert.match(sampleHtml, /Business Craft Guide/i)
  assert.match(sampleHtml, /Access Workspace/i)
  assert.match(sampleHtml, /#1a382b/i, 'Must contain pine brand color')

  const samplePlainText = htmlToPlainText(sampleHtml)
  assert.ok(samplePlainText.length > 20)
  assert.ok(!samplePlainText.includes('<table'))
  assert.ok(!samplePlainText.includes('</div>'))

  const authOtpHtml = renderAuthCodeEmail({
    name: 'Tariq',
    code: '987654',
    purposeTitle: 'Verification Code',
    expiryMinutes: 15,
  })
  assert.match(authOtpHtml, /987654/)
  assert.match(authOtpHtml, /Expires in 15 minutes/i)

  const complianceAlertHtml = renderComplianceReminderTemplate({
    title: 'Income Tax Return Filing',
    agency: 'FBR',
    dueDate: '30 September',
    daysLeft: 14,
    applicability: 'All registered companies',
  })
  assert.match(complianceAlertHtml, /FBR/)
  assert.match(complianceAlertHtml, /30 September/)

  console.log('Testing Phase 4.3: Email retry backoff and dead-letter queue handling...')
  // 1. Successful retry test
  const failedLog = await NotificationLog.create({
    recipientEmail: 'retry.recipient@example.com',
    type: 'ACCOUNT_NOTICE',
    subject: 'Retry Verification Test',
    message: 'Testing email retry processor',
    status: 'FAILED',
    retryCount: 0,
    maxRetries: 3,
    metadata: {
      payload: {
        to: 'retry.recipient@example.com',
        subject: 'Retry Verification Test',
        text: 'Testing email retry processor text content',
      },
    },
  })

  const retryResult = await processEmailRetry(failedLog._id)
  assert.equal(retryResult.success, true, 'Retry in test environment with jsonTransport must succeed')
  const updatedLog = await NotificationLog.findById(failedLog._id)
  assert.equal(updatedLog.status, 'DELIVERED')
  assert.equal(updatedLog.retryCount, 1)
  await NotificationLog.findByIdAndDelete(failedLog._id)

  // 2. Dead-letter queue test: exhausted retries (retryCount >= 3)
  const deadLetterLog = await NotificationLog.create({
    recipientEmail: 'deadletter.recipient@example.com',
    type: 'ACCOUNT_NOTICE',
    subject: 'Dead Letter Test',
    message: 'Testing dead-letter threshold',
    status: 'FAILED',
    retryCount: 3,
    maxRetries: 3,
  })

  const deadLetterResult = await processEmailRetry(deadLetterLog._id)
  assert.equal(deadLetterResult.success, false)
  assert.equal(deadLetterResult.reason, 'dead_letter')
  const verifiedDeadLetter = await NotificationLog.findById(deadLetterLog._id)
  assert.equal(verifiedDeadLetter.status, 'DEAD_LETTER')
  await NotificationLog.findByIdAndDelete(deadLetterLog._id)

  console.log('Testing Phase 4.4: SMTP Health Check endpoint (/api/health/email)...')
  const unauthEmailHealth = await request(app).get('/api/health/email')
  assert.equal(unauthEmailHealth.status, 401, 'Public email health probe must be 401')

  const emailHealthRes = await request(app).get('/api/health/email').set('Authorization', `Bearer ${adminToken}`)
  assert.equal(emailHealthRes.status, 200, 'Admin email health probe must return 200')
  assert.equal(emailHealthRes.body.ok, true)
  assert.equal(emailHealthRes.body.service, 'email-smtp')
  assert.equal(emailHealthRes.body.password, undefined, 'Must NEVER disclose SMTP password')
  assert.equal(emailHealthRes.body.auth, undefined, 'Must NEVER disclose SMTP credentials')

  // =========================================================================
  // PHASE 5 TESTS: CLIENT BUGS & ACCOUNT FEATURES
  // =========================================================================
  console.log('Testing Phase 5.1 & 5.3: Account Settings & Data Export...')
  // Clean up any residual test users first
  await User.deleteMany({ email: { $in: ['phase5.founder@example.com', 'new.phase5.email@example.com'] } })

  // Create a dedicated user for Phase 5 tests
  const phase5User = await User.create({
    name: 'Phase 5 Founder',
    email: 'phase5.founder@example.com',
    password: 'InitialPassword123!',
    role: 'founder',
    region: (await Region.findOne())._id,
    isEmailVerified: true,
    timezone: 'Asia/Karachi',
    tokenVersion: 1,
  })
  const phase5Token = signToken(phase5User)

  // 1. Data export endpoint verification
  const exportRes = await request(app).get('/api/users/me/export').set('Authorization', `Bearer ${phase5Token}`)
  assert.equal(exportRes.status, 200)
  assert.ok(exportRes.header['content-disposition'].includes('business-craft-guide-export-'))
  assert.equal(exportRes.body.account.email, 'phase5.founder@example.com')
  assert.deepEqual(exportRes.body.givenReviews, [])

  // 2. Profile update with notificationPreferences, timezone, teamSize
  const profileUpdateRes = await request(app)
    .put('/api/users/me/profile')
    .set('Authorization', `Bearer ${phase5Token}`)
    .send({
      name: 'Phase 5 Updated Founder',
      timezone: 'Asia/Dubai',
      teamSize: 12,
      primaryGoal: 'Scale monthly active customers by 50%',
      notificationPreferences: {
        statutoryReminders: true,
        sessionAlerts: false,
        weeklyDigest: true,
      },
    })
  assert.equal(profileUpdateRes.status, 200)
  assert.equal(profileUpdateRes.body.user.timezone, 'Asia/Dubai')
  assert.equal(profileUpdateRes.body.user.notificationPreferences.weeklyDigest, true)
  assert.equal(profileUpdateRes.body.user.notificationPreferences.sessionAlerts, false)

  // 3. Password change: wrong current password rejected
  const badPassRes = await request(app)
    .post('/api/users/me/change-password')
    .set('Authorization', `Bearer ${phase5Token}`)
    .send({
      currentPassword: 'WrongPassword999!',
      newPassword: 'BrandNewSecurePassword123!',
    })
  assert.equal(badPassRes.status, 400, 'Incorrect current password must not trigger session refresh')
  assert.match(badPassRes.body.message, /current password is incorrect/i)

  // Password change: valid current password updates password & bumps tokenVersion
  const goodPassRes = await request(app)
    .post('/api/users/me/change-password')
    .set('Authorization', `Bearer ${phase5Token}`)
    .send({
      currentPassword: 'InitialPassword123!',
      newPassword: 'BrandNewSecurePassword123!',
    })
  assert.equal(goodPassRes.status, 200)
  const userAfterPass = await User.findById(phase5User._id)
  assert.equal(userAfterPass.tokenVersion, 2, 'Password change must increment tokenVersion')
  const newPassValid = await userAfterPass.checkPassword('BrandNewSecurePassword123!')
  assert.equal(newPassValid, true)

  // Verify old token is rejected after password change
  const oldTokenRejected = await request(app)
    .get('/api/users/me/sessions')
    .set('Authorization', `Bearer ${phase5Token}`)
  assert.equal(oldTokenRejected.status, 401, 'Old token must be rejected after password change')

  // Generate new token with updated tokenVersion
  const phase5TokenV2 = signToken(userAfterPass)

  // 4. Change email flow with password requirement
  const noPassEmailRes = await request(app)
    .post('/api/users/me/change-email')
    .set('Authorization', `Bearer ${phase5TokenV2}`)
    .send({ newEmail: 'new.phase5.email@example.com' })
  assert.equal(noPassEmailRes.status, 400, 'Change email without password must return 400')

  const wrongPassEmailRes = await request(app)
    .post('/api/users/me/change-email')
    .set('Authorization', `Bearer ${phase5TokenV2}`)
    .send({ newEmail: 'new.phase5.email@example.com', currentPassword: 'WrongPassword999!' })
  assert.equal(wrongPassEmailRes.status, 400, 'Change email with wrong password must return 400')

  const changeEmailRes = await request(app)
    .post('/api/users/me/change-email')
    .set('Authorization', `Bearer ${phase5TokenV2}`)
    .send({ newEmail: 'new.phase5.email@example.com', currentPassword: 'BrandNewSecurePassword123!' })
  assert.equal(changeEmailRes.status, 200)
  const userPendingEmail = await User.findById(phase5User._id)
  assert.equal(userPendingEmail.pendingEmail, 'new.phase5.email@example.com')
  assert.ok(userPendingEmail.pendingEmailOtp)
  assert.ok(userPendingEmail.pendingEmailExpires)

  // Verify change email with dev code or direct DB verification
  assert.ok(changeEmailRes.body.devCode, 'Dev mode should expose devCode for email change')
  const verifyEmailRes = await request(app)
    .post('/api/users/me/verify-change-email')
    .set('Authorization', `Bearer ${phase5TokenV2}`)
    .send({ code: changeEmailRes.body.devCode })
  assert.equal(verifyEmailRes.status, 200)
  const userEmailUpdated = await User.findById(phase5User._id)
  assert.equal(userEmailUpdated.email, 'new.phase5.email@example.com')
  assert.equal(userEmailUpdated.pendingEmail, null)
  assert.equal(userEmailUpdated.tokenVersion, 3, 'Email change must bump tokenVersion')

  // Generate new token with updated tokenVersion 3
  const phase5TokenV3 = signToken(userEmailUpdated)

  // 5. Active sessions list
  const sessionsRes = await request(app).get('/api/users/me/sessions').set('Authorization', `Bearer ${phase5TokenV3}`)
  assert.equal(sessionsRes.status, 200)
  assert.ok(sessionsRes.body.currentSession.ip)
  assert.ok(sessionsRes.body.currentSession.userAgent)
  assert.equal(sessionsRes.body.currentSession.tokenVersion, 3)

  // 6. Logout-all revokes sessions
  const phase5LogoutAllRes = await request(app)
    .post('/api/auth/logout-all')
    .set('Authorization', `Bearer ${phase5TokenV3}`)
  assert.equal(phase5LogoutAllRes.status, 200)
  const userAfterLogoutAll = await User.findById(phase5User._id)
  assert.equal(userAfterLogoutAll.tokenVersion, 4, 'Logout all must bump tokenVersion')

  // Generate new token with updated tokenVersion 4
  const phase5TokenV4 = signToken(userAfterLogoutAll)

  // 7. Phase 5.2: Dedicated deletionOtp field verification
  console.log('Testing Phase 5.2: Dedicated deletionOtp field separation...')
  // Set an emailVerificationCode first to verify deletion code does not overwrite it
  userAfterLogoutAll.emailVerificationCode = 'preserved-email-code-hash'
  await userAfterLogoutAll.save()

  const deletionOtpRes = await request(app)
    .post('/api/users/me/send-deletion-otp')
    .set('Authorization', `Bearer ${phase5TokenV4}`)
  assert.equal(deletionOtpRes.status, 200)
  const userAfterDeletionOtp = await User.findById(phase5User._id)
  assert.ok(userAfterDeletionOtp.deletionOtp, 'deletionOtp must be populated')
  assert.ok(userAfterDeletionOtp.deletionOtpExpires, 'deletionOtpExpires must be populated')
  assert.equal(
    userAfterDeletionOtp.emailVerificationCode,
    'preserved-email-code-hash',
    'emailVerificationCode must NEVER be overwritten by deletion code'
  )

  // Verify deletion with bad code increments deletionOtpAttempts
  const badDeleteRes = await request(app)
    .delete('/api/users/me/account')
    .set('Authorization', `Bearer ${phase5TokenV4}`)
    .send({ code: '000000' })
  assert.equal(badDeleteRes.status, 400, 'Incorrect deletion code must not trigger session refresh')
  const userAfterBadDelete = await User.findById(phase5User._id)
  assert.equal(userAfterBadDelete.deletionOtpAttempts, 1)

  console.log('Testing account deletion, booking retention and public review anonymization...')
  const completed = await Booking.create({
    founder: phase5User._id,
    mentor: targetMentor._id,
    scheduledStartUtc: new Date(Date.now() - 86400000),
    status: 'COMPLETED',
    paymentStatus: 'CONFIRMED',
    payoutStatus: 'PAID',
    amountPaid: 5000,
    notes: 'Private session notes',
    sprintBrief: { businessName: 'Private venture' },
  })
  const review = await request(app)
    .post(`/api/mentors/${targetMentor.id}/reviews`)
    .set('Authorization', `Bearer ${phase5TokenV4}`)
    .send({ bookingId: completed.id, rating: 5, comment: 'Helpful consultation.' })
  assert.equal(review.status, 200)
  const reviewsPath = `/api/mentors/${targetMentor.id}/reviews`
  const beforeDeletion = await request(app).get(reviewsPath).expect(200)
  assert.equal(beforeDeletion.body.reviews[0].founderName, userAfterLogoutAll.name)
  assert.equal(beforeDeletion.body.reviews[0].founder, undefined)

  const withReview = await request(app)
    .get('/api/users/me/export')
    .set('Authorization', `Bearer ${phase5TokenV4}`)
    .expect(200)
  assert.equal(withReview.body.givenReviews.length, 1)
  const [given] = withReview.body.givenReviews
  assert.equal(given.mentor._id, targetMentor.id)
  assert.equal(given.comment, 'Helpful consultation.')
  assert.equal(given.rating, 5)
  await AdvisorUsage.create({ identifier: phase5User.id, date: '2026-01-01', count: 1 })

  const deleteFounder = () =>
    request(app)
      .delete('/api/users/me/account')
      .set('Authorization', `Bearer ${phase5TokenV4}`)
      .send({ password: 'BrandNewSecurePassword123!' })

  // Abort before the first standalone write or at the end of a transaction.
  // Both cases must leave the original account, booking and review intact.
  const hello = await connection.db.command({ hello: 1 })
  const failCleanup = () => {
    throw new Error('Simulated account cleanup failure')
  }
  const failure =
    hello.setName || hello.msg === 'isdbgrid'
      ? mock.method(User, 'findByIdAndDelete', failCleanup)
      : mock.method(UserTask, 'deleteMany', failCleanup)
  try {
    await deleteFounder().expect(500)
    assert.equal(failure.mock.callCount(), 1)
    assert.ok(await User.exists({ _id: phase5User._id }))
    assert.equal((await Booking.findById(completed.id)).notes, completed.notes)
    assert.equal((await Review.findOne({ booking: completed._id })).founderName, userAfterLogoutAll.name)
  } finally {
    failure.mock.restore()
  }
  await deleteFounder().expect(200)
  assert.equal(await AdvisorUsage.countDocuments({ identifier: phase5User.id }), 0)
  assert.equal(await User.exists({ _id: phase5User._id }), null)
  const retained = await Booking.findById(completed._id)
  assert.equal(retained.notes, '')
  assert.equal(retained.sprintBrief.businessName, 'Deleted account')
  assert.equal(retained.amountPaid, 5000)
  assert.equal(retained.paymentStatus, 'CONFIRMED')
  const storedReview = await Review.findOne({ booking: completed._id })
  assert.equal(storedReview.founderName, 'Deleted account')
  // Simulate a review created before deletion cleanup was introduced.
  await Review.updateOne({ _id: storedReview._id }, { $set: { founderName: userAfterLogoutAll.name } })
  const afterDeletion = await request(app).get(reviewsPath).expect(200)
  assert.equal(afterDeletion.body.reviews[0].founderName, 'Deleted account')
  assert.equal(afterDeletion.body.reviews[0].founder, undefined)
  assert.equal(afterDeletion.body.reviews[0].rating, 5)
  await Review.deleteOne({ _id: storedReview._id })
  await Booking.findByIdAndDelete(completed._id)
  await request(app)
    .delete('/api/users/me/account')
    .set('Authorization', `Bearer ${signToken(mentorUser)}`)
    .send({ password: 'SecurePassword123!' })
    .expect(200)
  assert.equal(await MentorProfile.exists({ _id: targetMentor._id }), null)

  // 8. Phase 5.5: PDF generation with Urdu text and Unicode font
  console.log('Testing Phase 5.5: PDF generator Unicode font & RTL Urdu rendering...')
  let pdfBufferLength = 0
  const writableStream = new Writable({
    write(chunk, encoding, callback) {
      pdfBufferLength += chunk.length
      callback()
    },
  })

  await generateBusinessPlanPdf(
    {
      plan: {
        businessName: 'قومی ٹیکسٹائل انڈسٹریز لمیٹڈ (National Textile)',
        industry: 'Textile & Apparel',
        stage: 'revenue',
        entityType: 'pvt_ltd',
        budgetRange: 'above5m',
        stages: [
          {
            stageNumber: 1,
            title: 'ابتدائی منصوبہ بندی اور مارکیٹ سروے',
            tasks: [
              {
                taskTitle: 'مشینری کی درآمد اور تنصیب',
                answers: {
                  'سپلائر تفصیلات': 'لاہور سندر انڈسٹریل اسٹیٹ مشینری سپلائرز',
                  'پیداواری گنجائش': 'ماہانہ 50 ہزار میٹر معیاری سوتی کپڑا',
                },
              },
            ],
          },
        ],
      },
      profile: {
        businessName: 'قومی ٹیکسٹائل انڈسٹریز لمیٹڈ',
        primaryGoal: 'پاکستان اور بین الاقوامی مارکیٹ میں ٹیکسٹائل مصنوعات کی سپلائی بڑھانا',
        teamSize: 25,
        country: 'Pakistan',
      },
      tasks: [{ status: 'COMPLETED' }, { status: 'COMPLETED' }],
    },
    writableStream
  )

  assert.ok(pdfBufferLength > 10000, `Generated Urdu PDF must have non-trivial size (got ${pdfBufferLength} bytes)`)

  // 9. Phase 6: Admin Dashboard & Ecosystem Hardening Tests
  console.log('Testing Phase 6: Admin Dashboard & Ecosystem Hardening...')

  // 9.1 Multi-parameter audit logs query
  const auditFilterRes = await request(app)
    .get('/api/users/admin/audit-logs?action=USER_EXPORT_DATA&limit=10')
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(auditFilterRes.status, 200)
  assert.ok(Array.isArray(auditFilterRes.body.auditLogs))
  auditFilterRes.body.auditLogs.forEach((log) => {
    assert.equal(log.action, 'USER_EXPORT_DATA')
  })

  // 9.2 Support Tickets triage and email reply dispatch
  const newTicket = await SupportTicket.create({
    ticketNumber: `TK-${Date.now()}`,
    name: 'Sialkot Surgical Founder',
    email: 'surgical.founder@example.com',
    category: 'technical',
    subject: 'Export compliance document query',
    message: 'We require assistance mapping CE mark compliance to the roadmap stages.',
    status: 'OPEN',
  })

  const getTicketsRes = await request(app)
    .get('/api/support/tickets?status=OPEN&category=technical')
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(getTicketsRes.status, 200)
  assert.ok(Array.isArray(getTicketsRes.body.tickets))
  const foundOpenTicket = getTicketsRes.body.tickets.find((t) => t.id === newTicket._id.toString())
  assert.ok(foundOpenTicket, 'Created ticket should appear in filtered admin tickets')

  const patchTicketRes = await request(app)
    .patch(`/api/support/tickets/${newTicket._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      status: 'RESOLVED',
      adminNotes: 'Addressed via institutional SME export advisory guide.',
      replyMessage: 'Dear Founder, CE mark compliance guidelines have been linked directly in your Stage 3 toolkit.',
    })
  assert.equal(patchTicketRes.status, 200)
  assert.equal(patchTicketRes.body.ticket.status, 'RESOLVED')
  assert.equal(patchTicketRes.body.ticket.replies.length, 1)
  assert.equal(
    patchTicketRes.body.ticket.replies[0].message,
    'Dear Founder, CE mark compliance guidelines have been linked directly in your Stage 3 toolkit.'
  )

  await SupportTicket.findByIdAndDelete(newTicket._id)

  // 9.3 Mentor Payout Ledger Export
  const payoutExportRes = await request(app)
    .get('/api/mentors/workspace/admin/payouts/export')
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(payoutExportRes.status, 200)
  assert.equal(payoutExportRes.body.currency, 'PKR')
  assert.ok(Array.isArray(payoutExportRes.body.ledger))

  // 9.4 Outreach Events CRUD
  const { Outreach } = await import('../models/Outreach.js')
  const testRegion = await Region.findOne()
  const createEventRes = await request(app)
    .post('/api/outreach/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Faisalabad Textile SME Workshop',
      regionId: testRegion._id.toString(),
      venue: 'Faisalabad Chamber of Commerce Auditorium',
      attendeeCap: 75,
      serviceType: 'workshop',
      smeCount: 45,
      womenLedCount: 12,
      date: new Date().toISOString().slice(0, 10),
      notes: 'Focus on spinning mill efficiency and energy audit compliance.',
    })
  assert.equal(createEventRes.status, 201)
  const createdEventId = createEventRes.body.id
  assert.ok(createdEventId)

  const createdInDb = await Outreach.findById(createdEventId)
  assert.equal(createdInDb.venue, 'Faisalabad Chamber of Commerce Auditorium')
  assert.equal(createdInDb.attendeeCap, 75)

  const updateEventRes = await request(app)
    .put(`/api/outreach/events/${createdEventId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Faisalabad Textile SME Advanced Workshop',
      regionId: testRegion._id.toString(),
      venue: 'Faisalabad Chamber of Commerce Executive Hall',
      attendeeCap: 90,
      serviceType: 'workshop',
      smeCount: 50,
      womenLedCount: 15,
      date: new Date().toISOString().slice(0, 10),
      notes: 'Updated venue with expanded capacity.',
    })
  assert.equal(updateEventRes.status, 200)

  const updatedInDb = await Outreach.findById(createdEventId)
  assert.equal(updatedInDb.title, 'Faisalabad Textile SME Advanced Workshop')
  assert.equal(updatedInDb.attendeeCap, 90)

  const deleteEventRes = await request(app)
    .delete(`/api/outreach/events/${createdEventId}`)
    .set('Authorization', `Bearer ${adminToken}`)
  assert.equal(deleteEventRes.status, 200)

  const verifyDeleted = await Outreach.findById(createdEventId)
  assert.equal(verifyDeleted, null, 'Deleted outreach event should not exist in database')

  // 9.5 CapEx preview & creation with facilitySize
  const { Template } = await import('../models/Template.js')
  const testTemplate = await Template.findOne()
  assert.ok(testTemplate, 'Reference bootstrap must supply a CapEx template')
  const capexPreviewRes = await request(app)
    .post('/api/capex/preview')
    .set('Authorization', `Bearer ${founderToken}`)
    .send({
      templateId: testTemplate._id.toString(),
      facilitySize: 'medium',
      employees: 10,
      avgSalary: 45000,
      utilization: 80,
      wcMonths: 3,
      pricePerUnit: 500,
    })
  assert.equal(capexPreviewRes.status, 200, 'CapEx preview with facilitySize should succeed')
  assert.equal(capexPreviewRes.body.result.facilitySize, 'medium')

  // 9.6 Venture Profile Edit & Delete Lifecycle
  console.log('Testing PUT /api/roadmap/profile & DELETE /api/roadmap/profile...')
  const vpSuffix = crypto.randomBytes(4).toString('hex')
  const vpUser = await User.create({
    name: 'Venture Lifecycle Tester',
    email: `vp.lifecycle.${vpSuffix}@businesscraftguide.com`,
    password: 'hashed-test-password-placeholder',
    role: 'founder',
  })
  const vpToken = signToken(vpUser)

  const vpIntakeRes = await request(app).post('/api/roadmap/intake').set('Authorization', `Bearer ${vpToken}`).send({
    businessName: 'Initial Venture',
    industry: 'saas',
    stage: 'idea',
    entityType: 'pvt_ltd',
    budgetRange: '500k_2m',
    country: 'Pakistan',
    teamSize: 2,
    primaryGoal: 'Validate problem interviews',
  })
  assert.equal(vpIntakeRes.status, 200)

  const vpTask = await UserTask.findOne({ user: vpUser._id, status: 'ACTIVE' })
  if (vpTask) {
    const qMap = {}
    for (const qItem of vpTask.sprintQuestions || []) {
      qMap[qItem.id] = 'Verified integration answer'
    }
    const completeRes = await request(app)
      .put(`/api/roadmap/tasks/${vpTask._id}`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ status: 'COMPLETED', sprintAnswers: qMap })
    assert.equal(completeRes.status, 200)
  }

  const vpEditRes = await request(app).put('/api/roadmap/profile').set('Authorization', `Bearer ${vpToken}`).send({
    businessName: 'Edited Venture Co',
    industry: 'ecommerce',
    stage: 'mvp',
    entityType: 'llc_smc',
    budgetRange: '2m_5m',
    country: 'UAE',
    teamSize: 8,
    primaryGoal: 'Scale across two cities',
  })
  assert.equal(vpEditRes.status, 200)
  assert.equal(vpEditRes.body.profile.businessName, 'Edited Venture Co')
  assert.equal(vpEditRes.body.profile.stage, 'mvp')

  if (vpTask) {
    const preservedTask = await UserTask.findById(vpTask._id)
    assert.equal(preservedTask.status, 'COMPLETED', 'Editing venture profile must preserve completed task state')
  }

  const vpDeleteRes = await request(app).delete('/api/roadmap/profile').set('Authorization', `Bearer ${vpToken}`)
  assert.equal(vpDeleteRes.status, 200)
  assert.equal(vpDeleteRes.body.success, true)

  const deletedProfileDoc = await BusinessProfile.findOne({ user: vpUser._id })
  const remainingTasksCount = await UserTask.countDocuments({ user: vpUser._id })
  assert.equal(deletedProfileDoc, null, 'Deleted venture profile must not exist in DB')
  assert.equal(remainingTasksCount, 0, 'Deleting venture profile must remove associated roadmap tasks')

  const vpDeleteAgain = await request(app).delete('/api/roadmap/profile').set('Authorization', `Bearer ${vpToken}`)
  assert.equal(vpDeleteAgain.status, 404)

  await User.deleteOne({ _id: vpUser._id })

  // 9.7 Notification Seen Removal Lifecycle
  console.log('Testing GET /api/compliance/notifications & POST /api/compliance/notifications/mark-seen...')
  const notifUser = await User.create({
    name: 'Notification Tester',
    email: `notif.seen.${crypto.randomBytes(4).toString('hex')}@businesscraftguide.com`,
    password: 'hashed-test-password-placeholder',
    role: 'founder',
  })
  const notifToken = signToken(notifUser)

  const unseenNotif = await NotificationLog.create({
    user: notifUser._id,
    recipientEmail: notifUser.email,
    type: 'AUTH_OTP',
    subject: 'Verify Your Email Address — Business Craft Guide',
    message: 'Your verification code is: [redacted code]',
    status: 'SENT',
    sentAt: new Date(),
  })

  const activeFeedBefore = await request(app)
    .get('/api/compliance/notifications')
    .set('Authorization', `Bearer ${notifToken}`)
  assert.equal(activeFeedBefore.status, 200)
  assert.equal(activeFeedBefore.body.notifications.length, 1)
  assert.equal(String(activeFeedBefore.body.notifications[0]._id), String(unseenNotif._id))

  const markSeenRes = await request(app)
    .post('/api/compliance/notifications/mark-seen')
    .set('Authorization', `Bearer ${notifToken}`)
    .send({ ids: [String(unseenNotif._id)] })
  assert.equal(markSeenRes.status, 200)
  assert.equal(markSeenRes.body.seenCount, 1)

  const activeFeedAfter = await request(app)
    .get('/api/compliance/notifications')
    .set('Authorization', `Bearer ${notifToken}`)
  assert.equal(activeFeedAfter.status, 200)
  assert.equal(activeFeedAfter.body.notifications.length, 0, 'Seen notifications must be removed from active feed')

  const historyFeed = await request(app)
    .get('/api/compliance/notifications?includeSeen=true')
    .set('Authorization', `Bearer ${notifToken}`)
  assert.equal(historyFeed.status, 200)
  assert.equal(historyFeed.body.notifications.length, 1, 'includeSeen=true must still return audit history')

  await NotificationLog.deleteMany({ user: notifUser._id })
  await User.deleteOne({ _id: notifUser._id })

  console.log('All real Supertest integration tests passed successfully!')
  process.exit(0)
}

runIntegrationTests().catch((err) => {
  console.error('Integration test failed:', err)
  process.exit(1)
})

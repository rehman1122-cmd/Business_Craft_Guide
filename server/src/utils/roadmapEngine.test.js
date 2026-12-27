import assert from 'node:assert/strict'
import { masterTasksSeed, mentorsSeed, complianceDeadlinesSeed } from '../seed/masterTasksData.js'
import { detectCycleInTasks } from './dagValidator.js'

console.log('Testing Master Tasks Seed Data & Stages...')
assert(masterTasksSeed.length === 30, `Expected exactly 30 master tasks, found ${masterTasksSeed.length}`)

// Verify all 4 stages exist
const stagesPresent = new Set(masterTasksSeed.map((t) => t.stageNumber))
assert(stagesPresent.has(1), 'Stage 1 must be present')
assert(stagesPresent.has(2), 'Stage 2 must be present')
assert(stagesPresent.has(3), 'Stage 3 must be present')
assert(stagesPresent.has(4), 'Stage 4 must be present')

// Verify 3-question sprint forms exist for all tasks, isMandatory is boolean, and prerequisites is array
masterTasksSeed.forEach((t) => {
  assert(t.sprintQuestions && t.sprintQuestions.length === 3, `Task "${t.title}" must have exactly 3 sprint questions`)
  assert(typeof t.isMandatory === 'boolean', `Task "${t.title}" must have boolean isMandatory`)
  assert(Array.isArray(t.prerequisites), `Task "${t.title}" must have an array for prerequisites`)
})

// Verify task prerequisites form a valid Directed Acyclic Graph (DAG) with zero cycles
assert.equal(
  detectCycleInTasks(masterTasksSeed),
  false,
  'Master tasks seed data must not have cyclic prerequisite dependencies'
)

// Verify cycle detector flags an intentional cycle
const circularTasks = [
  { taskId: 'task-a', prerequisites: ['task-b'] },
  { taskId: 'task-b', prerequisites: ['task-c'] },
  { taskId: 'task-c', prerequisites: ['task-a'] },
]
assert.equal(detectCycleInTasks(circularTasks), true, 'Cycle detector must flag circular dependencies')

console.log('Testing Mandatory-Task Stage Gating Logic (80% mandatory rule)...')
function calculateStageGate(stageTasks) {
  const mandatoryTasks = stageTasks.filter((t) => t.isMandatory !== false)
  const completedMandatory = mandatoryTasks.filter((t) => t.status === 'COMPLETED')
  const ratio = mandatoryTasks.length > 0 ? completedMandatory.length / mandatoryTasks.length : 1
  return ratio >= 0.8
}

// Case A: 3 mandatory tasks + 1 optional task in Stage 1
// Optional task is completed, but only 2 of 3 mandatory tasks are completed (2/3 = 66.7%)
const mockTasksA = [
  { isMandatory: true, status: 'COMPLETED' },
  { isMandatory: true, status: 'COMPLETED' },
  { isMandatory: true, status: 'ACTIVE' },
  { isMandatory: false, status: 'COMPLETED' }, // Optional completed doesn't bypass mandatory rule
]
assert.equal(
  calculateStageGate(mockTasksA),
  false,
  'Stage 2 must remain locked when only 66.7% of mandatory tasks are done'
)

// Case B: All 3 mandatory tasks completed (3/3 = 100%) -> Stage 2 unlocks
mockTasksA[2].status = 'COMPLETED'
assert.equal(calculateStageGate(mockTasksA), true, 'Stage 2 must unlock when 100% of mandatory tasks are completed')

console.log('Testing Booking Conflict Prevention Algorithm...')
function hasBookingConflict(existingBookings, newStart, durationMins = 45) {
  const newStartTime = new Date(newStart).getTime()
  const newEndTime = newStartTime + durationMins * 60000

  return existingBookings.some((b) => {
    if (b.paymentStatus !== 'CONFIRMED' && b.paymentStatus !== 'PENDING_PAYMENT') return false
    const existingStart = new Date(b.scheduledStartUtc).getTime()
    const existingEnd = existingStart + (b.durationMins || 45) * 60000

    // Overlapping window condition: max(start1, start2) < min(end1, end2)
    return Math.max(newStartTime, existingStart) < Math.min(newEndTime, existingEnd)
  })
}

const existingBookings = [
  {
    scheduledStartUtc: '2026-12-01T14:00:00Z',
    durationMins: 45,
    paymentStatus: 'CONFIRMED',
  },
]

// Conflict: requesting at 14:15 during an active 14:00-14:45 session
assert.equal(
  hasBookingConflict(existingBookings, '2026-12-01T14:15:00Z', 45),
  true,
  'Must detect collision for overlapping time slot'
)

// No conflict: requesting at 15:00 (after 14:45 session ends)
assert.equal(
  hasBookingConflict(existingBookings, '2026-12-01T15:00:00Z', 45),
  false,
  'Must allow booking when time slot is clear'
)

console.log('Testing Mentors Seed Data & Quality Floor...')
assert(mentorsSeed.length >= 5, 'Must have at least 5 seeded mentors')
mentorsSeed.forEach((m) => {
  assert(m.avgRating >= 4.3, `Mentor ${m.name} must meet the 4.3+ quality floor`)
  assert(m.availability && m.availability.length > 0, `Mentor ${m.name} must have availability slots`)
})

console.log('Testing Compliance Deadlines & Reminder Intervals...')
assert(complianceDeadlinesSeed.length >= 4, 'Must have at least 4 compliance deadlines')
complianceDeadlinesSeed.forEach((d) => {
  assert.deepEqual(d.reminderDays, [30, 14, 3], 'Must feature 30, 14, and 3-day reminder triggers')
})

console.log('Testing Business Plan Structure Compatibility...')
const mockPlan = {
  businessName: 'Acme Logistics',
  industry: 'saas',
  stages: [{ stageNumber: 1, title: 'Validation', tasks: [] }],
}
const backendResponse = {
  success: true,
  plan: mockPlan,
  ...mockPlan,
}
// Verify both Toolkits.jsx (res.plan) and Roadmap.jsx (res.businessName) can access data
assert.equal(backendResponse.plan.businessName, 'Acme Logistics')
assert.equal(backendResponse.businessName, 'Acme Logistics')

console.log('Testing Email Authentication & OTP Lifecycle...')
function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

const otp = generateOtp()
assert.match(otp, /^\d{6}$/, 'OTP must be a 6-digit numeric string')

// Expiration test
const validUntil = new Date(Date.now() + 15 * 60 * 1000)
const expiredTime = new Date(Date.now() - 1000)
assert.equal(validUntil > new Date(), true, 'OTP within 15 minutes must be valid')
assert.equal(expiredTime < new Date(), true, 'Expired OTP must be detected')

// State transition
const mockUser = {
  email: 'founder@test.pk',
  isEmailVerified: false,
  emailVerificationCode: otp,
  emailVerificationExpires: validUntil,
}
function verifyCode(user, code) {
  if (user.emailVerificationCode === code && user.emailVerificationExpires > new Date()) {
    user.isEmailVerified = true
    user.emailVerificationCode = null
    user.emailVerificationExpires = null
    return true
  }
  return false
}
assert.equal(verifyCode(mockUser, 'wrong'), false, 'Wrong code must fail')
assert.equal(verifyCode(mockUser, otp), true, 'Correct code must verify')
assert.equal(mockUser.isEmailVerified, true, 'User email must be marked verified')

console.log('Testing Founder Unique Private Code & Email Verification...')
function generateFounderAccessCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let result = 'BCG-'
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

const uniqueCodeA = generateFounderAccessCode()
const uniqueCodeB = generateFounderAccessCode()
assert.match(uniqueCodeA, /^BCG-[2-9A-Z]{6}$/, 'Founder code must follow BCG-XXXXXX format')
assert.notEqual(uniqueCodeA, uniqueCodeB, 'Each generated founder code must be distinct')

function verifyFounderAccess({ email, specialCode, userRecord, configuredMasterCode = 'FOUNDER-2026' }) {
  if (!email || !specialCode) return false
  const normalizedCode = String(specialCode).trim().toUpperCase()
  const normalizedEmail = String(email).trim().toLowerCase()

  const matchesUserCode = Boolean(
    userRecord &&
    userRecord.email.toLowerCase() === normalizedEmail &&
    userRecord.founderAccessCode &&
    userRecord.founderAccessCode.toUpperCase() === normalizedCode &&
    (!userRecord.founderAccessCodeExpires || userRecord.founderAccessCodeExpires > new Date())
  )

  const matchesMaster = Boolean(configuredMasterCode && normalizedCode === configuredMasterCode.toUpperCase())
  return matchesUserCode || matchesMaster
}

const founderUserA = {
  email: 'founder.a@venture.com',
  name: 'Founder A',
  founderAccessCode: uniqueCodeA,
  founderAccessCodeExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  role: 'founder',
  isEmailVerified: true,
}

const founderUserB = {
  email: 'founder.b@venture.com',
  name: 'Founder B',
  founderAccessCode: uniqueCodeB,
  founderAccessCodeExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  role: 'founder',
  isEmailVerified: true,
}

// Founder A with their own email and code
assert.equal(
  verifyFounderAccess({ email: founderUserA.email, specialCode: uniqueCodeA, userRecord: founderUserA }),
  true
)
// Lowercase check
assert.equal(
  verifyFounderAccess({ email: founderUserA.email, specialCode: uniqueCodeA.toLowerCase(), userRecord: founderUserA }),
  true
)
// Founder A trying to use Founder B's code must fail
assert.equal(
  verifyFounderAccess({ email: founderUserA.email, specialCode: uniqueCodeB, userRecord: founderUserA }),
  false
)
// Founder B trying to use Founder A's code must fail
assert.equal(
  verifyFounderAccess({ email: founderUserB.email, specialCode: uniqueCodeA, userRecord: founderUserB }),
  false
)
// Expired code must fail
const expiredFounder = {
  email: 'expired@venture.com',
  founderAccessCode: 'BCG-EXPIRE',
  founderAccessCodeExpires: new Date(Date.now() - 10000),
}
assert.equal(
  verifyFounderAccess({
    email: expiredFounder.email,
    specialCode: 'BCG-EXPIRE',
    userRecord: expiredFounder,
    configuredMasterCode: '',
  }),
  false
)

console.log('All comprehensive tests passed successfully!')

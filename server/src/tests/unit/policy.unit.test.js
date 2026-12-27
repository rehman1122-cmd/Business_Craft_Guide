import './_setup.js'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { app } from '../../index.js'
import { validDocument, pageNumber, logPath } from '../../middleware/requestPolicy.js'
import { changePasswordSchema, loginSchema, roadmapTaskUpdateSchema } from '../../middleware/validate.js'
import { readinessReview } from '../../utils/readiness.js'

describe('Request handling and privacy', () => {
  it('accepts multilingual text and punctuation inside values', () => {
    assert.ok(validDocument({ entries: [{ city: 'لاہور', note: "O'Brien & Sons. PKR 100 < 200" }] }))
  })
  it('does not treat a field name as an object path or database instruction', () => {
    for (const key of ['address.city', 'constructor', 'prototype', '__proto__', '$reserved', ''])
      assert.equal(validDocument({ rows: [{ [key]: true }] }), false)
    let nested = {}
    for (let index = 0; index < 23; index++) nested = { child: nested }
    assert.equal(validDocument(nested), false)
    assert.equal(validDocument({ value: Infinity }), false)
  })
  it('requires typed scalar login fields and text-only roadmap answers', () => {
    for (const email of [null, {}, ['test@example.invalid'], 10])
      assert.equal(loginSchema.safeParse({ email, password: 'example' }).success, false)
    assert.equal(roadmapTaskUpdateSchema.safeParse({ sprintAnswers: { q1: { answer: 'no' } } }).success, false)
  })
  it('checks the encoded length when setting multilingual passwords', () => {
    const allowed = (newPassword) => changePasswordSchema.safeParse({ currentPassword: 'current', newPassword }).success
    assert.ok(allowed('a'.repeat(72)))
    assert.ok(allowed('ب'.repeat(36)))
    assert.equal(allowed('ب'.repeat(37)), false)
    assert.equal(allowed('a'.repeat(73)), false)
  })
  it('uses finite integer page values with bounds', () => {
    for (const value of [undefined, 'none', '1.5', '-1', '1e3', ['2', '3']]) assert.equal(pageNumber(value, 10, 50), 10)
    assert.equal(pageNumber('90', 10, 50), 50)
    assert.equal(pageNumber('0', 10, 50), 1)
  })
  it('keeps survey identifiers and search terms out of request logs', () => {
    assert.equal(logPath('/api/studio/survey/sample?text=private'), '/api/studio/survey/[private]')
    assert.equal(logPath('/api/users?actor=private'), '/api/users')
  })
  it('blocks response caching and protects browser embedding', async () => {
    const res = await request(app).get('/api/users').expect(401)
    assert.match(res.headers['cache-control'], /no-store/)
    assert.match(res.headers['content-security-policy'], /frame-ancestors 'none'/)
    assert.match(res.headers['content-security-policy'], /script-src 'self'/)
  })
  it('does not echo malformed input in errors', async () => {
    const response = await request(app).post('/api/auth/login').type('json').send('{"name":"private",').expect(400)
    assert.deepEqual(response.body, { message: 'Invalid request data.' })
  })
})
describe('Founder evidence review', () => {
  it('keeps each projection separate and the underlying data unchanged', () => {
    const input = { evidence: { observations: 0, positive: 0 } }
    const review = readinessReview(input)
    assert.equal(review.readinessIndex, 0)
    assert.equal(review.checks.length, 8)
    assert.deepEqual(
      review.scenarios.map((s) => s.score),
      [25, 11]
    )
    assert.deepEqual(input, { evidence: { observations: 0, positive: 0 } })
  })
  it('counts legal work towards the mandatory and legal totals without double counting', () => {
    const current = readinessReview({
      hasProfile: true,
      stage2Completed: 1,
      stage2Total: 2,
      stage2MandatoryRemaining: 1,
      mandatoryTotal: 4,
      mandatoryProgress: 50,
      mandatoryCompleted: 2,
    })
    assert.equal(current.readinessIndex, 12)
    assert.equal(current.scenarios.find((s) => s.label.startsWith('Finish')).score, 22)
    assert.equal(current.scenarios.find((s) => s.label.startsWith('Complete')).score, 25)
  })
  it('explains why a high score still needs real customers', () => {
    const review = readinessReview({
      hasProfile: true,
      modelCount: 1,
      viableCount: 1,
      mandatoryProgress: 100,
      stage2Completed: 1,
      stage2Total: 1,
      evidence: { observations: 10, positive: 5, income: 150, expenses: 100, customers: 0 },
    })
    assert.equal(review.readinessIndex, 90)
    assert.notEqual(review.readinessTier, 'Investment Ready')
    assert.deepEqual(
      review.checks.filter((c) => !c.met).map((c) => c.label),
      ['At least 1 new paying customer this month']
    )
  })
})

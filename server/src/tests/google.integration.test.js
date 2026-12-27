import assert from 'node:assert/strict'
import crypto, { randomUUID } from 'node:crypto'
import { mock } from 'node:test'
import { OAuth2Client } from 'google-auth-library'
import request from 'supertest'
import { app } from '../index.js'
import { connectDb } from '../config/db.js'
import { Region } from '../models/Region.js'
import { User } from '../models/User.js'

const db = await connectDb()
const base = '/api/auth/google'
const clientId = 'test.apps.googleusercontent.com'
const password = randomUUID()
const email = randomUUID() + '@gmail.com'
const sub = randomUUID()
let claims = { email, sub, name: 'Test applicant', email_verified: true }
const config = async () =>
  (
    await request(app)
      .get(base + '/config')
      .expect(200)
  ).body
const submit = (body) =>
  request(app)
    .post(base)
    .send({ credential: 'test-token', nonce: claims.nonce, ...body })
mock.method(OAuth2Client.prototype, 'verifyIdToken', async (options) => {
  assert.equal(options.audience, clientId)
  if (options.idToken !== 'test-token') throw new Error('Invalid test token')
  return { getPayload: () => claims }
})
const ownerEmail = randomUUID() + '@gmail.com'
const region = new Region({ name: 'Test region', province: 'Punjab', code: randomUUID() })
try {
  process.env.GOOGLE_CLIENT_ID = ''
  assert.equal((await config()).clientId, null)
  process.env.GOOGLE_CLIENT_ID = clientId
  await region.save()
  const registration = { regionId: region.id, accountType: 'mentor', termsAccepted: true }
  claims.nonce = (await config()).nonce
  await submit({ credential: 'invalid' }).expect(401)
  await submit({ nonce: '0'.repeat(64) }).expect(401)
  await submit({ registration: { ...registration, accountType: 'admin' } }).expect(400)
  await submit({ registration: { ...registration, termsAccepted: false } }).expect(400)
  const created = (await submit({ registration }).expect(201)).body
  assert.equal(created.user.role, 'member')
  assert.ok(created.token && !created.user.googleSubject)
  claims.nonce = (await config()).nonce
  const pair = await Promise.all([submit({}), submit({})])
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 401])
  assert.equal(pair.find((r) => r.status === 200).body.user.id, created.user.id)
  await User.create({ email: ownerEmail, name: 'Test admin', role: 'admin', password, isEmailVerified: true })
  process.env.REQUIRE_ADMIN_2FA = 'true'
  claims = { ...claims, sub: randomUUID(), email: ownerEmail, nonce: (await config()).nonce }
  const confirm = (await submit({}).expect(202)).body
  assert.ok(confirm.requiresLink && !confirm.token)
  await submit({ password: 'incorrect' }).expect(403)
  assert.equal((await User.findOne({ email: ownerEmail }).select('+googleSubject')).googleSubject, undefined)
  mock.method(crypto, 'randomInt', () => 654321)
  const challenge = (await submit({ password }).expect(202)).body
  assert.equal((await User.findOne({ email: ownerEmail }).select('+googleSubject')).googleSubject, undefined)
  await request(app)
    .post('/api/auth/admin/confirm')
    .send({ challengeId: challenge.challengeId, code: '654321' })
    .expect(200)
  assert.equal((await User.findOne({ email: ownerEmail }).select('+googleSubject')).googleSubject, claims.sub)
  assert.ok(challenge.requiresAdminCode && !challenge.token)
  console.log(
    'Google registration, role restrictions, token rejection, single-use nonce, password linking and admin verification passed with simulated Google and mail.'
  )
} finally {
  mock.restoreAll()
  await User.deleteMany({ email: { $in: [email, ownerEmail] } })
  await Region.deleteOne({ _id: region._id })
  await db.close()
}

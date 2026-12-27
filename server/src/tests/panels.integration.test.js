import assert from 'node:assert/strict'
import crypto, { randomUUID } from 'node:crypto'
import { mock } from 'node:test'
import request from 'supertest'
import { app } from '../index.js'
import { connectDb } from '../config/db.js'
import { User } from '../models/User.js'
import { MentorProfile } from '../models/MentorProfile.js'
import { Region } from '../models/Region.js'
import { signToken } from '../middleware/auth.js'

const conn = await connectDb()
const password = randomUUID()
const emails = []
const email = () => {
  const value = randomUUID() + '@example.invalid'
  emails.push(value)
  return value
}
const call = (token, method, path, body) => {
  const req = request(app)[method]('/api' + path)
  if (token) req.set('Authorization', 'Bearer ' + token)
  if (body) req.send(body)
  return req
}
const get = (token, path) => call(token, 'get', path)
const post = (token, path, body) => call(token, 'post', path, body)
const patch = (token, path, body) => call(token, 'patch', path, body)
const region = new Region({ name: 'Panel test region', province: 'Punjab', code: randomUUID() })
try {
  await region.save()
  const register = (accountType) =>
    post(null, '/auth/register', {
      accountType,
      role: 'admin',
      name: 'Panel Tester',
      email: email(),
      password,
      regionId: region.id,
      termsAccepted: true,
    })
  const adminEmail = email()
  const admin = signToken(
    await User.create({ name: 'Panel Admin', email: adminEmail, role: 'admin', password, isEmailVerified: true })
  )
  await register('admin').expect(400)
  const founder = (await register().expect(201)).body
  assert.equal(founder.user.role, 'founder')
  const member = (await register('member').expect(201)).body
  const applicant = (await register('mentor').expect(201)).body
  assert.equal(member.user.role, 'member')
  assert.equal(applicant.user.role, 'member')
  const account = async (id) => (await get(admin, '/users').expect(200)).body.users.find((u) => u.id === id)
  const role = async (token) => (await get(token, '/auth/me').expect(200)).body.user.role
  const workspace = '/mentors/workspace/me'
  await get(null, '/users').expect(401)
  for (const path of ['/users', '/roadmap', '/studio', '/dashboard', workspace])
    await get(member.token, path).expect(403)
  await get(founder.token, workspace).expect(403)
  await get(member.token, '/mentors').expect(200)
  const changeRole = '/users/' + applicant.user.id + '/role'
  await patch(member.token, changeRole, { role: 'admin' }).expect(403)
  await patch(admin, changeRole, { role: 'mentor' }).expect(409)
  const initial = await account(member.user.id)
  assert.ok(initial.lastLoginAt)
  await post(null, '/auth/login', { email: member.user.email, password: randomUUID() }).expect(401)
  await post(null, '/auth/refresh', { refreshToken: member.refreshToken }).expect(200)
  assert.equal((await account(member.user.id)).lastLoginAt, initial.lastLoginAt)
  await post(member.token, '/users/me/become-founder', { role: 'admin' }).expect(200)
  assert.equal(await role(member.token), 'founder')
  await post(member.token, '/users/me/become-founder').expect(403)
  const changed = await account(member.user.id)
  assert.equal(changed.role, 'founder')
  assert.equal(changed.lastLoginRole, 'member')
  assert.equal(changed.lastLoginAt, initial.lastLoginAt)
  await post(null, '/auth/login', { email: member.user.email, password }).expect(200)
  assert.equal((await account(member.user.id)).lastLoginRole, 'founder')
  const application = {
    title: 'Business coach',
    domain: 'Operations & SME',
    bio: 'I work with retail founders.',
    hourlyRate: 1200,
    experience: '5 years',
    expertiseTags: ['Retail'],
  }
  const apply = async () => (await post(applicant.token, '/mentors/onboard', application).expect(200)).body.profile
  const pending = await apply()
  assert.equal(pending.status, 'PENDING')
  assert.deepEqual(pending.availability, [])
  const path = '/mentors/' + pending._id
  await get(applicant.token, workspace).expect(403)
  await patch(applicant.token, path + '/approve').expect(403)
  const reject = () => patch(admin, path + '/reject', { reason: 'Please add more detail' }).expect(200)
  await reject()
  assert.equal((await get(applicant.token, '/mentors/application').expect(200)).body.profile.status, 'REJECTED')
  const updated = await apply()
  assert.equal(updated._id, pending._id)
  assert.equal(updated.status, 'PENDING')
  assert.equal(updated.rejectionReason, '')
  await patch(admin, path + '/approve').expect(200)
  assert.equal(await role(applicant.token), 'mentor')
  await patch(admin, changeRole, { role: 'member' }).expect(409)
  assert.equal((await get(applicant.token, workspace).expect(200)).body.profile._id, pending._id)
  const setHours = () =>
    call(applicant.token, 'put', '/mentors/workspace/availability', {
      availability: [{ weekday: 'Monday', startTime: '10:00', endTime: '11:00' }],
    })
  await setHours().expect(200)
  await get(admin, workspace).expect(404)
  await get(admin, workspace + '?mentorId=' + pending._id).expect(200)
  await post(applicant.token, '/mentors/onboard', { ...application, title: 'Updated coaching title' }).expect(200)
  assert.equal(await role(applicant.token), 'member')
  await get(applicant.token, workspace).expect(403)
  await patch(admin, path + '/approve').expect(200)
  assert.equal(await role(applicant.token), 'mentor')
  await reject()
  assert.equal(await role(applicant.token), 'member')
  await get(applicant.token, workspace).expect(403)
  await setHours().expect(403)
  process.env.REQUIRE_EMAIL_VERIFICATION = 'true'
  process.env.EXPOSE_DEV_OTP = 'false'
  const generated = mock.method(crypto, 'randomInt', () => 654321)
  const pendingRegistration = (await register('member').expect(202)).body
  const pendingEmail = emails.at(-1)
  generated.mock.restore()
  assert.equal(pendingRegistration.requiresVerification, true)
  assert.equal(pendingRegistration.token, undefined)
  assert.equal(pendingRegistration.devCode, undefined)
  assert.equal((await User.findOne({ email: pendingEmail })).lastLoginAt, null)
  const waitForVerification = await post(null, '/auth/login', { email: pendingEmail, password }).expect(403)
  assert.equal(waitForVerification.body.requiresVerification, true)
  await post(null, '/auth/resend-code', { email: pendingEmail }).expect(429)
  await User.updateOne({ email: pendingEmail }, { $set: { lastOtpSentAt: new Date(Date.now() - 61000) } })
  const nextCode = mock.method(crypto, 'randomInt', () => 456789)
  const resends = await Promise.all([1, 2].map(() => post(null, '/auth/resend-code', { email: pendingEmail })))
  nextCode.mock.restore()
  assert.deepEqual(resends.map((result) => result.status).sort(), [200, 429])
  await post(null, '/auth/verify-email', { email: pendingEmail, code: '654321' }).expect(400)
  const verify = () => post(null, '/auth/verify-email', { email: pendingEmail, code: '456789' })
  const attempts = await Promise.all([verify(), verify()])
  assert.equal(attempts.filter((result) => result.body.token).length, 1)
  const verified = attempts.find((result) => result.body.token).body
  assert.equal(verified.user.isEmailVerified, true)
  assert.equal(await role(verified.token), 'member')
  assert.ok((await account(verified.user.id)).lastLoginAt)
  assert.equal((await verify()).body.token, undefined)
  const second = (await post(null, '/auth/login', { email: pendingEmail, password }).expect(200)).body
  const list = (await get(verified.token, '/users/me/sessions').expect(200)).body.sessions
  assert.equal(list.length, 2)
  const other = list.find((s) => !s.current)
  const end = '/users/me/sessions/' + other.sid
  await call(founder.token, 'delete', end).expect(404)
  await call(second.token, 'delete', end).expect(400)
  const refreshed = (await post(null, '/auth/refresh', { refreshToken: second.refreshToken }).expect(200)).body
  await call(verified.token, 'delete', end).expect(200)
  await get(refreshed.token, '/auth/me').expect(401)
  await post(null, '/auth/refresh', { refreshToken: refreshed.refreshToken }).expect(401)
  await get(verified.token, '/auth/me').expect(200)
  await post(null, '/auth/logout', { refreshToken: verified.refreshToken }).expect(200)
  await get(verified.token, '/auth/me').expect(401)
  process.env.REQUIRE_ADMIN_2FA = 'true'
  await get(admin, '/users').expect(401)
  const fixed = mock.method(crypto, 'randomInt', () => 718435)
  const loginAdmin = () => post(null, '/auth/login', { email: adminEmail, password })
  const challenge = (await loginAdmin().expect(202)).body
  fixed.mock.restore()
  assert.equal(challenge.requiresAdminCode, true)
  assert.ok(!challenge.token && !challenge.refreshToken && !challenge.devCode)
  await loginAdmin().expect(429)
  const confirm = (code) => post(null, '/auth/admin/confirm', { challengeId: challenge.challengeId, code })
  await confirm('123456').expect(400)
  const confirms = await Promise.all([confirm('718435'), confirm('718435')])
  assert.deepEqual(confirms.map((r) => r.status).sort(), [200, 400])
  const signed = confirms.find((r) => r.status === 200).body
  await get(signed.token, '/users').expect(200)
  const renewed = (await post(null, '/auth/refresh', { refreshToken: signed.refreshToken }).expect(200)).body
  await get(renewed.token, '/users').expect(200)
  await post(renewed.token, '/auth/logout-all', {}).expect(200)
  await get(renewed.token, '/users').expect(401)
  console.log('Admin sign-in code, one-time use, session rotation and per-browser sign-out passed.')
  console.log('Email confirmation, login restriction, resend cooldown and one-time use passed with simulated mail.')
  console.log(
    'Panel tests passed for registration, sign-in history, restricted routes, mentor review, availability and revocation.'
  )
} finally {
  const ids = await User.find({ email: { $in: emails } }).distinct('_id')
  await MentorProfile.deleteMany({ user: { $in: ids } })
  await User.deleteMany({ _id: { $in: ids } })
  await Region.deleteOne({ _id: region._id })
  await conn.close()
}

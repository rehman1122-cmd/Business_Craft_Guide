import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import request from 'supertest'
import { app } from '../index.js'
import { connectDb } from '../config/db.js'
import { User } from '../models/User.js'
import { Studio, Survey, Reminder } from '../models/Studio.js'
import { signToken } from '../middleware/auth.js'
import { pakistanDate } from '../utils/studio.js'
import { dispatchReminders } from '../workers/whatsapp.js'

const connection = await connectDb()
const users = []
const password = randomUUID()
try {
  for (const name of ['owner', 'viewer', 'editor', 'admin']) {
    users.push(
      await User.create({
        name,
        email: randomUUID() + '@example.invalid',
        password,
        role: name === 'admin' ? 'admin' : 'founder',
        lastActiveAt: new Date(),
      })
    )
  }
  const [owner, viewer, editor, admin] = users.map((u) => signToken(u))
  const call = (token, method, path, body) => {
    const req = request(app)[method]('/api/studio' + path)
    if (token) req.set('Authorization', 'Bearer ' + token)
    if (body) req.send(body)
    return req
  }
  const get = (t, path = '') => call(t, 'get', path)
  const post = (t, path, data) => call(t, 'post', path, data)
  const space = async (t) => '/spaces/' + (await get(t).expect(200)).body.mine
  const path = await space(owner)
  const read = async (t) => (await get(t, path).expect(200)).body
  const add = async (t, data) => post(t, path + '/entries?version=' + (await read(t)).version, data)
  const money = {
    kind: 'money',
    name: 'Receipt',
    date: pakistanDate(),
    monthly: false,
    amount: 9000,
    flow: 'Income',
    category: 'Sales',
    customers: 2,
  }
  await get(null).expect(401)
  await get(viewer, path).expect(404)
  const first = await read(owner)
  const duplicate = await Promise.all([1, 2].map(() => post(owner, path + '/entries?version=' + first.version, money)))
  assert.deepEqual(duplicate.map((r) => r.status).sort(), [201, 409])
  const after = await read(owner)
  assert.equal(after.entries.length, 1)
  await post(owner, path + '/entries?version=' + after.version, { ...money, customers: -2 }).expect(400)
  const invite = async (role, user) => {
    const { code } = (await post(owner, '/invite', { role }).expect(201)).body
    assert.ok(code)
    assert.equal(JSON.stringify(await read(owner)).includes(code), false)
    await post(user, '/join', { code }).expect(200)
    await post(admin, '/join', { code }).expect(404)
  }
  await invite('viewer', viewer)
  assert.equal((await read(viewer)).role, 'viewer')
  assert.equal((await add(viewer, money)).status, 403)
  await invite('editor', editor)
  const entry = (await read(editor)).entries[0]
  const edit = path + '/entries/' + entry._id + '?version=' + (await read(editor)).version
  await call(editor, 'put', edit, { ...money, amount: 10000 }).expect(200)
  await call(editor, 'delete', edit).expect(409)
  assert.equal((await read(owner)).entries[0].data.amount, 10000)
  const supplier = {
    kind: 'supplier',
    name: 'Vendor',
    city: 'Lahore',
    item: 'Fabric',
    unit: 'm',
    cost: 200,
    date: pakistanDate(),
    source: 'Test quote',
    contact: 'Fictional',
    published: true,
  }
  assert.equal((await add(owner, supplier)).status, 403)
  assert.equal((await add(editor, { ...supplier, published: false })).status, 201)
  assert.equal(
    (await get(admin)).body.publicQuotes.some((q) => q.contact === supplier.contact),
    false
  )
  const adminSpace = await space(admin)
  const version = (await get(admin, adminSpace)).body.version
  await post(admin, adminSpace + '/entries?version=' + version, supplier).expect(201)
  assert.ok((await get(viewer)).body.publicQuotes.some((q) => q.city === 'Lahore' && q.cost === 200))
  const member = (await read(owner)).members.find((m) => m.role === 'editor')
  await call(owner, 'delete', '/members/' + member.id).expect(200)
  await get(editor, path).expect(404)
  console.log('Workspace ownership, quote privacy, stale writes, viewer/editor roles and revocation passed')
  const survey = { title: 'Test offer', questions: ['Why?'], price: 400 }
  const s = (await post(owner, '/surveys', survey).expect(201)).body.survey
  const url = '/survey/' + s.token
  assert.deepEqual((await get(null, url).expect(200)).body, survey)
  const answer = { intent: 'Buy', price: 450, answers: ['Fits'] }
  await post(null, url, { ...answer, answers: ['first', 'extra'] }).expect(409)
  await post(null, url, { ...answer, owner: users[0]._id }).expect(400)
  await post(null, url, answer).expect(201)
  assert.deepEqual((await get(null, url)).body, survey)
  assert.deepEqual((await get(viewer)).body.surveys, [])
  assert.equal((await get(owner)).body.surveys[0].responses.length, 1)
  await call(viewer, 'patch', '/surveys/' + s._id, { open: false }).expect(404)
  await call(owner, 'patch', '/surveys/' + s._id, { open: false }).expect(200)
  await post(null, url, answer).expect(409)
  await get(null, url).expect(404)
  const dashboard = (
    await request(app)
      .get('/api/dashboard/venture-summary')
      .set('Authorization', 'Bearer ' + owner)
      .expect(200)
  ).body
  assert.equal(dashboard.scoreBreakdown.find((p) => p.key === 'customers').score, 4)
  assert.equal(dashboard.scoreBreakdown.find((p) => p.key === 'market').score, 3)
  const exported = (
    await request(app)
      .get('/api/users/me/export')
      .set('Authorization', 'Bearer ' + owner)
      .expect(200)
  ).body
  assert.equal(exported.studio.entries.length, 2)
  assert.equal(exported.surveys.length, 1)
  assert.equal(exported.studio.invite, undefined)
  await call(owner, 'delete', '/surveys/' + s._id).expect(200)
  console.log('Public survey privacy, close, delete, health score and personal export passed')
  await post(owner, '/reminders', {
    phone: '+923000000001',
    consent: true,
    subject: 'Test',
    due: new Date(Date.now() + 86400000).toISOString(),
  }).expect(403)
  const phone = '+923000000001'
  await User.updateOne({ _id: users[0]._id }, { $set: { phone } })
  Object.assign(process.env, {
    WHATSAPP_TOKEN: 'fake',
    WHATSAPP_PHONE_ID: '111',
    WHATSAPP_VERSION: 'v23.0',
    WHATSAPP_TEMPLATE: 'reminder',
    WHATSAPP_RECIPIENTS: users[0]._id + '=' + phone,
  })
  const scheduled = { phone, consent: true, subject: 'Check rent', due: new Date(Date.now() + 86400000).toISOString() }
  await post(owner, '/reminders', scheduled).expect(201)
  const pending = (await get(owner)).body.reminders[0]
  assert.equal(pending.state, 'scheduled')
  assert.equal(pending.phone, undefined)
  await call(viewer, 'delete', '/reminders/' + pending._id).expect(404)
  await call(owner, 'delete', '/reminders/' + pending._id).expect(200)
  const reminder = await Reminder.create({
    owner: users[0]._id,
    phone: '+923000000001',
    subject: 'Test',
    due: new Date(0),
    consentedAt: new Date(),
  })
  let sends = 0
  const fake = async () => {
    sends++
  }
  await Promise.all([dispatchReminders(fake, users[0]._id), dispatchReminders(fake, users[0]._id)])
  assert.equal(sends, 1)
  assert.equal((await Reminder.findById(reminder._id)).state, 'sent')
  console.log('Concurrent reminder workers claimed one job once, using a fake provider')
  const start = performance.now()
  const results = await Promise.all(Array.from({ length: 20 }, () => get(owner, path)))
  assert.ok(results.every((r) => r.status === 200))
  console.log('20 concurrent authenticated reads in ' + Math.round(performance.now() - start) + ' ms')
  const nextSurvey = (await post(owner, '/surveys', survey).expect(201)).body.survey
  await request(app)
    .delete('/api/users/me/account')
    .set('Authorization', 'Bearer ' + viewer)
    .send({ password })
    .expect(200)
  assert.equal((await read(owner)).members.length, 0)
  await request(app)
    .delete('/api/users/me/account')
    .set('Authorization', 'Bearer ' + owner)
    .send({ password })
    .expect(200)
  await get(null, '/survey/' + nextSurvey.token).expect(404)
  for (const Model of [Studio, Survey, Reminder]) assert.equal(await Model.countDocuments({ owner: users[0]._id }), 0)
  console.log('Account deletion removed membership, survey links, workspace and reminders')
} finally {
  const ids = users.map((u) => u._id)
  for (const Model of [Studio, Survey, Reminder]) await Model.deleteMany({ owner: { $in: ids } })
  await User.deleteMany({ _id: { $in: ids } })
  await connection.close()
}

import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import { requireAuth, requireBusinessAccount } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'
import { Studio, Survey, Reminder } from '../models/Studio.js'
import { entrySchema, surveySchema, responseSchema, reminderSchema } from '../utils/studio.js'
import { permittedPhone } from '../workers/whatsapp.js'

const router = Router()
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch((error) => {
    if (error.name === 'VersionError' || error.code === 11000)
      return res.status(409).json({ message: 'Workspace changed. Refresh and try again.' })
    next(error)
  })
const token = () => randomBytes(24).toString('hex')
const digest = (value) => createHash('sha256').update(value).digest('hex')
const missing = (res) => res.status(404).json({ message: 'Record unavailable' })
const full = (res) => res.status(409).json({ message: 'Limit reached. Remove unused records first.' })
const limited = (limit) =>
  rateLimit({
    windowMs: 60000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Please try again in a minute.' },
  })
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.get(
  '/survey/:token',
  wrap(async (req, res) => {
    const survey = await Survey.findOne({ token: req.params.token, open: true })
      .select('title price questions -_id')
      .lean()
    return survey ? res.json(survey) : missing(res)
  })
)
router.post(
  '/survey/:token',
  limited(12),
  validateBody(responseSchema),
  wrap(async (req, res) => {
    const result = await Survey.updateOne(
      {
        token: req.params.token,
        open: true,
        questions: { $size: req.body.answers.length },
        'responses.499': { $exists: false },
      },
      { $push: { responses: { ...req.body, date: new Date() } } }
    )
    if (!result.modifiedCount) return res.status(409).json({ message: 'Survey closed, full or missing an answer.' })
    res.status(201).json({ saved: true })
  })
)
router.use(requireAuth, requireBusinessAccount)
const personal = (owner) =>
  Studio.findOneAndUpdate(
    { owner },
    { $setOnInsert: { owner } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, timestamps: false }
  )
const roleFor = (w, user) => (w.owner.equals(user) ? 'owner' : w.members.find((m) => m.user.equals(user))?.role)
router.get(
  '/',
  wrap(async (req, res) => {
    const user = req.user._id
    const [mine, shared, surveys, reminders, publicQuotes] = await Promise.all([
      personal(user),
      Studio.find({ 'members.user': user }).select('owner members').populate('owner', 'name'),
      Survey.find({ owner: user }).sort({ createdAt: -1 }).lean(),
      Reminder.find({ owner: user }).select('subject state due').sort({ due: 1 }).lean(),
      Studio.aggregate([
        { $match: { 'entries.data.published': true } },
        { $unwind: '$entries' },
        { $match: { 'entries.data.kind': 'supplier', 'entries.data.published': true } },
        { $replaceWith: '$entries.data' },
        { $limit: 500 },
      ]),
    ])
    res.json({
      mine: mine.id,
      workspaces: [
        { id: mine.id, name: 'My business', role: 'owner' },
        ...shared
          .filter((w) => w.owner)
          .map((w) => ({ id: w.id, name: w.owner.name, role: w.members.find((m) => m.user.equals(user)).role })),
      ],
      surveys,
      reminders,
      whatsapp: permittedPhone(req.user),
      publicQuotes,
    })
  })
)
router.post(
  '/surveys',
  limited(10),
  validateBody(surveySchema),
  wrap(async (req, res) => {
    const owner = req.user._id
    if ((await Survey.countDocuments({ owner })) >= 15) return full(res)
    const survey = await Survey.create({ ...req.body, owner, token: token() })
    res.status(201).json({ survey })
  })
)
router.patch(
  '/surveys/:id',
  validateBody(z.strictObject({ open: z.boolean() })),
  wrap(async (req, res) => {
    const result = await Survey.updateOne(
      { _id: req.params.id, owner: req.user._id },
      { $set: { open: req.body.open } }
    )
    return result.matchedCount ? res.json({ saved: true }) : missing(res)
  })
)
router.delete(
  '/surveys/:id',
  wrap(async (req, res) => {
    const result = await Survey.deleteOne({ _id: req.params.id, owner: req.user._id })
    return result.deletedCount ? res.json({ deleted: true }) : missing(res)
  })
)
router.post(
  '/reminders',
  limited(3),
  validateBody(reminderSchema),
  wrap(async (req, res) => {
    if (!permittedPhone(req.user) || req.body.phone !== req.user.phone)
      return res.status(403).json({ message: 'Use an approved WhatsApp number from your profile.' })
    if ((await Reminder.countDocuments({ owner: req.user._id })) >= 100) return full(res)
    const { phone, due, subject } = req.body
    await Reminder.create({ phone, due, subject, owner: req.user._id, consentedAt: new Date() })
    res.status(201).json({ scheduled: true })
  })
)
router.delete(
  '/reminders/:id',
  wrap(async (req, res) => {
    const result = await Reminder.deleteOne({ _id: req.params.id, owner: req.user._id, state: { $ne: 'processing' } })
    return result.deletedCount ? res.json({ removed: true }) : missing(res)
  })
)
router.post(
  '/invite',
  limited(10),
  validateBody(z.strictObject({ role: z.enum(['viewer', 'editor']) })),
  wrap(async (req, res) => {
    const w = await personal(req.user._id)
    const code = token()
    w.invite = { digest: digest(code), role: req.body.role, expires: new Date(Date.now() + 86400000) }
    await w.save()
    res.status(201).json({ code })
  })
)
router.delete(
  '/invite',
  wrap(async (req, res) => {
    await Studio.updateOne({ owner: req.user._id }, { $unset: { invite: 1 }, $inc: { __v: 1 } })
    res.json({ revoked: true })
  })
)
router.post(
  '/join',
  limited(10),
  validateBody(
    z.strictObject({
      code: z
        .string()
        .trim()
        .regex(/^[a-f0-9]{48}$/),
    })
  ),
  wrap(async (req, res) => {
    const w = await Studio.findOne({ 'invite.digest': digest(req.body.code), 'invite.expires': { $gt: new Date() } })
    if (!w || roleFor(w, req.user._id)) return missing(res)
    if (w.members.length >= 20) return full(res)
    w.members.push({ user: req.user._id, name: req.user.name, role: w.invite.role })
    w.invite = undefined
    await w.save()
    res.json({ id: w.id })
  })
)
router.delete(
  '/members/:id',
  wrap(async (req, res) => {
    const w = await personal(req.user._id)
    const member = w.members.id(req.params.id)
    if (!member) return missing(res)
    member.deleteOne()
    await w.save()
    res.json({ removed: true })
  })
)
router.use(
  '/spaces/:id',
  wrap(async (req, res, next) => {
    const w = await Studio.findById(req.params.id)
    const role = w && roleFor(w, req.user._id)
    if (!role) return missing(res)
    if (req.method !== 'GET' && role === 'viewer') return res.status(403).json({ message: 'Read-only workspace' })
    if (req.method !== 'GET' && String(w.__v) !== req.query.version)
      return res.status(409).json({ message: 'Workspace changed. Refresh before editing.' })
    req.space = w
    req.spaceRole = role
    // Forward only after membership and version checks.
    next()
  })
)
router.get('/spaces/:id', (req, res) => {
  const w = req.space
  res.json({
    id: w.id,
    version: w.__v,
    role: req.spaceRole,
    entries: w.entries,
    members: w.members.map((m) => ({ id: m.id, name: m.name, role: m.role })),
    inviteExpires: req.spaceRole === 'owner' ? w.invite?.expires : undefined,
  })
})
const writeEntry = wrap(async (req, res) => {
  const w = req.space
  const old = req.params.entry ? w.entries.id(req.params.entry) : null
  if (req.params.entry && (!old || old.data.kind !== req.body.kind)) return missing(res)
  if (!old && w.entries.length >= 1500) return full(res)
  if ((req.body.published || old?.data.published) && (req.user.role !== 'admin' || req.spaceRole !== 'owner'))
    return res.status(403).json({ message: 'Only an administrator can publish quotes.' })
  const data = { data: req.body, updatedBy: req.user.name, updatedAt: new Date() }
  if (old) old.set(data)
  else w.entries.push(data)
  if (Buffer.byteLength(JSON.stringify(w.entries)) > 6000000) return full(res)
  await w.save()
  res.status(old ? 200 : 201).json({ version: w.__v })
})
router.post('/spaces/:id/entries', validateBody(entrySchema), writeEntry)
router.put('/spaces/:id/entries/:entry', validateBody(entrySchema), writeEntry)
router.delete(
  '/spaces/:id/entries/:entry',
  wrap(async (req, res) => {
    const entry = req.space.entries.id(req.params.entry)
    if (!entry) return missing(res)
    if (entry.data.published && req.spaceRole !== 'owner')
      return res.status(403).json({ message: 'Only the owner can remove a published quote.' })
    entry.deleteOne()
    await req.space.save()
    res.json({ version: req.space.__v })
  })
)
export default router

import { randomBytes } from 'node:crypto'
import { OAuth2Client } from 'google-auth-library'
import { z } from 'zod'
import { User, presentUser } from '../models/User.js'
import { Region } from '../models/Region.js'
import { GoogleChallenge } from '../models/GoogleChallenge.js'
import { adminCodeRequired, startSession } from '../middleware/auth.js'
import { registerSchema, validateBody } from '../middleware/validate.js'

const verifier = new OAuth2Client()
const googleBody = z
  .object({
    credential: z.string().min(1).max(8192),
    nonce: z.string().regex(/^[a-f0-9]{64}$/),
    password: z.string().min(1).max(256).optional(),
    registration: registerSchema
      .pick({
        accountType: true,
        regionId: true,
        organization: true,
        phone: true,
        termsAccepted: true,
      })
      .strict()
      .optional(),
  })
  .strict()

const clientId = () => process.env.GOOGLE_CLIENT_ID?.trim() || null

export function googleRoutes(router, { strictLoginLimiter, requestAdminCode, recordSignIn }) {
  router.get('/google/config', async (_req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store')
      if (!clientId()) return res.json({ clientId: null })
      const nonce = randomBytes(32).toString('hex')
      await GoogleChallenge.create({ _id: nonce, expiresAt: new Date(Date.now() + 15 * 60000) })
      res.json({ clientId: clientId(), nonce })
    } catch (error) {
      next(error)
    }
  })

  router.post('/google', strictLoginLimiter, validateBody(googleBody), async (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const { credential, nonce, registration, password } = req.body
    const audience = clientId()
    if (!audience) return res.status(503).json({ message: 'Google sign-in is not configured.' })
    const invalid = () =>
      res.status(401).json({ message: 'Google sign-in expired or could not be verified. Please try again.' })
    try {
      let identity
      try {
        const ticket = await verifier.verifyIdToken({ idToken: credential, audience })
        identity = ticket.getPayload()
      } catch {
        return invalid()
      }
      if (
        identity?.nonce !== nonce ||
        !identity.sub ||
        typeof identity.sub !== 'string' ||
        identity.email_verified !== true ||
        typeof identity.email !== 'string'
      )
        return invalid()
      const email = identity.email.trim().toLowerCase()
      if (!z.string().email().safeParse(email).success) return invalid()
      const filter = { _id: nonce, expiresAt: { $gt: new Date() } }
      if (!(await GoogleChallenge.exists(filter))) return invalid()
      const consume = () => GoogleChallenge.findOneAndDelete({ ...filter, expiresAt: { $gt: new Date() } })
      let user = await User.findOne({ googleSubject: identity.sub }).select('+googleSubject')
      if (user && user.email !== email)
        return res
          .status(403)
          .json({ message: 'Account email changed. Sign in with your Business Craft Guide password.' })
      if (!user) user = await User.findOne({ email }).select('+googleSubject')
      if (!user) {
        if (!registration)
          return res
            .status(404)
            .json({ message: 'Choose Create a free account, select your role and region, then continue with Google.' })
        // A Google account using a third-party mailbox may no longer control the address.
        if (!email.endsWith('@gmail.com') && !identity.hd)
          return res
            .status(403)
            .json({ message: 'Please register with email and verify this address before linking Google.' })
        if (!(await Region.exists({ _id: registration.regionId })))
          return res.status(400).json({ message: 'Choose a valid region.' })
        if (!(await consume())) return invalid()
        user = new User({
          email,
          googleSubject: identity.sub,
          isEmailVerified: true,
          name: (String(identity.name || '').trim() || email.split('@')[0]).slice(0, 120),
          password: randomBytes(32).toString('hex'),
          role: registration.accountType === 'founder' ? 'founder' : 'member',
          region: registration.regionId,
          organization: registration.organization,
          phone: registration.phone,
          termsAcceptedAt: new Date(),
          termsVersion: process.env.TERMS_VERSION || '1.0',
        })
      } else {
        if (registration)
          return res
            .status(409)
            .json({ message: 'This account already exists. Use Continue with Google on the sign-in page.' })
        if (!user.isEmailVerified || (user.googleSubject && user.googleSubject !== identity.sub))
          return res.status(403).json({ message: 'Sign in with email and complete account verification first.' })
        if (user.loginLockedUntil > new Date())
          return res.status(429).json({ message: 'Account temporarily locked. Please try again later.' })
        // A matching email alone must never bind an existing password account.
        if (!user.googleSubject) {
          if (!password) return res.status(202).json({ requiresLink: true, email })
          if (!(await user.checkPassword(password))) {
            if (user.loginAttempts >= 5) user.loginAttempts = 0
            user.loginAttempts = (user.loginAttempts || 0) + 1
            if (user.loginAttempts >= 5) user.loginLockedUntil = new Date(Date.now() + 15 * 60000)
            await user.save()
            return res.status(403).json({ message: 'Incorrect Business Craft Guide password.', requiresLink: true })
          }
        }
        if (!(await consume())) return invalid()
        if (adminCodeRequired(user))
          return await requestAdminCode(req, res, user, user.googleSubject ? null : identity.sub)
        if (!user.googleSubject) {
          user = await User.findOneAndUpdate(
            { _id: user._id, email, password: user.password, googleSubject: { $exists: false }, isEmailVerified: true },
            { $set: { googleSubject: identity.sub } },
            { returnDocument: 'after' }
          )
          if (!user) return invalid()
        }
      }
      const created = user.isNew
      recordSignIn(user)
      user.loginAttempts = 0
      user.loginLockedUntil = null
      await user.save()
      await user.populate('region')
      return res.status(created ? 201 : 200).json({ ...(await startSession(user, req)), user: presentUser(user) })
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ message: 'This account already exists. Please sign in.' })
      next(error)
    }
  })
}

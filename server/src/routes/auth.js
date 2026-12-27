import { googleRoutes } from './google.js'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { Region } from '../models/Region.js'
import { User, presentUser } from '../models/User.js'
import {
  adminCodeRequired,
  startSession,
  sessionValid,
  requireAuth,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../middleware/auth.js'
import {
  validateBody,
  registerSchema,
  loginSchema,
  confirmAdminSchema,
  sendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  refreshTokenSchema,
} from '../middleware/validate.js'
import { requireSecurityCheck } from '../middleware/securityCheck.js'
import { sendEmail, renderAuthCodeEmail, renderEmailTemplate, isEmailConfigured } from '../services/emailService.js'
import { escapeHtml } from '../utils/escapeHtml.js'
import { logger } from '../config/logger.js'

const router = Router()

const DUMMY_BCRYPT_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

const strictLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts from this IP. Please wait 15 minutes.' },
})

const strictOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many verification code attempts. Please wait 15 minutes.' },
})

const strictResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many password reset requests. Please wait 15 minutes.' },
})

function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString()
}

function hashSecret(secret) {
  if (!secret) return null
  const secretKey = process.env.JWT_SECRET
  if (!secretKey) {
    throw new Error('JWT_SECRET must be defined in environment variables')
  }
  return crypto.createHmac('sha256', secretKey).update(String(secret).trim().toUpperCase()).digest('hex')
}

function compareSecret(plain, hashed) {
  if (!plain || !hashed) return false
  const computed = hashSecret(plain)
  try {
    return crypto.timingSafeEqual(Buffer.from(computed, 'utf8'), Buffer.from(hashed, 'utf8'))
  } catch {
    return false
  }
}

function shouldExposeDevOtp() {
  return (
    process.env.EXPOSE_DEV_OTP === 'true' &&
    !isEmailConfigured() &&
    ['development', 'test'].includes(process.env.NODE_ENV)
  )
}

// Refreshes and background requests must not be counted as interactive sign-ins.
function recordSignIn(user) {
  user.lastLoginAt = new Date()
  user.lastLoginRole = user.role
  user.lastActiveAt = user.lastLoginAt
}

function requiresVerification() {
  return process.env.NODE_ENV === 'production' || process.env.REQUIRE_EMAIL_VERIFICATION === 'true'
}

async function deliverVerification(user, code) {
  return sendEmail({
    to: user.email,
    userId: user._id,
    type: 'ACCOUNT_NOTICE',
    subject: 'Verify your email — Business Craft Guide',
    text: `Your Business Craft Guide verification code is ${code}. It expires in 15 minutes. If you did not request it, ignore this message.`,
    html: renderAuthCodeEmail({
      name: user.name,
      code,
      purposeTitle: 'Verify your email',
      expiryMinutes: 15,
      introText: 'Enter this code to verify the email address for your account.',
    }),
    metadata: { purpose: 'email_verification' },
  })
}

/* ─── POST /api/auth/register ─── */
router.post('/register', validateBody(registerSchema), requireSecurityCheck, async (req, res, next) => {
  try {
    const { name, email, password, organization = '', phone = '', regionId } = req.body

    const region = await Region.findById(regionId)
    if (!region) return res.status(400).json({ message: 'Choose a valid region' })

    const exists = await User.findOne({ email })
    if (exists) {
      return res.status(409).json({
        message: 'An account with this email already exists. Please sign in instead.',
      })
    }

    // Applicants stay members until an administrator verifies their profile.
    const role = req.body.accountType === 'founder' ? 'founder' : 'member'
    const pending = requiresVerification()
    if (pending && process.env.NODE_ENV !== 'test' && !isEmailConfigured() && !shouldExposeDevOtp()) {
      return res
        .status(503)
        .json({ message: 'Registration is temporarily unavailable because email delivery is offline.' })
    }
    const code = pending ? generateOtp() : null
    const user = await User.create({
      name,
      email,
      password,
      role,
      lastLoginAt: pending ? null : new Date(),
      lastLoginRole: pending ? null : role,
      region: region._id,
      organization,
      phone,
      isEmailVerified: !pending,
      emailVerificationCode: pending ? hashSecret(code) : null,
      emailVerificationExpires: pending ? new Date(Date.now() + 15 * 60 * 1000) : null,
      lastOtpSentAt: pending ? new Date() : null,
      otpAttempts: 0,
      emailOtpAttempts: 0,
      loginOtpAttempts: 0,
      loginAttempts: 0,
      resetAttempts: 0,
      termsAcceptedAt: new Date(),
      termsVersion: process.env.TERMS_VERSION || '1.0',
      tokenVersion: 0,
      lastActiveAt: pending ? null : new Date(),
    })
    if (pending) {
      const delivery = await deliverVerification(user, code)
      const expose = shouldExposeDevOtp()
      if (!delivery.success && !expose) {
        await User.updateOne(
          { _id: user._id, isEmailVerified: false, emailVerificationCode: user.emailVerificationCode },
          { $set: { emailVerificationCode: null, emailVerificationExpires: null, lastOtpSentAt: null } }
        )
      }
      return res.status(202).json({
        requiresVerification: true,
        message:
          delivery.success || expose
            ? 'Check your inbox for the verification code.'
            : 'Delivery failed. Request a new code.',
        devCode: expose ? code : undefined,
      })
    }
    await user.populate('region')

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      ...(await startSession(user, req)),
      user: presentUser(user),
    })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/auth/verify-email ─── */
router.post('/verify-email', strictOtpLimiter, validateBody(verifyEmailSchema), async (req, res, next) => {
  try {
    const { email, code } = req.body

    const user = await User.findOne({ email }).populate('region')
    if (!user) {
      return res.status(400).json({ message: 'Invalid verification request' })
    }

    if (user.isEmailVerified) {
      return res.json({
        success: true,
        message: 'Email is already verified',
      })
    }

    const emailAttempts = user.emailOtpAttempts ?? user.otpAttempts ?? 0
    if (emailAttempts >= 5) {
      user.emailVerificationCode = null
      user.emailVerificationExpires = null
      await user.save()
      return res.status(429).json({ message: 'Too many invalid attempts. Please request a new verification code.' })
    }

    if (!compareSecret(code, user.emailVerificationCode)) {
      const updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,
          isEmailVerified: false,
          emailVerificationCode: user.emailVerificationCode,
          $or: [{ emailOtpAttempts: { $lt: 5 } }, { emailOtpAttempts: { $exists: false } }],
        },
        { $inc: { emailOtpAttempts: 1, otpAttempts: 1 } },
        { returnDocument: 'after' }
      )
      if (!updatedUser || updatedUser.emailOtpAttempts >= 5) {
        await User.updateOne(
          { _id: user._id, emailVerificationCode: user.emailVerificationCode },
          { $set: { emailVerificationCode: null, emailVerificationExpires: null } }
        )
        return res.status(429).json({ message: 'Too many invalid attempts. Please request a new verification code.' })
      }
      return res.status(400).json({ message: 'Invalid verification code' })
    }

    if (!user.emailVerificationExpires || user.emailVerificationExpires <= new Date()) {
      return res.status(400).json({ message: 'Verification code has expired. Please request a new code.' })
    }

    // Consume a still-current code once, even when two browser tabs submit together.
    const verified = await User.findOneAndUpdate(
      {
        _id: user._id,
        isEmailVerified: false,
        emailVerificationCode: user.emailVerificationCode,
        emailVerificationExpires: { $gt: new Date() },
        emailOtpAttempts: { $lt: 5 },
        role: user.role,
      },
      {
        $set: {
          isEmailVerified: true,
          emailVerificationCode: null,
          emailVerificationExpires: null,
          emailOtpAttempts: 0,
          otpAttempts: 0,
          ...(!adminCodeRequired(user) && {
            lastLoginAt: new Date(),
            lastActiveAt: new Date(),
            lastLoginRole: user.role,
          }),
        },
      },
      { returnDocument: 'after' }
    ).populate('region')
    if (!verified) return res.status(400).json({ message: 'Code is no longer current. Sign in or request a new code.' })
    if (adminCodeRequired(verified))
      return res.json({
        success: true,
        requiresSignIn: true,
        message: 'Email verified. Sign in with your password to continue.',
      })
    return res.json({
      success: true,
      message: 'Email address verified successfully.',
      ...(await startSession(verified, req)),
      user: presentUser(verified),
    })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/auth/resend-code ─── */
router.post('/resend-code', strictOtpLimiter, validateBody(sendOtpSchema), async (req, res, next) => {
  try {
    const { email } = req.body

    const user = await User.findOne({ email })
    if (!user) {
      return res.json({ success: true, message: 'If this email is registered, a new code has been dispatched.' })
    }

    if (user.isEmailVerified) {
      return res.json({ success: true, message: 'Email is already verified' })
    }

    // Cooldown check (60 seconds)
    if (user.lastOtpSentAt && Date.now() - user.lastOtpSentAt.getTime() < 60000) {
      const waitSecs = Math.ceil((60000 - (Date.now() - user.lastOtpSentAt.getTime())) / 1000)
      return res.status(429).json({ message: `Please wait ${waitSecs} seconds before requesting another code.` })
    }

    const verificationCode = generateOtp()
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        email: user.email,
        isEmailVerified: false,
        $or: [{ lastOtpSentAt: null }, { lastOtpSentAt: { $lte: new Date(Date.now() - 60000) } }],
      },
      {
        $set: {
          emailVerificationCode: hashSecret(verificationCode),
          emailVerificationExpires: new Date(Date.now() + 15 * 60 * 1000),
          emailOtpAttempts: 0,
          otpAttempts: 0,
          lastOtpSentAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    )
    if (!updated)
      return res.status(429).json({ message: 'A code was already requested. Wait one minute and try again.' })
    const emailResult = await deliverVerification(updated, verificationCode)
    const exposeOtp = shouldExposeDevOtp()
    if (!emailResult.success && !exposeOtp) {
      await User.updateOne(
        { _id: user._id, isEmailVerified: false, emailVerificationCode: updated.emailVerificationCode },
        { $set: { emailVerificationCode: null, emailVerificationExpires: null, lastOtpSentAt: null } }
      )
      return res.status(503).json({ message: 'Verification email could not be delivered. Please try again later.' })
    }
    return res.json({
      success: true,
      message: exposeOtp
        ? `[Dev Mode: EXPOSE_DEV_OTP=true] New verification code is: ${verificationCode}`
        : 'A fresh verification code has been dispatched to your email.',
      devCode: exposeOtp ? verificationCode : undefined,
    })
  } catch (error) {
    next(error)
  }
})

async function requestAdminCode(req, res, user, pendingGoogleSubject = null) {
  const challengeId = crypto.randomUUID()
  const code = generateOtp()
  const sentAt = new Date()
  const challenge = await User.findOneAndUpdate(
    {
      _id: user._id,
      role: 'admin',
      email: user.email,
      password: user.password,
      $or: [{ loginCodeSentAt: null }, { loginCodeSentAt: { $lte: new Date(Date.now() - 60000) } }],
    },
    {
      $set: {
        loginChallenge: challengeId,
        pendingGoogleSubject,
        loginChallengeVersion: user.tokenVersion || 0,
        loginOtp: hashSecret(challengeId + ':' + code),
        loginOtpExpires: new Date(Date.now() + 300000),
        loginCodeSentAt: sentAt,
        loginOtpAttempts: 0,
        loginAttempts: 0,
        loginLockedUntil: null,
      },
    }
  )
  if (!challenge) return res.status(429).json({ message: 'Wait one minute before requesting a new sign-in code.' })
  const delivery = await sendEmail({
    to: user.email,
    userId: user._id,
    type: 'ACCOUNT_NOTICE',
    subject: 'Your admin sign-in code',
    text: `Your Business Craft Guide admin sign-in code is ${code}. It expires in five minutes. If this was not you, change your password.`,
    html: renderAuthCodeEmail({
      name: user.name,
      code,
      purposeTitle: 'Admin sign-in',
      expiryMinutes: 5,
      introText: 'Enter this code to finish signing in. If you did not request it, change your password.',
    }),
    metadata: { purpose: 'admin_sign_in' },
  })
  const expose = shouldExposeDevOtp()
  if (!delivery.success && !expose) {
    await User.updateOne(
      { _id: user._id, loginChallenge: challengeId },
      {
        $set: {
          loginChallenge: null,
          loginOtp: null,
          loginOtpExpires: null,
          loginCodeSentAt: null,
          pendingGoogleSubject: null,
        },
      }
    )
    return res.status(503).json({ message: 'We could not send your sign-in code. Try again later.' })
  }
  return res.status(202).json({
    requiresAdminCode: true,
    email: user.email,
    challengeId,
    message: 'Check your inbox for your admin sign-in code.',
    devCode: expose ? code : undefined,
  })
}

router.post('/admin/confirm', strictOtpLimiter, validateBody(confirmAdminSchema), async (req, res, next) => {
  try {
    const { challengeId, code } = req.body
    const filter = {
      role: 'admin',
      loginChallenge: challengeId,
      loginOtpExpires: { $gt: new Date() },
      loginOtpAttempts: { $lt: 5 },
      $expr: { $eq: ['$loginChallengeVersion', { $ifNull: ['$tokenVersion', 0] }] },
    }
    const now = new Date()
    // Bind the provider only when the admin code is successfully consumed.
    const pending = await User.findOne(filter).select('+pendingGoogleSubject').lean()
    const link = pending?.pendingGoogleSubject
    const user = await User.findOneAndUpdate(
      {
        ...filter,
        ...(link && { pendingGoogleSubject: link, googleSubject: { $exists: false } }),
        loginOtp: hashSecret(challengeId + ':' + code),
      },
      {
        $set: {
          loginChallenge: null,
          pendingGoogleSubject: null,
          ...(link && { googleSubject: link }),
          loginOtp: null,
          loginOtpExpires: null,
          lastLoginAt: now,
          lastActiveAt: now,
          lastLoginRole: 'admin',
        },
      },
      { returnDocument: 'after' }
    ).populate('region')
    if (!user) {
      await User.updateOne(filter, { $inc: { loginOtpAttempts: 1 } })
      return res.status(400).json({ message: 'That code is incorrect or expired. After five attempts, sign in again.' })
    }
    return res.json({ ...(await startSession(user, req, true)), user: presentUser(user) })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/auth/login ─── */
router.post('/login', strictLoginLimiter, validateBody(loginSchema), requireSecurityCheck, async (req, res, next) => {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase()
    const password = String(req.body.password || '')

    const user = await User.findOne({ email }).populate('region')

    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH)
      return res.status(401).json({ message: 'Email or password is incorrect' })
    }

    // Password brute-force protection
    if (user.loginAttempts >= 5 && user.loginLockedUntil && user.loginLockedUntil > new Date()) {
      return res.status(429).json({
        message: 'Account temporarily locked due to too many failed password attempts. Please try again in 15 minutes.',
      })
    }
    if (user.loginAttempts >= 5) {
      user.loginAttempts = 0
      user.loginLockedUntil = null
    }

    const isValidPassword = await user.checkPassword(password)
    if (!isValidPassword) {
      user.loginAttempts = (user.loginAttempts || 0) + 1
      if (user.loginAttempts >= 5) user.loginLockedUntil = new Date(Date.now() + 15 * 60 * 1000)
      await user.save()
      return res.status(401).json({ message: 'Email or password is incorrect' })
    }

    if (!user.isEmailVerified && requiresVerification()) {
      return res.status(403).json({
        requiresVerification: true,
        message: 'Verify your email to sign in. You can request a new code below.',
      })
    }
    if (adminCodeRequired(user)) return await requestAdminCode(req, res, user)
    recordSignIn(user)
    // Reset login attempts counter on success and ensure account is active
    user.loginAttempts = 0
    user.loginLockedUntil = null
    if (!user.isEmailVerified) {
      user.isEmailVerified = true
    }
    await user.save()

    res.json({
      ...(await startSession(user, req)),
      user: presentUser(user),
    })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/auth/forgot-password (With 60s Cooldown) ─── */
router.post(
  '/forgot-password',
  strictResetLimiter,
  validateBody(forgotPasswordSchema),
  requireSecurityCheck,
  async (req, res, next) => {
    try {
      const { email } = req.body

      const user = await User.findOne({ email })
      if (!user) {
        return res.json({
          success: true,
          message: 'If an account exists with this email, a password reset code has been dispatched.',
        })
      }

      // Cooldown check (60 seconds)
      if (user.lastResetSentAt && Date.now() - user.lastResetSentAt.getTime() < 60000) {
        const waitSecs = Math.ceil((60000 - (Date.now() - user.lastResetSentAt.getTime())) / 1000)
        return res
          .status(429)
          .json({ message: `Please wait ${waitSecs} seconds before requesting another reset code.` })
      }

      const resetOtp = generateOtp()
      user.resetPasswordOtp = hashSecret(resetOtp)
      user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000)
      user.resetAttempts = 0
      user.lastResetSentAt = new Date()
      await user.save()

      const emailResult = await sendEmail({
        to: user.email,
        userId: user._id,
        type: 'ACCOUNT_NOTICE',
        subject: 'Password Reset Code — Business Craft Guide',
        text: `Hello ${user.name},\n\nYou requested to reset your password. Your 6-digit reset code is: ${resetOtp}\n\nThis code expires in 15 minutes.`,
        html: renderAuthCodeEmail({
          name: user.name,
          code: resetOtp,
          purposeTitle: 'Password Reset Code',
          expiryMinutes: 15,
          introText:
            'A request was received to reset the password for your Business Craft Guide account. Use this 6-digit code to proceed:',
        }),
        metadata: { purpose: 'password_reset' },
      })

      const exposeOtp = shouldExposeDevOtp()
      if (!emailResult.success && !exposeOtp) {
        // Do not leave the user stuck on a 60s cooldown with an undelivered reset code.
        user.resetPasswordOtp = null
        user.resetPasswordExpires = null
        user.lastResetSentAt = null
        await user.save()
        logger.warn(
          { userId: String(user._id), reason: emailResult.error || 'unknown' },
          '[auth] Forgot-password email delivery failed; cleared pending OTP and cooldown'
        )
        return res.status(503).json({ message: 'Password reset email could not be delivered. Please try again later.' })
      }
      return res.json({
        success: true,
        message: exposeOtp
          ? `[Dev Mode: EXPOSE_DEV_OTP=true] Reset code: ${resetOtp}`
          : 'If an account exists with this email, a password reset code has been dispatched.',
        devCode: exposeOtp ? resetOtp : undefined,
      })
    } catch (error) {
      next(error)
    }
  }
)

/* ─── POST /api/auth/reset-password ─── */
router.post('/reset-password', strictResetLimiter, validateBody(resetPasswordSchema), async (req, res, next) => {
  try {
    const { email, otp: code, newPassword } = req.body

    const user = await User.findOne({ email })
    if (!user) return res.status(400).json({ message: 'Invalid password reset request' })

    if (user.resetAttempts >= 5) {
      user.resetPasswordOtp = null
      user.resetPasswordExpires = null
      await user.save()
      return res.status(429).json({ message: 'Too many invalid attempts. Please request a new reset code.' })
    }

    if (!compareSecret(code, user.resetPasswordOtp)) {
      const updatedUser = await User.findOneAndUpdate(
        { _id: user._id, $or: [{ resetAttempts: { $lt: 5 } }, { resetAttempts: { $exists: false } }] },
        { $inc: { resetAttempts: 1 } },
        { returnDocument: 'after' }
      )
      if (!updatedUser || updatedUser.resetAttempts >= 5) {
        await User.updateOne({ _id: user._id }, { $set: { resetPasswordOtp: null, resetPasswordExpires: null } })
        return res.status(429).json({ message: 'Too many invalid attempts. Please request a new reset code.' })
      }
      return res.status(400).json({ message: 'Invalid password reset code' })
    }

    if (!user.resetPasswordExpires || user.resetPasswordExpires <= new Date()) {
      return res.status(400).json({ message: 'Password reset code has expired. Please request a new one.' })
    }

    recordSignIn(user)
    user.password = newPassword
    user.isEmailVerified = true
    user.resetPasswordOtp = null
    user.resetPasswordExpires = null
    user.resetAttempts = 0
    user.loginAttempts = 0
    user.loginLockedUntil = null
    // Invalidate all previously issued JWT tokens
    user.tokenVersion = (user.tokenVersion || 0) + 1
    user.sessions = []
    user.loginChallenge = null
    await user.save()

    await sendEmail({
      to: user.email,
      userId: user._id,
      type: 'ACCOUNT_NOTICE',
      subject: 'Password Changed Successfully — Business Craft Guide',
      text: `Hello ${user.name},\n\nYour account password has been updated successfully. You can now sign in with your new password.`,
      html: renderEmailTemplate({
        title: 'Security Notice: Password Updated',
        subtitle: 'Account Credentials Confirmation',
        contentHtml: `
          <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Hello ${escapeHtml(user.name)},</p>
          <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Your Business Craft Guide account password has been updated successfully. All prior active sessions have been invalidated.</p>
          <p style="margin: 0 0 16px; color: #727c75; font-size: 12px; line-height: 1.5;">If you did not perform this change, please contact platform operations immediately.</p>
        `,
        ctaText: 'Sign In to Workspace',
        ctaUrl: `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/login`,
      }),
      metadata: { purpose: 'password_changed' },
    })

    if (adminCodeRequired(user))
      return res.json({
        success: true,
        requiresSignIn: true,
        message: 'Password reset. Sign in with your new password.',
      })
    return res.json({
      success: true,
      message: 'Password reset successfully. You may now sign in with your new password.',
      ...(await startSession(user, req)),
      user: presentUser(user),
    })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/auth/refresh (Rotate Access & Refresh Tokens with Reuse Detection) ─── */
router.post('/refresh', validateBody(refreshTokenSchema), async (req, res, next) => {
  try {
    const { refreshToken } = req.body
    let payload
    try {
      payload = verifyRefreshToken(refreshToken)
    } catch {
      return res.status(401).json({ message: 'Invalid or expired refresh token' })
    }

    const user = await User.findById(payload.id).populate('region')
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists' })
    }

    if (!sessionValid(user, payload)) {
      return res.status(401).json({ message: 'Refresh token has been revoked' })
    }

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')

    const now = new Date()
    await User.updateOne({ _id: user._id }, { $pull: { revokedRefreshTokens: { expiresAt: { $lte: now } } } })

    const rotated = await User.findOneAndUpdate(
      { _id: user._id, 'revokedRefreshTokens.tokenHash': { $ne: tokenHash } },
      {
        $push: {
          revokedRefreshTokens: {
            $each: [
              {
                tokenHash,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                rotatedAt: now,
              },
            ],
            $slice: -500,
          },
        },
      },
      { returnDocument: 'after' }
    )

    if (!rotated) {
      const latest = await User.findById(user._id).select('revokedRefreshTokens')
      const priorRotation = latest?.revokedRefreshTokens?.find((entry) => entry.tokenHash === tokenHash)
      if (priorRotation?.rotatedAt && now.getTime() - priorRotation.rotatedAt.getTime() <= 10_000) {
        return res.status(401).json({ message: 'Refresh token has just been rotated. Use the latest session token.' })
      }
      await User.updateOne(
        { _id: user._id },
        { $inc: { tokenVersion: 1 }, $set: { sessions: [], loginChallenge: null } }
      )
      return res.status(401).json({
        message: 'Refresh token reuse detected. All sessions have been revoked. Please sign in again.',
      })
    }

    const newAccessToken = signAccessToken(user, payload.sid)
    const newRefreshToken = signRefreshToken(user, payload.sid)

    return res.json({
      success: true,
      token: newAccessToken,
      refreshToken: newRefreshToken,
      user: presentUser(user),
    })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/auth/logout (Session Invalidation) ─── */
router.post('/logout', async (req, res, next) => {
  try {
    const { refreshToken } = req.body || {}
    if (refreshToken) {
      try {
        const payload = verifyRefreshToken(refreshToken)
        const user = await User.findById(payload.id)
        if (user) {
          if (payload.sid) await User.updateOne({ _id: user._id }, { $pull: { sessions: { sid: payload.sid } } })
          const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
          const now = new Date()
          await User.updateOne({ _id: user._id }, { $pull: { revokedRefreshTokens: { expiresAt: { $lte: now } } } })
          await User.findOneAndUpdate(
            { _id: user._id, 'revokedRefreshTokens.tokenHash': { $ne: tokenHash } },
            {
              $push: {
                revokedRefreshTokens: {
                  $each: [
                    {
                      tokenHash,
                      expiresAt: new Date((payload.exp || Date.now() / 1000 + 7 * 86400) * 1000),
                    },
                  ],
                  $slice: -500,
                },
              },
            }
          )
        }
      } catch {
        // Token already invalid or expired, ignore
      }
    }
    return res.json({ success: true, message: 'Signed out successfully' })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/auth/logout-all (Revoke All Active Sessions Across Devices) ─── */
router.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { tokenVersion: 1 }, $set: { revokedRefreshTokens: [], sessions: [], loginChallenge: null } },
      { returnDocument: 'after' }
    )
    if (!user) return res.status(404).json({ message: 'User not found' })
    return res.json({ success: true, message: 'All active sessions revoked across devices' })
  } catch (error) {
    next(error)
  }
})

/* ─── GET /api/auth/me ─── */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    await req.user.populate('region')
    res.json({ user: presentUser(req.user) })
  } catch (error) {
    next(error)
  }
})

googleRoutes(router, { strictLoginLimiter, requestAdminCode, recordSignIn })

export default router

import { pageNumber } from '../middleware/requestPolicy.js'
import crypto from 'crypto'
import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import { Studio, Survey, Reminder } from '../models/Studio.js'
import { Router } from 'express'
import { User, presentUser } from '../models/User.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { UserTask } from '../models/UserTask.js'
import { Booking } from '../models/Booking.js'
import { GrantApplication } from '../models/GrantApplication.js'
import { NotificationLog } from '../models/NotificationLog.js'
import { CapexModel } from '../models/CapexModel.js'
import { MentorProfile } from '../models/MentorProfile.js'
import { AdvisorUsage } from '../models/AdvisorUsage.js'
import { Review } from '../models/Review.js'
import { Outreach } from '../models/Outreach.js'
import { AuditLog } from '../models/AuditLog.js'
import { requireAuth, requireRole, startSession } from '../middleware/auth.js'
import { sendEmail, renderAuthCodeEmail, renderEmailTemplate, isEmailConfigured } from '../services/emailService.js'
import { escapeHtml, escapeRegex } from '../utils/escapeHtml.js'
import {
  validateBody,
  validateParams,
  userProfileUpdateSchema,
  userRoleUpdateSchema,
  changePasswordSchema,
  changeEmailSchema,
  verifyChangeEmailSchema,
  idParamSchema,
} from '../middleware/validate.js'
import { logAuditEvent } from '../utils/auditLogger.js'
function allowLocalCode() {
  return (
    !isEmailConfigured() &&
    (process.env.NODE_ENV === 'test' ||
      (process.env.NODE_ENV === 'development' && process.env.EXPOSE_DEV_OTP === 'true'))
  )
}

const router = Router()
const accountDeletionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many account deletion attempts. Please wait 15 minutes.' },
})

/* ─── GET /api/users/me/profile ─── */
router.get('/me/profile', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('region')
    const profile = await BusinessProfile.findOne({ user: req.user._id })
    return res.json({
      user: presentUser(user),
      profile,
    })
  } catch (error) {
    next(error)
  }
})

/* ─── PUT /api/users/me/profile ─── */
router.put('/me/profile', requireAuth, validateBody(userProfileUpdateSchema), async (req, res, next) => {
  try {
    const {
      name,
      businessName,
      industry,
      stage,
      entityType,
      budgetRange,
      timezone,
      teamSize,
      primaryGoal,
      notificationPreferences,
    } = req.body

    if (
      req.user.role === 'member' &&
      ['businessName', 'industry', 'stage', 'entityType', 'budgetRange', 'teamSize', 'primaryGoal'].some((key) =>
        Object.hasOwn(req.body, key)
      )
    )
      return res.status(403).json({ message: 'Activate your founder workspace before editing a business profile.' })
    const user = await User.findById(req.user._id)
    if (typeof name === 'string' && name.trim().length >= 2) {
      user.name = name.trim()
    }
    if (typeof timezone === 'string' && timezone.trim()) {
      user.timezone = timezone.trim()
    }
    if (notificationPreferences && typeof notificationPreferences === 'object') {
      user.notificationPreferences = {
        ...user.notificationPreferences,
        ...notificationPreferences,
      }
    }
    await user.save({ validateBeforeSave: true })

    let profile = null
    if (
      businessName ||
      industry ||
      stage ||
      entityType ||
      budgetRange ||
      teamSize !== undefined ||
      primaryGoal !== undefined
    ) {
      profile = await BusinessProfile.findOneAndUpdate(
        { user: req.user._id },
        {
          ...(typeof businessName === 'string' && businessName.trim() && { businessName: businessName.trim() }),
          ...(industry && { industry }),
          ...(stage && { stage }),
          ...(entityType && { entityType }),
          ...(budgetRange && { budgetRange }),
          ...(teamSize !== undefined && { teamSize }),
          ...(typeof primaryGoal === 'string' && primaryGoal.trim() && { primaryGoal: primaryGoal.trim() }),
        },
        { upsert: true, returnDocument: 'after', runValidators: true }
      )
    } else {
      profile = await BusinessProfile.findOne({ user: req.user._id })
    }

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      user: presentUser(user),
      profile,
    })
  } catch (error) {
    next(error)
  }
})

/* ─── GET /api/users/me/export (Comprehensive Data Export) ─── */
router.get('/me/export', requireAuth, async (req, res, next) => {
  try {
    const [user, profile, tasks, bookings, grantApplications, notifications, capexModels, mentorProfile, givenReviews] =
      await Promise.all([
        User.findById(req.user._id),
        BusinessProfile.findOne({ user: req.user._id }),
        UserTask.find({ user: req.user._id }),
        Booking.find({ founder: req.user._id }).populate('mentor'),
        GrantApplication.find({ user: req.user._id }),
        NotificationLog.find({ user: req.user._id }).select('-htmlMessage -metadata.payload'),
        CapexModel.find({ user: req.user._id }),
        MentorProfile.findOne({ user: req.user._id }),
        Review.find({ founder: req.user._id })
          .select('mentor booking rating comment status createdAt updatedAt')
          .populate('mentor', 'name')
          .sort({ createdAt: -1 }),
      ])

    const exportData = {
      studio: await Studio.findOne({ owner: req.user._id }).select('-invite'),
      surveys: await Survey.find({ owner: req.user._id }),
      reminders: await Reminder.find({ owner: req.user._id }),
      exportedAt: new Date().toISOString(),
      account: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
      businessProfile: profile,
      roadmapTasks: tasks,
      consultations: bookings,
      capexModels,
      grantApplications,
      mentorProfile,
      givenReviews,
      notificationsLog: notifications,
    }

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Content-Disposition', `attachment; filename="business-craft-guide-export-${user._id}.json"`)
    return res.json(exportData)
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/users/me/change-password ─── */
router.post('/me/change-password', requireAuth, validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ message: 'User account not found' })

    const isMatch = await user.checkPassword(currentPassword)
    if (!isMatch) {
      // The bearer session is valid. A 401 would make the client refresh and retry this form.
      return res.status(400).json({ message: 'Current password is incorrect' })
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'New password must be different from your current password' })
    }

    user.password = newPassword
    user.sessions = []
    user.loginChallenge = null
    user.tokenVersion = (user.tokenVersion || 0) + 1
    user.revokedRefreshTokens = []
    await user.save()

    await sendEmail({
      to: user.email,
      userId: user._id,
      type: 'ACCOUNT_NOTICE',
      subject: 'Password Changed — Business Craft Guide',
      text: `Hello ${user.name},\n\nYour account password was updated successfully. All other active sessions have been signed out.\n\nIf you did not perform this change, contact platform security immediately.`,
      html: renderEmailTemplate({
        title: 'Security Alert: Password Changed',
        subtitle: 'Your account password was updated',
        contentHtml: `
          <p style="margin: 0 0 16px; color: #1f2722; font-size: 15px; line-height: 1.6;">Hello <strong>${escapeHtml(user.name)}</strong>,</p>
          <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Your Business Craft Guide password was changed successfully. For your protection, all active sessions on other devices have been signed out.</p>
          <p style="margin: 0 0 16px; color: #64748b; font-size: 13px; line-height: 1.6;">If you did not request this update, contact support immediately at support@businesscraftguide.com.</p>
        `,
      }),
      metadata: { purpose: 'password_change' },
    })

    // The token version change revokes every session, including this one, so hand the
    // caller a fresh pair; otherwise the user is signed out on their next request.
    return res.json({
      success: true,
      message: 'Password updated successfully. Other active sessions have been signed out.',
      ...(await startSession(
        user,
        req,
        Boolean(req.user.sessions?.some((s) => s.sid === req.sessionId && s.adminVerified))
      )),
      user: presentUser(user),
    })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/users/me/change-email ─── */
router.post('/me/change-email', requireAuth, validateBody(changeEmailSchema), async (req, res, next) => {
  try {
    const { newEmail, currentPassword } = req.body
    const normalizedNewEmail = newEmail.toLowerCase().trim()
    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ message: 'User account not found' })

    const isMatch = await user.checkPassword(currentPassword)
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' })
    }

    if (normalizedNewEmail === user.email.toLowerCase()) {
      return res.status(400).json({ message: 'New email address must be different from current email' })
    }

    const collision = await User.findOne({ email: normalizedNewEmail })
    if (collision) {
      return res.status(409).json({ message: 'An account with this email address already exists' })
    }

    const code = crypto.randomInt(100000, 1000000).toString()
    const secretKey = process.env.JWT_SECRET

    user.pendingEmail = normalizedNewEmail
    user.pendingEmailOtp = crypto.createHmac('sha256', secretKey).update(code).digest('hex')
    user.pendingEmailExpires = new Date(Date.now() + 15 * 60 * 1000)
    user.pendingEmailAttempts = 0
    await user.save()

    const delivery = await sendEmail({
      to: normalizedNewEmail,
      userId: user._id,
      type: 'ACCOUNT_NOTICE',
      subject: 'Verify New Email Address — Business Craft Guide',
      text: `Your 6-digit email change verification code is: ${code}\n\nThis code expires in 15 minutes.`,
      html: renderAuthCodeEmail({
        name: user.name,
        code,
        purposeTitle: 'Email Address Update',
        expiryMinutes: 15,
        introText:
          'A request was made to update the email address for your Business Craft Guide account. Enter this 6-digit code to complete the verification:',
      }),
      metadata: { purpose: 'email_change_verification' },
    })

    const isDevWithoutEmail = allowLocalCode()
    if (!delivery.success && !isDevWithoutEmail) {
      return res.status(503).json({ message: 'Verification code could not be delivered to the new email address.' })
    }

    return res.json({
      success: true,
      message: isDevWithoutEmail
        ? `Development verification code: ${code}`
        : 'Verification code sent to your new email address.',
      devCode: isDevWithoutEmail ? code : undefined,
    })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/users/me/verify-change-email ─── */
router.post('/me/verify-change-email', requireAuth, validateBody(verifyChangeEmailSchema), async (req, res, next) => {
  try {
    const { code } = req.body
    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ message: 'User account not found' })

    if (!user.pendingEmail || !user.pendingEmailOtp) {
      return res.status(400).json({ message: 'No pending email change request found' })
    }

    if (user.pendingEmailAttempts >= 5) {
      return res.status(429).json({ message: 'Too many invalid attempts. Request a new verification code.' })
    }

    if (!user.pendingEmailExpires || user.pendingEmailExpires < new Date()) {
      return res.status(400).json({ message: 'Verification code has expired. Request a new verification code.' })
    }

    const computed = crypto
      .createHmac('sha256', process.env.JWT_SECRET)
      .update(String(code).trim().toUpperCase())
      .digest('hex')

    let isMatch = false
    try {
      isMatch = crypto.timingSafeEqual(Buffer.from(computed, 'utf8'), Buffer.from(user.pendingEmailOtp, 'utf8'))
    } catch {
      isMatch = false
    }

    if (!isMatch) {
      const updatedUser = await User.findOneAndUpdate(
        { _id: user._id, $or: [{ pendingEmailAttempts: { $lt: 5 } }, { pendingEmailAttempts: { $exists: false } }] },
        { $inc: { pendingEmailAttempts: 1 } },
        { returnDocument: 'after' }
      )
      if (!updatedUser || updatedUser.pendingEmailAttempts >= 5) {
        await User.updateOne(
          { _id: user._id },
          { $set: { pendingEmail: null, pendingEmailOtp: null, pendingEmailExpires: null } }
        )
        return res.status(429).json({ message: 'Too many invalid attempts. Request a new verification code.' })
      }
      return res.status(400).json({ message: 'Invalid verification code' })
    }

    // Check collision again before final commit
    const collision = await User.findOne({ email: user.pendingEmail, _id: { $ne: user._id } })
    if (collision) {
      return res.status(409).json({ message: 'An account with this email address already exists' })
    }

    const oldEmail = user.email
    const newEmail = user.pendingEmail

    user.email = newEmail
    user.googleSubject = undefined
    user.markModified('googleSubject')
    user.pendingEmail = null
    user.pendingEmailOtp = null
    user.pendingEmailExpires = null
    user.pendingEmailAttempts = 0
    user.sessions = []
    user.loginChallenge = null
    user.tokenVersion = (user.tokenVersion || 0) + 1
    await user.save()

    // Send confirmation to both addresses
    await Promise.allSettled([
      sendEmail({
        to: oldEmail,
        userId: user._id,
        type: 'ACCOUNT_NOTICE',
        subject: 'Primary Email Address Updated — Business Craft Guide',
        text: `Your Business Craft Guide email was updated to ${newEmail}.`,
        html: renderEmailTemplate({
          title: 'Account Email Updated',
          subtitle: 'Your account email was updated',
          contentHtml: `<p style="margin: 0; color: #1f2722; font-size: 14px; line-height: 1.6;">Your account email has been moved to <strong>${escapeHtml(newEmail)}</strong>. If you did not make this change, contact platform security immediately.</p>`,
        }),
      }),
      sendEmail({
        to: newEmail,
        userId: user._id,
        type: 'ACCOUNT_NOTICE',
        subject: 'Primary Email Verified — Business Craft Guide',
        text: `Your Business Craft Guide primary email is now confirmed as ${newEmail}.`,
        html: renderEmailTemplate({
          title: 'Primary Email Confirmed',
          subtitle: 'Your new email is confirmed',
          contentHtml: `<p style="margin: 0; color: #1f2722; font-size: 14px; line-height: 1.6;">Your primary email address is successfully updated to <strong>${escapeHtml(newEmail)}</strong>.</p>`,
        }),
      }),
    ])

    return res.json({
      success: true,
      message: 'Email address updated successfully',
      ...(await startSession(
        user,
        req,
        Boolean(req.user.sessions?.some((s) => s.sid === req.sessionId && s.adminVerified))
      )),
      user: presentUser(user),
    })
  } catch (error) {
    next(error)
  }
})

/* ─── GET /api/users/me/sessions (Active Sessions List) ─── */
router.get('/me/sessions', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const ip = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1'
    const userAgent = req.headers['user-agent'] || 'Modern Web Browser'

    return res.json({
      success: true,
      sessions: (user.sessions || [])
        .filter((s) => s.version === (user.tokenVersion || 0) && s.expiresAt > new Date())
        .reverse()
        .map((s) => ({
          sid: s.sid,
          current: s.sid === req.sessionId,
          createdAt: s.createdAt,
          expiresAt: s.expiresAt,
          userAgent: s.userAgent,
          ip: s.ip,
        })),
      currentSession: {
        ip: typeof ip === 'string' ? ip.split(',')[0].trim() : '127.0.0.1',
        userAgent,
        lastActiveAt: user.lastActiveAt || user.updatedAt,
        tokenVersion: user.tokenVersion || 0,
        createdAt: user.sessions?.find((s) => s.sid === req.sessionId)?.createdAt || user.createdAt,
      },
      revocationHistoryCount: (user.revokedRefreshTokens || []).length,
    })
  } catch (error) {
    next(error)
  }
})

router.delete('/me/sessions/:sid', requireAuth, async (req, res, next) => {
  try {
    const { sid } = req.params
    if (sid === req.sessionId) return res.status(400).json({ message: 'Use Sign out to end this session.' })
    const removed = await User.updateOne({ _id: req.user._id, 'sessions.sid': sid }, { $pull: { sessions: { sid } } })
    if (!removed.modifiedCount) return res.status(404).json({ message: 'That session has already ended.' })
    return res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/users/me/send-deletion-otp (Send Email Code for Passwordless Deletion) ─── */
router.post('/me/send-deletion-otp', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
    if (user.lastDeletionOtpSentAt && Date.now() - user.lastDeletionOtpSentAt.getTime() < 60000) {
      return res.status(429).json({ message: 'Wait 60 seconds before requesting another deletion code.' })
    }
    const code = crypto.randomInt(100000, 1000000).toString()
    const secretKey = process.env.JWT_SECRET

    user.deletionOtp = crypto.createHmac('sha256', secretKey).update(code.toUpperCase()).digest('hex')
    user.deletionOtpExpires = new Date(Date.now() + 15 * 60 * 1000)
    user.deletionOtpAttempts = 0
    user.lastDeletionOtpSentAt = new Date()
    await user.save()

    const delivery = await sendEmail({
      to: user.email,
      userId: user._id,
      type: 'ACCOUNT_NOTICE',
      subject: 'Account Deletion Verification Code — Business Craft Guide',
      text: `Your 6-digit account deletion verification code is: ${code}\n\nWarning: Entering this code will permanently delete your account and all associated data.`,
      html: renderAuthCodeEmail({
        name: user.name,
        code,
        purposeTitle: 'Account Deletion Code',
        expiryMinutes: 15,
        introText:
          'Warning: A request was made to permanently delete your account. Enter this 6-digit verification code to confirm deletion:',
      }),
      metadata: { purpose: 'account_deletion' },
    })

    const isDevWithoutEmail = allowLocalCode()
    if (!delivery.success && !isDevWithoutEmail) {
      return res.status(503).json({ message: 'Deletion code could not be delivered. Please try again later.' })
    }
    return res.json({
      success: true,
      message: isDevWithoutEmail
        ? `Development deletion code: ${code}`
        : 'Deletion verification code sent to your email address.',
      devCode: isDevWithoutEmail ? code : undefined,
    })
  } catch (error) {
    next(error)
  }
})

/* ─── DELETE /api/users/me/account (Data Deletion with Password or Email OTP) ─── */
router.delete('/me/account', requireAuth, accountDeletionLimiter, async (req, res, next) => {
  try {
    const { password, code } = req.body
    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ message: 'User account not found' })

    let verified = false

    if (password) {
      if ((user.deletionOtpAttempts || 0) >= 5) {
        return res
          .status(429)
          .json({ message: 'Too many invalid attempts. Request a new deletion code and try again.' })
      }
      verified = await user.checkPassword(password)
      if (!verified) {
        const updatedUser = await User.findOneAndUpdate(
          { _id: user._id, $or: [{ deletionOtpAttempts: { $lt: 5 } }, { deletionOtpAttempts: { $exists: false } }] },
          { $inc: { deletionOtpAttempts: 1 } },
          { returnDocument: 'after' }
        )
        if (!updatedUser || updatedUser.deletionOtpAttempts >= 5) {
          return res
            .status(429)
            .json({ message: 'Too many invalid attempts. Request a new deletion code and try again.' })
        }
      }
    } else if (code) {
      if ((user.deletionOtpAttempts || 0) >= 5) {
        return res.status(429).json({ message: 'Too many invalid codes. Request a new deletion code and try again.' })
      }
      if (user.deletionOtpExpires && user.deletionOtpExpires > new Date()) {
        const computed = crypto
          .createHmac('sha256', process.env.JWT_SECRET)
          .update(String(code).trim().toUpperCase())
          .digest('hex')
        try {
          verified = crypto.timingSafeEqual(Buffer.from(computed, 'utf8'), Buffer.from(user.deletionOtp || '', 'utf8'))
        } catch {
          verified = false
        }
      }
      if (!verified) {
        user.deletionOtpAttempts = (user.deletionOtpAttempts || 0) + 1
        await user.save()
      }
    }

    if (!verified) {
      return res.status(400).json({
        message: 'Invalid password or verification code. Account deletion aborted.',
      })
    }

    // Protect last administrator
    if (user.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' })
      if (adminCount <= 1) {
        return res.status(400).json({ message: 'Cannot delete the sole administrator account of the platform.' })
      }
    }

    const userId = user._id
    const now = new Date()

    // An account can have obligations on either side of a consultation.
    const mentorIds = await MentorProfile.distinct('_id', { user: userId })
    const participants = [{ founder: userId }]
    if (mentorIds.length) participants.push({ mentor: { $in: mentorIds } })
    const upcomingPaid = await Booking.countDocuments({
      $or: participants,
      paymentStatus: 'CONFIRMED',
      scheduledStartUtc: { $gte: now },
      status: { $nin: ['CANCELLED', 'COMPLETED', 'DECLINED'] },
    })
    if (upcomingPaid > 0) {
      return res.status(409).json({
        message: `You have ${upcomingPaid} upcoming paid session(s). Cancel and obtain refunds before deleting your account.`,
      })
    }

    // Block deletion if any open refund requests
    const openRefunds = await Booking.countDocuments({
      $or: participants,
      refundStatus: { $in: ['REQUESTED', 'PROCESSING'] },
    })
    if (openRefunds > 0) {
      return res.status(409).json({
        message:
          'You have open refund request(s) in progress. Wait for them to be resolved before deleting your account.',
      })
    }

    if (mentorIds.length) {
      const outstandingSession = await Booking.exists({
        mentor: { $in: mentorIds },
        $or: [
          { paymentStatus: 'PENDING_PAYMENT', paymentExpiresAt: { $gt: now } },
          { paymentStatus: 'CONFIRMED', status: { $in: ['REQUESTED', 'CONFIRMED'] } },
          { status: 'COMPLETED', payoutStatus: { $in: ['PENDING', 'PROCESSING', 'FAILED'] } },
        ],
      })
      if (outstandingSession) {
        return res.status(409).json({
          message: 'Resolve pending reservations, consultations and mentor payouts before deleting your account.',
        })
      }
    }

    // All writes share the transaction where supported. Keep standalone cleanup
    // idempotent, with the account last so an interrupted request can be retried.
    const cleanupAccount = async (session = null) => {
      const options = session ? { session } : {}
      await Studio.deleteMany({ owner: userId }, options)
      await Studio.updateMany(
        { 'members.user': userId },
        { $pull: { members: { user: userId } }, $inc: { __v: 1 } },
        options
      )
      await Survey.deleteMany({ owner: userId }, options)
      await Reminder.deleteMany({ owner: userId }, options)
      await UserTask.deleteMany({ user: userId }, options)
      await BusinessProfile.deleteMany({ user: userId }, options)
      await GrantApplication.deleteMany({ user: userId }, options)
      await NotificationLog.deleteMany({ user: userId }, options)
      await AdvisorUsage.deleteMany({ identifier: String(userId), isAnonymous: false }, options)
      await CapexModel.deleteMany({ user: userId }, options)
      await Review.updateMany({ founder: userId }, { $set: { founderName: 'Deleted account' } }, options)
      // Embedded reviews predate the current MentorProfile schema.
      await MentorProfile.collection.updateMany(
        { 'reviews.founder': userId },
        { $pull: { reviews: { founder: userId } } },
        options
      )
      if (mentorIds.length) {
        // Anonymize mentor-side bookings (do not delete payment records)
        await Booking.updateMany(
          { mentor: { $in: mentorIds } },
          { $set: { mentor: null, meetingUrl: '', meetingHostUrl: '', meetingPasscode: '', slotKeys: [] } },
          options
        )
      }
      // Anonymize outreach events (do not delete)
      await Outreach.updateMany({ consultant: userId }, { $set: { consultant: null, notes: '' } }, options)
      await MentorProfile.deleteMany({ user: userId }, options)
      await Booking.updateMany(
        { founder: userId },
        {
          $set: {
            'sprintBrief.businessName': 'Deleted account',
            'sprintBrief.keyHighlights': [],
            'sprintBrief.sprintAnswersSummary': {},
            notes: '',
          },
        },
        options
      )
      await User.findByIdAndDelete(userId, options)
    }

    // Detect standalone MongoDB before writing. Drivers can wrap transaction
    // errors as retryable-write failures, and a failed transaction must not be replayed unprotected.
    const hello = await mongoose.connection.db.command({ hello: 1 })
    if (hello.setName || hello.msg === 'isdbgrid' || hello.serviceId) {
      await mongoose.connection.transaction(cleanupAccount)
    } else {
      await cleanupAccount()
    }

    await logAuditEvent({
      action: 'ACCOUNT_DELETED',
      actor: userId,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'User',
      targetId: userId,
      req,
      metadata: { email: user.email, role: user.role },
    })

    return res.json({
      success: true,
      message: 'Account deleted. Saved reviews now display “Deleted account”.',
    })
  } catch (error) {
    next(error)
  }
})

/* ─── ADMIN ONLY ENDPOINTS ─── */
router.get('/admin/audit-logs', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const limit = pageNumber(req.query.limit, 50, 200)
    const page = pageNumber(req.query.page, 1)
    const skip = (page - 1) * limit

    const queryFilter = {}
    if (req.query.action && typeof req.query.action === 'string' && req.query.action.trim()) {
      // Exact match on a plain string only (query objects such as action[$ne]= are ignored)
      queryFilter.action = req.query.action.trim()
    }
    if (req.query.actor && typeof req.query.actor === 'string' && req.query.actor.trim()) {
      queryFilter.actorEmail = { $regex: escapeRegex(req.query.actor.trim().slice(0, 200)), $options: 'i' }
    }
    if (req.query.target && typeof req.query.target === 'string' && req.query.target.trim()) {
      const targetTerm = req.query.target.trim().slice(0, 200)
      queryFilter.$or = [{ targetType: { $regex: escapeRegex(targetTerm), $options: 'i' } }, { targetId: targetTerm }]
    }
    if (req.query.startDate || req.query.endDate) {
      const start = req.query.startDate ? new Date(String(req.query.startDate)) : null
      const end = req.query.endDate ? new Date(String(req.query.endDate)) : null
      if ((start && !Number.isFinite(start.getTime())) || (end && !Number.isFinite(end.getTime()))) {
        return res.status(400).json({ message: 'startDate and endDate must be valid dates (YYYY-MM-DD).' })
      }
      queryFilter.createdAt = {}
      if (start) {
        queryFilter.createdAt.$gte = start
      }
      if (end) {
        end.setUTCHours(23, 59, 59, 999)
        queryFilter.createdAt.$lte = end
      }
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(queryFilter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(queryFilter),
    ])

    res.json({
      auditLogs: logs.map((log) => ({
        id: log._id,
        action: log.action,
        actor: log.actor,
        actorEmail: log.actorEmail,
        actorRole: log.actorRole,
        targetType: log.targetType,
        targetId: log.targetId,
        metadata: log.metadata,
        ip: log.ip,
        createdAt: log.createdAt,
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    })
  } catch (error) {
    next(error)
  }
})

function adminAccount(user) {
  return {
    ...presentUser(user),
    lastLoginAt: user.lastLoginAt || null,
    lastLoginRole: user.lastLoginRole || null,
    lastActiveAt: user.lastActiveAt || null,
  }
}

router.post('/me/become-founder', requireAuth, requireRole('member'), async (req, res, next) => {
  try {
    const user = await User.findOneAndUpdate(
      { _id: req.user._id, role: 'member' },
      { $set: { role: 'founder' } },
      { returnDocument: 'after' }
    ).populate('region')
    if (!user) return res.status(409).json({ message: 'Your account changed. Please refresh.' })
    await logAuditEvent({ action: 'FOUNDER_ACTIVATED', req, targetType: 'User', targetId: user._id })
    res.json({ user: presentUser(user) })
  } catch (error) {
    next(error)
  }
})

router.get('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const users = await User.find().populate('region').sort({ createdAt: -1 })
    res.json({ users: users.map(adminAccount) })
  } catch (error) {
    next(error)
  }
})

router.patch(
  '/:id/role',
  requireAuth,
  requireRole('admin'),
  validateParams(idParamSchema),
  validateBody(userRoleUpdateSchema),
  async (req, res, next) => {
    try {
      const role = req.body.role
      if (String(req.user._id) === req.params.id && role !== 'admin') {
        return res.status(400).json({ message: 'Keep at least your own administrator role' })
      }
      const user = await User.findById(req.params.id).populate('region')
      if (!user) return res.status(404).json({ message: 'User not found' })
      const previousRole = user.role
      if (role !== previousRole && role === 'mentor')
        return res
          .status(409)
          .json({ message: 'Approve a mentor application in Mentor Approvals to grant mentor access.' })
      if (
        role !== previousRole &&
        ['mentor', 'consultant'].includes(previousRole) &&
        (await MentorProfile.exists({ user: user._id, isVerified: true }))
      )
        return res
          .status(409)
          .json({ message: 'Revoke mentor verification in Mentor Approvals before changing this role.' })
      if (previousRole !== role && [previousRole, role].includes('admin')) {
        user.sessions = []
        user.loginChallenge = null
        user.tokenVersion = (user.tokenVersion || 0) + 1
      }
      user.role = role
      await user.save()

      await logAuditEvent({
        action: 'ADMIN_ROLE_CHANGED',
        actor: req.user._id,
        targetType: 'User',
        targetId: user._id,
        req,
        metadata: { previousRole, newRole: role, targetEmail: user.email },
      })

      res.json({ user: adminAccount(user) })
    } catch (error) {
      next(error)
    }
  }
)

export default router

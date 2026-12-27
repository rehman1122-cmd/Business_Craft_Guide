import { pageNumber } from '../middleware/requestPolicy.js'
import express, { Router } from 'express'
import crypto from 'crypto'
import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, mentorBookingSchema, mentorOnboardSchema } from '../middleware/validate.js'
import { logAuditEvent } from '../utils/auditLogger.js'
import { MentorProfile } from '../models/MentorProfile.js'
import { Booking } from '../models/Booking.js'
import { Review } from '../models/Review.js'
import { User } from '../models/User.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { UserTask } from '../models/UserTask.js'
import { sendEmail, renderEmailTemplate } from '../services/emailService.js'
import { createJazzCashCheckout, isJazzCashConfigured, verifyJazzCashSignature } from '../services/jazzCashService.js'
import { createZoomMeeting, isZoomConfigured } from '../services/zoomService.js'
import { escapeHtml } from '../utils/escapeHtml.js'
import { escapeIcsText, foldIcsLine } from '../utils/escapeIcs.js'
import { validateBookingStatusTransition } from '../utils/bookingStatusTransition.js'
import { logger } from '../config/logger.js'

const router = Router()

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many booking attempts. Please wait 15 minutes before submitting new reservations.' },
})

const paymentCallbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many payment callback requests.',
})

function isValidAvailability(value) {
  const days = new Set(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  return (
    Array.isArray(value) &&
    value.length <= 28 &&
    value.every((slot) => {
      if (!slot) return false
      const day = slot.weekday || slot.dayOfWeek
      if (!days.has(day)) return false

      // Structured format with startTime & endTime
      if (slot.startTime && slot.endTime) {
        const matchStart = String(slot.startTime).match(/^([01]\d|2[0-3]):([0-5]\d)$/)
        const matchEnd = String(slot.endTime).match(/^([01]\d|2[0-3]):([0-5]\d)$/)
        if (!matchStart || !matchEnd) return false
        const start = Number(matchStart[1]) * 60 + Number(matchStart[2])
        const end = Number(matchEnd[1]) * 60 + Number(matchEnd[2])
        return end > start
      }

      // String format with timeSlot
      const match = String(slot.timeSlot || '').match(
        /^([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)(?:\s*UTC)?$/i
      )
      if (!match) return false
      const start = Number(match[1]) * 60 + Number(match[2])
      const end = Number(match[3]) * 60 + Number(match[4])
      return end > start
    })
  )
}

export async function expireUnpaidBookings() {
  const cutoff = new Date()
  const result = await Booking.updateMany(
    {
      paymentStatus: 'PENDING_PAYMENT',
      paymentExpiresAt: { $lte: cutoff },
      slotKeys: { $ne: [] },
    },
    {
      $set: {
        paymentStatus: 'CANCELLED',
        status: 'CANCELLED',
        slotKeys: [],
      },
    }
  )
  return result.modifiedCount
}

export function getZonedParts(date, timeZone = 'Asia/Karachi') {
  const tz = timeZone || 'Asia/Karachi'
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'long',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  })
  const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]))
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: parts.weekday,
    hour: Number(parts.hour) === 24 ? 0 : Number(parts.hour),
    minute: Number(parts.minute),
  }
}

export function getUtcDateFromZoned(year, month, day, hour, minute, timeZone = 'Asia/Karachi') {
  const tz = timeZone || 'Asia/Karachi'
  let guessUtc = new Date(Date.UTC(year, month - 1, day, hour, minute))
  for (let i = 0; i < 3; i++) {
    const zoned = getZonedParts(guessUtc, tz)
    const zonedAsUtc = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute)
    const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute)
    const diff = targetAsUtc - zonedAsUtc
    if (diff === 0) break
    guessUtc = new Date(guessUtc.getTime() + diff)
  }
  return guessUtc
}

export async function generateMentorUtcSlots(mentorId, daysAhead = 14, durationMins = 45) {
  const mentor = await MentorProfile.findById(mentorId)
  if (!mentor || !mentor.isVerified) return []

  const tz = mentor.timezone || 'Asia/Karachi'
  const now = new Date()
  const minLeadTime = new Date(now.getTime() + 60 * 60 * 1000)
  const maxDate = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000)

  await expireUnpaidBookings()

  const existingBookings = await Booking.find({
    mentor: mentor._id,
    paymentStatus: { $in: ['PENDING_PAYMENT', 'CONFIRMED'] },
    scheduledStartUtc: { $gte: now, $lte: maxDate },
  }).select('scheduledStartUtc durationMins slotKeys paymentStatus paymentExpiresAt')

  const availableSlots = []

  for (let dayOffset = 0; dayOffset <= daysAhead; dayOffset++) {
    const checkInstant = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000)
    const zoned = getZonedParts(checkInstant, tz)
    const dayName = zoned.weekday

    const matchingSlots = (mentor.availability || []).filter((s) => (s.weekday || s.dayOfWeek) === dayName)

    for (const slot of matchingSlots) {
      let fromHour = 0
      let fromMin = 0
      let toHour = 0
      let toMin = 0

      if (slot.startTime && slot.endTime) {
        const [sh, sm] = slot.startTime.split(':').map(Number)
        const [eh, em] = slot.endTime.split(':').map(Number)
        fromHour = sh
        fromMin = sm
        toHour = eh
        toMin = em
      } else if (slot.timeSlot) {
        const m = slot.timeSlot.match(/^([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)/)
        if (m) {
          fromHour = Number(m[1])
          fromMin = Number(m[2])
          toHour = Number(m[3])
          toMin = Number(m[4])
        }
      }

      const windowStartMin = fromHour * 60 + fromMin
      const windowEndMin = toHour * 60 + toMin

      for (let m = windowStartMin; m + durationMins <= windowEndMin; m += 30) {
        const slotStart = getUtcDateFromZoned(zoned.year, zoned.month, zoned.day, Math.floor(m / 60), m % 60, tz)
        const slotEnd = new Date(slotStart.getTime() + durationMins * 60 * 1000)

        if (slotStart <= minLeadTime) continue

        const hasOverlap = existingBookings.some((b) => {
          const stillHeld = b.paymentStatus === 'CONFIRMED' || (b.paymentExpiresAt && b.paymentExpiresAt > now)
          if (!stillHeld) return false
          const bStart = b.scheduledStartUtc
          const bEnd = new Date(b.scheduledStartUtc.getTime() + b.durationMins * 60 * 1000)
          return bStart < slotEnd && bEnd > slotStart
        })

        if (!hasOverlap) {
          const slotZoned = getZonedParts(slotStart, tz)
          const timeDisplay = `${String(slotZoned.hour).padStart(2, '0')}:${String(slotZoned.minute).padStart(2, '0')}`
          availableSlots.push({
            startUtc: slotStart.toISOString(),
            endUtc: slotEnd.toISOString(),
            durationMins,
            timezone: tz,
            display: `${dayName}, ${slotZoned.day} ${checkInstant.toLocaleDateString('en-GB', { month: 'short', timeZone: tz })} at ${timeDisplay} (${tz})`,
          })
        }
      }
    }
  }

  return availableSlots
}

export async function sendPreCallBrief(bookingId) {
  const booking = await Booking.findById(bookingId)
    .populate('founder', 'name email')
    .populate({
      path: 'mentor',
      populate: { path: 'user', select: 'name email' },
    })

  if (!booking) {
    const error = new Error('Booking not found')
    error.status = 404
    throw error
  }

  if (booking.paymentStatus !== 'CONFIRMED' && booking.status !== 'CONFIRMED') {
    return { success: false, reason: 'Booking is not confirmed or paid' }
  }

  if (!booking.shareSprintBriefConsent) {
    return { success: false, reason: 'Founder did not consent to share pre-call brief' }
  }

  if (booking.briefEmailedAt) {
    return { success: false, reason: 'Pre-call brief has already been dispatched' }
  }

  const mentorEmail = booking.mentor?.user?.email
  if (!mentorEmail) {
    // Log and skip — no hardcoded fallback
    logger.warn(`[mentors] send-brief skipped for booking ${booking._id}: mentor has no email address`)
    return { success: false, reason: 'Mentor has no email address on file' }
  }

  const mentorName = escapeHtml(booking.mentor?.name || 'Mentor')
  const founderName = escapeHtml(booking.founder?.name || 'Founder')
  const businessName = escapeHtml(booking.sprintBrief?.businessName || 'Venture')
  const industry = escapeHtml(booking.sprintBrief?.industry || 'N/A')
  const stage = escapeHtml(booking.sprintBrief?.stage || 'Validation')
  const safeHighlights = (booking.sprintBrief?.keyHighlights || []).map((h) => escapeHtml(h))
  const safeMeetingUrl = (() => {
    try {
      const u = new URL(booking.meetingUrl || 'https://zoom.us')
      if (!['http:', 'https:'].includes(u.protocol)) return '#'
      return u.href
    } catch {
      return '#'
    }
  })()

  const scheduledDate = new Date(booking.scheduledStartUtc).toUTCString()

  const briefText = `PRE-CALL FOUNDER BRIEF (24 Hours Prior to Advisory Session)
Mentor: ${booking.mentor?.name || 'Mentor'}
Founder: ${booking.founder?.name || 'Founder'} (${booking.founder?.email || ''})
Venture: ${booking.sprintBrief?.businessName || 'Venture'}
Sector: ${booking.sprintBrief?.industry || 'N/A'} | Stage: ${booking.sprintBrief?.stage || 'Validation'}
Session Time: ${scheduledDate}
Meeting Link: ${safeMeetingUrl}

Key Highlights:
${(booking.sprintBrief?.keyHighlights || []).map((h) => `  - ${h}`).join('\n')}

Founder Completed Sprint Answers:
${JSON.stringify(booking.sprintBrief?.sprintAnswersSummary || {}, null, 2)}

Founder Consent: Confirmed by founder upon booking reservation.`

  const briefHtml = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
    <div style="border-bottom: 2px solid #0c3b2e; padding-bottom: 12px; margin-bottom: 20px;">
      <span style="font-size: 11px; font-weight: 700; color: #266041; text-transform: uppercase;">Business Craft Guide - Pre-Call Intelligence</span>
      <h2 style="color: #0c3b2e; margin: 6px 0 0 0;">24-Hour Founder Consultation Brief</h2>
    </div>
    <p>Dear <strong>${mentorName}</strong>,</p>
    <p>Founder <strong>${founderName}</strong> has reserved a ${booking.durationMins}-minute advisory consultation scheduled for <strong>${escapeHtml(scheduledDate)}</strong>.</p>
    <div style="background: #f8fafc; border-left: 4px solid #0c3b2e; padding: 14px; margin: 18px 0; border-radius: 4px;">
      <h3 style="margin: 0 0 8px 0; font-size: 14px; color: #0c3b2e;">Venture: ${businessName}</h3>
      <p style="margin: 4px 0; font-size: 13px;"><strong>Industry:</strong> ${industry} | <strong>Stage:</strong> ${stage}</p>
      <p style="margin: 4px 0; font-size: 13px;"><strong>Zoom Meeting:</strong> <a href="${safeMeetingUrl}" style="color: #0c3b2e;">${escapeHtml(safeMeetingUrl)}</a></p>
    </div>
    <h4 style="color: #0c3b2e; margin-top: 16px;">Verified Sprint Highlights:</h4>
    <ul>
      ${safeHighlights.map((h) => `<li style="font-size: 13px; margin-bottom: 4px;">${h}</li>`).join('')}
    </ul>
    <p style="font-size: 11px; color: #64748b; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
      This brief was generated and dispatched with explicit founder consent in accordance with platform data privacy policies.
    </p>
  </div>`

  const emailResult = await sendEmail({
    to: mentorEmail,
    userId: booking.mentor?.user?._id || null,
    type: 'SESSION_REMINDER',
    subject: `24-Hour Founder Brief: ${booking.sprintBrief?.businessName || 'Venture'} - Business Craft Guide`,
    text: briefText,
    html: briefHtml,
    idempotencyKey: `pre-call-brief-${booking._id}`,
    metadata: { bookingId: booking._id, mentorId: booking.mentor?._id },
  })

  // Only set briefEmailedAt if email was actually delivered
  if (emailResult && emailResult.success) {
    booking.briefEmailedAt = new Date()
    await booking.save()
  }

  return { success: !!(emailResult && emailResult.success), emailResult }
}

export function bookingWorkflowReady() {
  if (process.env.NODE_ENV === 'test') return true
  try {
    const terms = new URL(process.env.BOOKING_TERMS_URL)
    const client = new URL(process.env.CLIENT_ORIGIN)
    return (
      isJazzCashConfigured() &&
      isZoomConfigured() &&
      process.env.MENTOR_PAYOUTS_MANUAL === 'true' &&
      terms.protocol === 'https:' &&
      terms.hostname !== 'example.com' &&
      client.protocol === 'https:' &&
      !['example.com', 'localhost'].includes(client.hostname)
    )
  } catch {
    return false
  }
}

function makePaymentReference() {
  return `T${new Date()
    .toISOString()
    .replace(/[-:TZ.]/g, '')
    .slice(0, 14)}${crypto.randomInt(100000, 999999)}`
}

function makeSlotKeys(start, durationMins) {
  const keys = []
  const begin = Math.floor(start.getTime() / (15 * 60 * 1000)) * 15 * 60 * 1000
  for (let time = begin; time < start.getTime() + durationMins * 60 * 1000; time += 15 * 60 * 1000) {
    keys.push(new Date(time).toISOString())
  }
  return keys
}

export function slotFitsAvailability(start, durationMins, slots, mentorTimezone = 'Asia/Karachi') {
  const tz = mentorTimezone || 'Asia/Karachi'
  const zoned = getZonedParts(start, tz)
  const weekday = zoned.weekday
  const startMinutes = zoned.hour * 60 + zoned.minute
  const endMinutes = startMinutes + durationMins

  return (slots || []).some((slot) => {
    const slotDay = slot.weekday || slot.dayOfWeek
    if (slotDay !== weekday) return false

    let from
    let to

    if (slot.startTime && slot.endTime) {
      const s = String(slot.startTime).split(':')
      const e = String(slot.endTime).split(':')
      from = Number(s[0]) * 60 + Number(s[1])
      to = Number(e[0]) * 60 + Number(e[1])
    } else {
      const match = String(slot.timeSlot || '').match(/^([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)/)
      if (!match) return false
      from = Number(match[1]) * 60 + Number(match[2])
      to = Number(match[3]) * 60 + Number(match[4])
    }

    return startMinutes >= from && endMinutes <= to
  })
}

async function createMeetingForBooking(booking) {
  booking.meetingProvisioningStatus = 'PENDING'
  await booking.save()
  try {
    const meeting = await createZoomMeeting(booking)
    booking.meetingId = meeting.meetingId
    booking.meetingUrl = meeting.joinUrl
    booking.meetingHostUrl = meeting.hostStartUrl
    booking.meetingPasscode = meeting.passcode
    booking.meetingProvisioningStatus = 'READY'
  } catch (error) {
    logger.error({ err: error }, `[mentors] Zoom meeting provisioning failed for ${booking._id}`)
    booking.meetingProvisioningStatus = 'FAILED'
  }
  await booking.save()
}

/* ─── GET /api/mentors (Verified Mentor Directory) ─── */
router.get('/', async (req, res) => {
  try {
    const domain = typeof req.query.domain === 'string' ? req.query.domain.trim() : null
    const expertise = typeof req.query.expertise === 'string' ? req.query.expertise.trim() : null
    const query = { isVerified: true }

    if (domain && domain !== 'All') {
      query.domain = domain
    }
    if (expertise) {
      query.expertiseTags = expertise
    }

    // Safe projection: never return reviews (they contain founder IDs) or internal fields
    const mentors = await MentorProfile.find(query)
      .select(
        'name title domain bio expertiseTags hourlyRate experience location isVerified avgRating reviewsCount availability timezone'
      )
      .sort({ avgRating: -1, reviewsCount: -1 })

    const bookingEnabled = bookingWorkflowReady()
    return res.json({
      mentors,
      bookingEnabled,
      bookingTermsUrl: bookingEnabled ? process.env.BOOKING_TERMS_URL : '',
      bookingMessage: bookingEnabled
        ? ''
        : 'Booking requires JazzCash, Zoom, published terms, and manual payout operations to be configured.',
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Get error')
    return res.status(500).json({ message: 'Failed to load mentors' })
  }
})

/* ─── GET /api/mentors/:id/slots (Dynamic Available UTC Slots for Search) ─── */
router.get('/:id/slots', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid mentor ID format' })
    }
    const days = Math.min(30, Math.max(1, Number(req.query.days) || 14))
    const duration = [30, 45, 60].includes(Number(req.query.duration)) ? Number(req.query.duration) : 45
    const slots = await generateMentorUtcSlots(id, days, duration)
    return res.json({ slots })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/mentors/bookings/:id/send-brief (Dispatch 24h Pre-call Brief - Admin or Assigned Mentor only) ─── */
router.post('/bookings/:id/send-brief', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid booking ID format' })
    }

    // Ownership check: only admin or the booking's own mentor may dispatch
    const booking = await Booking.findById(id).populate({ path: 'mentor', select: '_id user isVerified' })
    if (!booking) return res.status(404).json({ message: 'Booking not found' })

    const isAdmin = req.user.role === 'admin'
    const isMentor =
      ['mentor', 'consultant'].includes(req.user.role) &&
      booking.mentor?.isVerified &&
      booking.mentor?.user &&
      booking.mentor.user.toString() === req.user._id.toString()
    if (!isAdmin && !isMentor) {
      return res
        .status(403)
        .json({ message: 'Only the session mentor or an administrator can dispatch the pre-call brief.' })
    }

    const result = await sendPreCallBrief(id)
    return res.json({ success: true, result })
  } catch (error) {
    next(error)
  }
})

// Re-review and revocation both suspend access until an administrator approves the profile.
async function restorePreviousRole(mentor) {
  if (!mentor.user) return
  const otherApproved = await MentorProfile.countDocuments({
    user: mentor.user,
    _id: { $ne: mentor._id },
    isVerified: true,
  })
  if (!otherApproved) {
    await User.updateOne({ _id: mentor.user, role: 'mentor' }, { $set: { role: mentor.previousRole || 'founder' } })
  }
}

// Applicants can inspect their own review without access to bookings or meeting details.
router.get('/application', requireAuth, async (req, res, next) => {
  try {
    const profile = await MentorProfile.findOne({ user: req.user._id })
      .select('name title domain bio expertiseTags hourlyRate experience location status rejectionReason isVerified')
      .lean()
    res.json({ profile })
  } catch (error) {
    next(error)
  }
})

/* ─── POST /api/mentors/onboard (Mentor Self-Registration - Requires Admin Approval) ─── */
router.post('/onboard', requireAuth, validateBody(mentorOnboardSchema), async (req, res) => {
  try {
    const { name, title, domain, bio, expertiseTags, hourlyRate, experience, location, availability } = req.body

    const rate = Number(hourlyRate)
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof domain !== 'string' ||
      !domain.trim() ||
      typeof bio !== 'string' ||
      !bio.trim() ||
      !Number.isFinite(rate) ||
      rate <= 0 ||
      rate > 10000000
    ) {
      return res.status(400).json({ message: 'Title, domain, bio, and hourly rate are required' })
    }
    if (availability !== undefined && !isValidAvailability(availability)) {
      return res
        .status(400)
        .json({ message: 'Availability must contain valid weekday slots with start and end times in HH:mm format.' })
    }

    let profile = await MentorProfile.findOne({ user: req.user._id })

    if (profile) {
      // If the mentor is verified, changing core fields triggers re-review
      const wasVerified = profile.isVerified
      const coreFieldChanged =
        (typeof title === 'string' && title.trim() !== profile.title) ||
        (typeof domain === 'string' && domain.trim() !== profile.domain) ||
        (typeof bio === 'string' && bio.trim() !== profile.bio) ||
        (Number.isFinite(rate) && rate !== profile.hourlyRate)

      profile.name = name || req.user.name
      profile.title = title
      profile.domain = domain
      profile.bio = bio
      profile.expertiseTags = Array.isArray(expertiseTags) ? expertiseTags : []
      profile.hourlyRate = rate
      profile.experience = experience || profile.experience
      profile.location = location || profile.location
      if (Array.isArray(availability)) profile.availability = availability

      if (profile.status === 'REJECTED') {
        profile.status = 'PENDING'
        profile.rejectionReason = ''
      }
      if (wasVerified && coreFieldChanged) {
        profile.isVerified = false
        profile.status = 'RE_REVIEW'
      }

      await profile.save()
      if (wasVerified && coreFieldChanged) await restorePreviousRole(profile)
    } else {
      profile = await MentorProfile.create({
        user: req.user._id,
        name: name || req.user.name,
        title,
        domain,
        bio,
        expertiseTags: Array.isArray(expertiseTags) ? expertiseTags : [],
        hourlyRate: rate,
        experience: experience || '5+ years',
        location: location || 'Remote',
        isVerified: false,
        avgRating: 0,
        reviewsCount: 0,
        availability: availability || [],
      })
    }

    return res.json({
      success: true,
      message: 'Mentor profile application submitted. It will become active upon administrator approval.',
      profile,
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Onboarding error')
    return res.status(500).json({ message: 'Failed to complete mentor onboarding' })
  }
})

/* ─── GET /api/mentors/admin/all (Admin Mentor Directory) ─── */
router.get('/admin/all', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const mentors = await MentorProfile.find().populate('user', 'name email role').sort({ createdAt: -1 })
    return res.json({ mentors })
  } catch (err) {
    logger.error({ err }, '[mentors] Admin directory error')
    return res.status(500).json({ message: 'Failed to fetch mentor directory' })
  }
})

/* ─── PATCH /api/mentors/:id/approve (Admin Approval for Mentor Profiles) ─── */
router.patch('/:id/approve', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid mentor profile ID' })
    }

    const mentor = await MentorProfile.findById(req.params.id)
    if (!mentor) {
      return res.status(404).json({ message: 'Mentor profile not found' })
    }

    if (mentor.user) {
      const applicant = await User.findById(mentor.user).select('role')
      if (['member', 'founder', 'sme_owner', 'consultant'].includes(applicant?.role))
        mentor.previousRole = applicant.role
    }
    mentor.isVerified = true
    mentor.status = 'VERIFIED'
    mentor.rejectionReason = ''
    await mentor.save()

    if (mentor.user) {
      // Approval must not downgrade an administrator who also applied as a mentor.
      await User.updateOne(
        { _id: mentor.user, role: { $in: ['founder', 'sme_owner', 'consultant', 'mentor', 'member'] } },
        { $set: { role: 'mentor' } }
      )
    }

    await logAuditEvent({
      action: 'MENTOR_APPROVED',
      targetType: 'MentorProfile',
      targetId: mentor._id,
      req,
      metadata: { mentorName: mentor.name },
    })

    // Notify mentor of approval
    if (mentor.user) {
      const mentorUser = await User.findById(mentor.user).select('email name')
      if (mentorUser?.email) {
        await sendEmail({
          to: mentorUser.email,
          userId: mentorUser._id,
          type: 'ACCOUNT_NOTICE',
          subject: 'Mentor Profile Approved - Business Craft Guide',
          text: `Dear ${mentorUser.name || mentor.name},\n\nYour mentor profile on Business Craft Guide has been reviewed and approved. Your profile is now visible in the advisor directory and founders can book sessions with you.\n\nLog in to your Mentor Workspace to manage your availability and consultations.\n\nBusiness Craft Guide Team`,
          html: renderEmailTemplate({
            title: 'Mentor Application Approved',
            subtitle: 'Welcome to the Advisory Directory',
            contentHtml: `
              <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Dear ${escapeHtml(mentorUser.name || mentor.name)},</p>
              <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Your mentor profile on Business Craft Guide has been reviewed and approved. Your profile is now visible to founders and SMEs across Pakistan.</p>
              <p style="margin: 0 0 16px; color: #556058; font-size: 13px; line-height: 1.6;">You can configure your weekly available consultation windows and review session bookings in your Mentor Workspace.</p>
            `,
            ctaText: 'Open Mentor Workspace',
            ctaUrl: `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/app/mentor`,
          }),
          idempotencyKey: `mentor-approved-${mentor._id}`,
          metadata: { mentorId: mentor._id },
        }).catch((err) => logger.error({ err }, '[mentors] Approval email failed'))
      }
    }

    const populated = await MentorProfile.findById(mentor._id).populate('user', 'name email role')

    return res.json({
      success: true,
      message: 'Mentor profile approved and verified successfully.',
      mentor: populated || mentor,
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Approval error')
    return res.status(500).json({ message: 'Failed to approve mentor' })
  }
})

/* ─── PATCH /api/mentors/:id/reject (Admin Reject or Revoke Verification) ─── */
router.patch('/:id/reject', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid mentor profile ID' })
    }

    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : ''
    if (!reason) {
      return res.status(400).json({ message: 'A rejection reason is required.' })
    }

    const mentor = await MentorProfile.findById(req.params.id)
    if (!mentor) {
      return res.status(404).json({ message: 'Mentor profile not found' })
    }

    const wasVerified = mentor.isVerified
    mentor.isVerified = false
    mentor.status = 'REJECTED'
    mentor.rejectionReason = reason.slice(0, 500)
    await mentor.save()

    await restorePreviousRole(mentor)

    // If was verified (revocation), flag future paid bookings for refund and stop unpaid ones
    if (wasVerified) {
      const now = new Date()
      await Booking.updateMany(
        {
          mentor: mentor._id,
          scheduledStartUtc: { $gt: now },
          paymentStatus: 'CONFIRMED',
          status: { $nin: ['CANCELLED', 'COMPLETED'] },
        },
        {
          $set: {
            refundStatus: 'REQUESTED',
            refundReason: 'Mentor verification revoked by administrator.',
            refundRequestedAt: now,
          },
        }
      )
      await Booking.updateMany(
        {
          mentor: mentor._id,
          scheduledStartUtc: { $gt: now },
          paymentStatus: 'PENDING_PAYMENT',
          status: { $nin: ['CANCELLED'] },
        },
        { $set: { status: 'CANCELLED', paymentStatus: 'CANCELLED', slotKeys: [] } }
      )
    }

    await logAuditEvent({
      action: 'MENTOR_REJECTED',
      targetType: 'MentorProfile',
      targetId: mentor._id,
      req,
      metadata: { mentorName: mentor.name, reason, wasVerified },
    })

    // Notify mentor of rejection
    if (mentor.user) {
      const mentorUser = await User.findById(mentor.user).select('email name')
      if (mentorUser?.email) {
        await sendEmail({
          to: mentorUser.email,
          userId: mentorUser._id,
          type: 'ACCOUNT_NOTICE',
          subject: 'Mentor Profile Decision - Business Craft Guide',
          text: `Dear ${mentorUser.name || mentor.name},\n\nYour mentor profile application on Business Craft Guide has been reviewed. At this time, we are unable to proceed with your profile.\n\nFeedback from our review team:\n${reason}\n\nYou may update your profile and re-apply. If you believe this is an error, contact our support team.\n\nBusiness Craft Guide Team`,
          html: renderEmailTemplate({
            title: 'Mentor Profile Application Update',
            subtitle: 'Application Review Decision',
            contentHtml: `
              <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Dear ${escapeHtml(mentorUser.name || mentor.name)},</p>
              <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Thank you for your application to become a certified mentor on Business Craft Guide. At this time, we are unable to proceed with your listing.</p>
              <div style="margin: 16px 0; background-color: #faf9f6; border-left: 3px solid #8c2828; padding: 12px 16px; border-radius: 4px;">
                <p style="margin: 0 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #8c2828; font-weight: 700;">Reviewer Notes</p>
                <p style="margin: 0; font-size: 13px; color: #1f2722; line-height: 1.5;">${escapeHtml(reason)}</p>
              </div>
              <p style="margin: 16px 0 0; color: #556058; font-size: 13px; line-height: 1.6;">You are welcome to update your credentials and re-submit your profile for verification.</p>
            `,
            ctaText: 'Review Profile Guidelines',
            ctaUrl: `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/app/mentors`,
          }),
          idempotencyKey: `mentor-rejected-${mentor._id}-${Date.now()}`,
          metadata: { mentorId: mentor._id },
        }).catch((err) => logger.error({ err }, '[mentors] Rejection email failed'))
      }
    }

    const populated = await MentorProfile.findById(mentor._id).populate('user', 'name email role')

    return res.json({
      success: true,
      message: 'Mentor profile verification status revoked or rejected.',
      mentor: populated || mentor,
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Reject error')
    return res.status(500).json({ message: 'Failed to revoke/reject mentor profile' })
  }
})

/* ─── POST /api/mentors/book (Initiate Booking & Conflict Prevention) ─── */
router.post('/book', requireAuth, bookingLimiter, validateBody(mentorBookingSchema), async (req, res) => {
  try {
    if (!bookingWorkflowReady())
      return res.status(503).json({
        message:
          'Booking is unavailable until JazzCash, Zoom, published terms, and manual payout operations are configured.',
      })
    const { mentorId, scheduledStartUtc, durationMins, notes, termsAccepted } = req.body
    if (termsAccepted !== true)
      return res
        .status(400)
        .json({ message: 'Accept the published session, cancellation, and refund terms before booking.' })
    if (!mongoose.Types.ObjectId.isValid(mentorId)) return res.status(400).json({ message: 'Choose a valid mentor.' })
    const start = new Date(scheduledStartUtc)
    const duration = Number(durationMins)
    if (
      !Number.isFinite(start.getTime()) ||
      start <= new Date(Date.now() + 15 * 60 * 1000) ||
      ![30, 45, 60].includes(duration) ||
      start.getUTCSeconds() !== 0 ||
      start.getUTCMilliseconds() !== 0 ||
      start.getUTCMinutes() % 15 !== 0
    ) {
      return res
        .status(400)
        .json({ message: 'Choose a valid future session time and a 30, 45, or 60 minute duration.' })
    }
    const mentor = await MentorProfile.findOne({ _id: mentorId, isVerified: true })
    if (!mentor) return res.status(404).json({ message: 'Verified mentor not found.' })
    if (mentor.user && mentor.user.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot book a consultation with yourself.' })
    }
    if (!slotFitsAvailability(start, duration, mentor.availability, mentor.timezone))
      return res.status(400).json({ message: 'The selected time is outside this mentor’s published availability.' })

    // Release expired unpaid holds globally before checking or creating a new reservation.
    await expireUnpaidBookings()

    const end = new Date(start.getTime() + duration * 60 * 1000)
    const earlier = new Date(start.getTime() - 60 * 60 * 1000)
    const overlaps = await Booking.find({
      mentor: mentor._id,
      paymentStatus: { $in: ['PENDING_PAYMENT', 'CONFIRMED'] },
      scheduledStartUtc: { $gte: earlier, $lt: end },
    }).select('scheduledStartUtc durationMins paymentStatus paymentExpiresAt')
    const hasOverlap = overlaps.some((booking) => {
      const stillHeld =
        booking.paymentStatus === 'CONFIRMED' || (booking.paymentExpiresAt && booking.paymentExpiresAt > new Date())
      const existingEnd = new Date(booking.scheduledStartUtc.getTime() + booking.durationMins * 60 * 1000)
      return stillHeld && booking.scheduledStartUtc < end && existingEnd > start
    })
    if (hasOverlap)
      return res
        .status(409)
        .json({ message: 'That session overlaps a reserved or confirmed consultation. Choose another time.' })

    let sprintBrief = { businessName: '', industry: '', stage: '', keyHighlights: [], sprintAnswersSummary: {} }
    const shareConsent = Boolean(req.body.shareSprintBriefConsent)
    if (shareConsent) {
      const [profile, tasks] = await Promise.all([
        BusinessProfile.findOne({ user: req.user._id }),
        UserTask.find({ user: req.user._id, status: 'COMPLETED' }),
      ])
      const sprintSummary = {}
      tasks.forEach((t) => {
        const answers = t.sprintAnswers instanceof Map ? Object.fromEntries(t.sprintAnswers) : t.sprintAnswers || {}
        if (Object.keys(answers).length > 0) {
          sprintSummary[t.title] = answers
        }
      })
      sprintBrief = {
        businessName: profile?.businessName || req.user.name,
        industry: profile?.industry || 'General SME',
        stage: profile?.stage || 'Validation',
        keyHighlights: [
          `Legal Structure: ${profile?.entityType || 'Private Limited'}`,
          `Initial Budget: ${profile?.budgetRange || 'PKR 500k-2M'}`,
          `Team Headcount: ${profile?.teamSize || 1}`,
          `Completed Sprints: ${tasks.length}`,
        ],
        sprintAnswersSummary: sprintSummary,
      }
    }

    const sessionFee = Math.round((Number(mentor.hourlyRate) * duration) / 60)
    if (!Number.isSafeInteger(sessionFee) || sessionFee < 1)
      return res.status(400).json({ message: 'Mentor session pricing is invalid.' })
    const platformFeeAmount = Math.round(sessionFee * 0.15)
    const gross = sessionFee + platformFeeAmount
    const booking = await Booking.create({
      founder: req.user._id,
      mentor: mentor._id,
      scheduledStartUtc: start,
      durationMins: duration,
      paymentExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      paymentStatus: 'PENDING_PAYMENT',
      paymentMethod: 'JAZZCASH',
      status: 'REQUESTED',
      amountPaid: gross,
      platformFeeAmount,
      mentorPayoutAmount: sessionFee,
      slotKeys: makeSlotKeys(start, duration),
      meetingProvisioningStatus: 'NOT_REQUIRED',
      termsAcceptedAt: new Date(),
      termsUrl: process.env.BOOKING_TERMS_URL,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 2000) : '',
      shareSprintBriefConsent: shareConsent,
      sprintBrief,
    })

    await logAuditEvent({
      action: 'BOOKING_CREATED',
      targetType: 'Booking',
      targetId: booking._id,
      req,
      metadata: { mentorId: mentor._id, scheduledStartUtc: start, amountPaid: gross },
    })

    return res.status(201).json({ booking })
  } catch (err) {
    if (err.code === 11000)
      return res.status(409).json({ message: 'That time was just reserved by another founder. Choose another slot.' })
    logger.error({ err }, '[mentors] Booking create error')
    return res.status(500).json({ message: 'Failed to reserve consultation' })
  }
})

/* ─── POST /api/mentors/checkout & /api/mentors/checkout/:id (Secure Payment Verification) ─── */
const handleCheckout = async (req, res) => {
  try {
    if (!bookingWorkflowReady())
      return res
        .status(503)
        .json({ message: 'Checkout is unavailable until the configured providers and payout policy are ready.' })
    const bookingId = req.params.id || req.body.bookingId
    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Valid booking ID is required' })
    }

    const booking = await Booking.findById(bookingId).populate('mentor')
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' })
    }

    // Ownership check: only the founder who created the booking or admin can pay
    if (booking.founder.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized: You can only pay for your own bookings.' })
    }

    if (booking.status === 'CANCELLED' || booking.status === 'DECLINED') {
      return res.status(400).json({ message: 'Cancelled or declined bookings cannot be processed for payment.' })
    }

    if (booking.paymentStatus !== 'PENDING_PAYMENT')
      return res.status(409).json({ message: 'This booking is not awaiting payment.' })

    const now = new Date()
    if (!booking.paymentExpiresAt || booking.paymentExpiresAt <= now) {
      // Payment or rescheduling may have won the race since the booking was loaded.
      const expired = await Booking.updateOne(
        { _id: booking._id, paymentStatus: 'PENDING_PAYMENT', paymentExpiresAt: booking.paymentExpiresAt ?? null },
        { $set: { status: 'CANCELLED', paymentStatus: 'CANCELLED', slotKeys: [] } }
      )
      if (!expired.matchedCount) return res.status(409).json({ message: 'Booking changed. Refresh your sessions.' })
      return res.status(410).json({
        message: 'This booking reservation has expired after 15 minutes. Please reserve a new consultation time.',
      })
    }

    const transactionReference = booking.paymentReference || makePaymentReference()
    const amountMinor = Math.round(booking.amountPaid * 100)
    const checkout = createJazzCashCheckout({ booking, bookingId: booking._id, transactionReference, amountMinor })
    const prepared = await Booking.updateOne(
      {
        _id: booking._id,
        paymentStatus: 'PENDING_PAYMENT',
        paymentExpiresAt: booking.paymentExpiresAt,
        paymentReference: booking.paymentReference || { $in: ['', null] },
      },
      { $set: { paymentReference: transactionReference, paymentAmountMinor: amountMinor } }
    )
    if (!prepared.matchedCount) return res.status(409).json({ message: 'Booking changed. Refresh your sessions.' })
    return res.json({
      checkout,
      booking: { id: booking._id, amountPaid: booking.amountPaid, paymentStatus: booking.paymentStatus },
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Checkout error')
    return res.status(500).json({ message: 'Failed to process payment checkout' })
  }
}

router.post('/checkout', requireAuth, handleCheckout)
router.post('/checkout/:id', requireAuth, handleCheckout)

router.post(
  '/jazzcash/return',
  paymentCallbackLimiter,
  express.urlencoded({ extended: false, limit: '32kb' }),
  async (req, res) => {
    try {
      const callback = req.body || {}
      const bookingId = callback.ppmpf_1
      if (!verifyJazzCashSignature(callback)) return res.status(401).send('Invalid payment signature')
      if (!mongoose.Types.ObjectId.isValid(bookingId)) return res.status(400).send('Invalid payment reference')
      const booking = await Booking.findById(bookingId)
      if (
        !booking ||
        booking.paymentReference !== callback.pp_TxnRefNo ||
        callback.pp_MerchantID !== process.env.JAZZCASH_MERCHANT_ID ||
        callback.pp_TxnCurrency !== 'PKR' ||
        Number(callback.pp_Amount) !== booking.paymentAmountMinor
      ) {
        return res.status(400).send('Payment details did not match the booking')
      }
      let refundRequired = false
      if (callback.pp_ResponseCode === '000') {
        const reference = {
          _id: booking._id,
          paymentReference: callback.pp_TxnRefNo,
          paymentAmountMinor: booking.paymentAmountMinor,
        }
        const payment = {
          paymentStatus: 'CONFIRMED',
          paymentExpiresAt: null,
          paidAt: new Date(),
          transactionId: String(
            callback.pp_RetreivalReferenceNo || callback.pp_RetrievalReferenceNo || callback.pp_TxnRefNo
          ),
        }
        // Decide whether the slot is still held as part of the write, so a
        // cancellation or expiry cannot be reversed by an in-flight callback.
        const paid = await Booking.findOneAndUpdate(
          {
            ...reference,
            paymentStatus: 'PENDING_PAYMENT',
            status: 'REQUESTED',
            paymentExpiresAt: { $gt: payment.paidAt },
            'slotKeys.0': { $exists: true },
          },
          {
            $set: {
              ...payment,
              status: 'CONFIRMED',
              payoutStatus: 'PENDING',
              refundStatus: 'NOT_REQUESTED',
              refundReason: '',
              refundRequestedAt: null,
            },
          },
          { returnDocument: 'after' }
        )
        if (paid) {
          await logAuditEvent({
            action: 'BOOKING_PAID',
            targetType: 'Booking',
            targetId: paid._id,
            metadata: { amountPaid: paid.amountPaid, transactionId: paid.transactionId },
          })
          await createMeetingForBooking(paid)
        } else {
          const latePayment = await Booking.updateOne(
            { ...reference, paymentStatus: { $in: ['PENDING_PAYMENT', 'CANCELLED'] } },
            {
              $set: {
                ...payment,
                status: 'CANCELLED',
                slotKeys: [],
                payoutStatus: 'NOT_DUE',
                refundStatus: 'REQUESTED',
                refundReason: 'Payment was confirmed after the slot expired or was cancelled. Refund required.',
                refundRequestedAt: payment.paidAt,
              },
            }
          )
          if (latePayment.matchedCount) {
            refundRequired = true
          } else {
            // A repeated callback must return the original outcome without creating another meeting.
            const existing = await Booking.findOne({ ...reference, paymentStatus: 'CONFIRMED' })
            if (!existing) return res.status(409).send('Payment reference is no longer payable')
            refundRequired =
              existing.status === 'CANCELLED' || ['REQUESTED', 'PROCESSING'].includes(existing.refundStatus)
          }
        }
      }
      if (
        callback.pp_ResponseCode &&
        !['000', '124', '210'].includes(callback.pp_ResponseCode) &&
        booking.paymentStatus === 'PENDING_PAYMENT'
      ) {
        await Booking.updateOne(
          { _id: booking._id, paymentStatus: 'PENDING_PAYMENT', paymentReference: callback.pp_TxnRefNo },
          { $set: { paymentReference: '', paymentAmountMinor: null } }
        )
      }
      const outcome =
        callback.pp_ResponseCode === '000'
          ? refundRequired
            ? 'refund-required'
            : 'success'
          : ['124', '210'].includes(callback.pp_ResponseCode)
            ? 'pending'
            : 'failed'
      const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173'
      return res.redirect(`${origin}/app/mentors?payment=${outcome}&bookingId=${encodeURIComponent(bookingId)}`)
    } catch (err) {
      logger.error({ err }, '[mentors] JazzCash callback error')
      return res.status(500).send('Unable to process payment response')
    }
  }
)

router.get('/checkout/status/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid booking ID.' })
    const booking = await Booking.findOne({ _id: req.params.id, founder: req.user._id }).select('+meetingPasscode')
    if (!booking) return res.status(404).json({ message: 'Booking not found.' })
    return res.json({ booking })
  } catch (error) {
    next(error)
  }
})

/* ─── GET /api/mentors/bookings/:id/calendar.ics (.ics Download for Confirmed Sessions) ─── */
router.get('/bookings/:id/calendar.ics', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).send('Invalid booking ID format')
    }

    const booking = await Booking.findById(req.params.id)
      .populate('founder', 'name email')
      .populate({ path: 'mentor', populate: { path: 'user', select: 'name email' } })

    if (!booking) return res.status(404).send('Booking not found')

    const isFounder = booking.founder?._id?.toString() === req.user._id.toString()
    const isMentor =
      ['mentor', 'consultant'].includes(req.user.role) &&
      booking.mentor?.isVerified &&
      booking.mentor?.user?._id?.toString() === req.user._id.toString()
    const isAdmin = req.user.role === 'admin'

    if (!isFounder && !isMentor && !isAdmin) {
      return res.status(403).send('Unauthorized to download calendar event for this session')
    }
    if (booking.paymentStatus !== 'CONFIRMED' || booking.status !== 'CONFIRMED') {
      return res.status(409).send('Calendar events are available only for confirmed, paid sessions.')
    }

    const start = new Date(booking.scheduledStartUtc)
    const end = new Date(start.getTime() + (booking.durationMins || 45) * 60 * 1000)
    const formatIcsDate = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'

    const mentorName = escapeIcsText(booking.mentor?.name || 'Mentor')
    const founderName = escapeIcsText(booking.founder?.name || 'Founder')
    const meetingUrl = booking.meetingUrl ? escapeIcsText(booking.meetingUrl) : ''

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Business Craft Guide//Advisory Consultation//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:advisory-${booking._id}@businesscraftguide.com`,
      `DTSTAMP:${formatIcsDate(new Date())}`,
      `DTSTART:${formatIcsDate(start)}`,
      `DTEND:${formatIcsDate(end)}`,
      foldIcsLine(`SUMMARY:Advisory Consultation: ${mentorName} & ${founderName}`),
      foldIcsLine(
        `DESCRIPTION:Strategic SME advisory consultation on Business Craft Guide.${meetingUrl ? `\\nVideo Room: ${meetingUrl}` : ''}`
      ),
      ...(meetingUrl ? [foldIcsLine(`LOCATION:${meetingUrl}`)] : []),
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ]

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="session-${booking._id}.ics"`)
    return res.send(icsLines.join('\r\n'))
  } catch (err) {
    logger.error({ err }, '[mentors] .ics export error')
    return res.status(500).send('Failed to generate calendar file')
  }
})

/* ─── GET /api/mentors/my-bookings ─── */
router.get('/my-bookings', requireAuth, async (req, res) => {
  try {
    const bookings = await Booking.find({ founder: req.user._id })
      .populate('mentor', 'name title domain expertiseTags timezone avgRating')
      .sort({ scheduledStartUtc: -1 })

    return res.json({ bookings })
  } catch (err) {
    logger.error({ err }, '[mentors] My bookings error')
    return res.status(500).json({ message: 'Failed to fetch bookings' })
  }
})

router.get('/workspace/admin/bookings', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const bookings = await Booking.find({ paymentStatus: { $in: ['CONFIRMED', 'REFUNDED'] } })
      .select('+meetingHostUrl +meetingPasscode')
      .populate('founder', 'name email')
      .populate('mentor', 'name title hourlyRate')
      .sort({ createdAt: -1 })
      .limit(200)
    return res.json({ bookings })
  } catch (err) {
    logger.error({ err }, '[mentors] Admin bookings error')
    return res.status(500).json({ message: 'Failed to load payment operations.' })
  }
})

/* ─── GET /api/mentors/workspace/admin/payouts/export (Payout Ledger Export) ─── */
router.get('/workspace/admin/payouts/export', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const bookings = await Booking.find({ paymentStatus: 'CONFIRMED' })
      .populate('founder', 'name email phone')
      .populate({ path: 'mentor', select: 'name hourlyRate user', populate: { path: 'user', select: 'email' } })
      .sort({ scheduledStartUtc: -1 })
      .lean()

    const ledger = bookings.map((b) => {
      const gross = b.amountPaid || 0
      // The booking stores the fee charged at reservation time (15% of the mentor session fee,
      // added on top). Recomputing 15% of the gross amount overstated the fee and broke
      // gross = platform fee + mentor net.
      const mentorNet =
        Number.isFinite(b.mentorPayoutAmount) && b.mentorPayoutAmount > 0
          ? b.mentorPayoutAmount
          : Math.round(gross / 1.15)
      const platformFee =
        Number.isFinite(b.platformFeeAmount) && b.platformFeeAmount > 0 ? b.platformFeeAmount : gross - mentorNet
      return {
        bookingId: b._id,
        scheduledStartUtc: b.scheduledStartUtc,
        sessionStatus: b.status,
        paymentStatus: b.paymentStatus,
        founderName: b.founder?.name || 'Anonymous Founder',
        founderEmail: b.founder?.email || '',
        mentorName: b.mentor?.name || 'Advisor',
        mentorEmail: b.mentor?.user?.email || '',
        grossAmountPkr: gross,
        platformFeePkr: platformFee,
        mentorNetPayoutPkr: mentorNet,
        payoutStatus: b.payoutStatus || 'DUE',
        payoutReference: b.payoutReference || '',
        payoutPaidAt: b.paidOutAt || null,
      }
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Content-Disposition', 'attachment; filename="mentor-payouts-ledger.json"')
    return res.json({
      exportedAt: new Date().toISOString(),
      currency: 'PKR',
      totalRecords: ledger.length,
      totalGrossPkr: ledger.reduce((sum, r) => sum + r.grossAmountPkr, 0),
      totalPlatformFeePkr: ledger.reduce((sum, r) => sum + r.platformFeePkr, 0),
      totalMentorPayoutPkr: ledger.reduce((sum, r) => sum + r.mentorNetPayoutPkr, 0),
      ledger,
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Payout ledger export error')
    return res.status(500).json({ message: 'Failed to export mentor payout ledger.' })
  }
})

/* ─── GET /api/mentors/:id/reviews (Public approved reviews, paginated) ─── */
router.get('/:id/reviews', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid mentor profile ID' })
    }
    const page = pageNumber(req.query.page, 1)
    const limit = pageNumber(req.query.limit, 10, 50)
    const skip = (page - 1) * limit

    const [reviews, total] = await Promise.all([
      Review.find({ mentor: req.params.id, status: 'APPROVED' })
        .select('founder founderName rating comment createdAt')
        .populate('founder', '_id')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments({ mentor: req.params.id, status: 'APPROVED' }),
    ])
    // Older deletions can leave a cached name behind. Never expose the founder ID.
    const publicReviews = reviews.map(({ founder, founderName, ...review }) => ({
      ...review,
      founderName: founder ? founderName : 'Deleted account',
    }))
    return res.json({ reviews: publicReviews, total, page, pages: Math.ceil(total / limit) })
  } catch (err) {
    logger.error({ err }, '[mentors] Reviews get error')
    return res.status(500).json({ message: 'Failed to fetch reviews' })
  }
})

/* ─── POST /api/mentors/:id/reviews (Founder Review - 1 Review per Confirmed Booking) ─── */
router.post('/:id/reviews', requireAuth, async (req, res) => {
  try {
    const { rating, comment, bookingId } = req.body
    const numRating = Number(rating)

    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer from 1 to 5.' })
    }

    const trimmedComment = String(comment || '')
      .trim()
      .slice(0, 1000)

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid mentor profile ID' })
    }

    const mentor = await MentorProfile.findById(req.params.id)
    if (!mentor) {
      return res.status(404).json({ message: 'Mentor not found' })
    }

    // Every reviewer must have a confirmed + completed booking — no admin bypass
    let eligibleBooking
    if (bookingId && !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid booking ID.' })
    }
    if (bookingId) {
      eligibleBooking = await Booking.findOne({
        _id: bookingId,
        founder: req.user._id,
        mentor: mentor._id,
        paymentStatus: 'CONFIRMED',
        status: 'COMPLETED',
      })
    } else {
      const completedBookings = await Booking.find({
        founder: req.user._id,
        mentor: mentor._id,
        paymentStatus: 'CONFIRMED',
        status: 'COMPLETED',
      }).sort({ scheduledStartUtc: -1 })
      for (const completedBooking of completedBookings) {
        const priorReview = await Review.exists({ booking: completedBooking._id, founder: req.user._id })
        if (!priorReview) {
          eligibleBooking = completedBooking
          break
        }
      }
    }

    if (!eligibleBooking) {
      return res.status(403).json({
        message: 'No completed, confirmed session without a review was found for this mentor.',
      })
    }

    // One review per booking
    const existing = await Review.findOne({ booking: eligibleBooking._id, founder: req.user._id })
    if (existing) {
      return res.status(400).json({ message: 'You have already submitted a review for this consultation.' })
    }

    await Review.create({
      booking: eligibleBooking._id,
      founder: req.user._id,
      founderName: req.user.name || 'Founder',
      mentor: mentor._id,
      rating: numRating,
      comment: trimmedComment,
      status: 'APPROVED',
    })

    // Recalculate avgRating from Review collection
    const stats = await Review.aggregate([
      { $match: { mentor: mentor._id, status: 'APPROVED' } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    mentor.avgRating = stats.length ? Number(stats[0].avg.toFixed(1)) : 0
    mentor.reviewsCount = stats.length ? stats[0].count : 0
    await mentor.save()

    return res.json({
      success: true,
      message: 'Review submitted successfully.',
      avgRating: mentor.avgRating,
      reviewsCount: mentor.reviewsCount,
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Review error')
    if (err.code === 11000) {
      return res.status(400).json({ message: 'You have already submitted a review for this consultation.' })
    }
    return res.status(500).json({ message: 'Failed to submit review' })
  }
})

/* ─── PATCH /api/mentors/reviews/:id/status (Admin review moderation) ─── */
router.patch('/reviews/:id/status', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid review ID' })
    }
    const { status } = req.body
    if (!['APPROVED', 'HIDDEN', 'PENDING'].includes(status)) {
      return res.status(400).json({ message: 'Status must be APPROVED, HIDDEN, or PENDING' })
    }

    const review = await Review.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: 'after' })
    if (!review) return res.status(404).json({ message: 'Review not found' })

    // Recalculate mentor rating
    const mentor = await MentorProfile.findById(review.mentor)
    if (mentor) {
      const stats = await Review.aggregate([
        { $match: { mentor: mentor._id, status: 'APPROVED' } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      mentor.avgRating = stats.length ? Number(stats[0].avg.toFixed(1)) : 0
      mentor.reviewsCount = stats.length ? stats[0].count : 0
      await mentor.save()
    }

    return res.json({ success: true, review })
  } catch (err) {
    logger.error({ err }, '[mentors] Review moderation error')
    return res.status(500).json({ message: 'Failed to update review status' })
  }
})

/* ─── MENTOR WORKSPACE: GET /api/mentors/workspace/me ─── */
router.get('/workspace/me', requireAuth, async (req, res) => {
  try {
    const previewId = req.user.role === 'admin' && req.query.mentorId
    if (previewId && !mongoose.Types.ObjectId.isValid(previewId))
      return res.status(400).json({ message: 'Invalid mentor profile ID.' })
    const mentorProfile = previewId
      ? await MentorProfile.findById(previewId)
      : await MentorProfile.findOne({ user: req.user._id })
    if (!mentorProfile && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'An approved mentor profile is required.' })
    }

    if (!mentorProfile) {
      return res.status(404).json({ message: 'No mentor profile found.' })
    }

    if (req.user.role !== 'admin' && (!mentorProfile.isVerified || !['mentor', 'consultant'].includes(req.user.role)))
      return res.status(403).json({ message: 'An approved mentor profile is required.' })
    const consultations = await Booking.find({ mentor: mentorProfile._id })
      .select('+meetingHostUrl +meetingPasscode')
      .populate('founder', 'name email')
      .sort({ scheduledStartUtc: -1 })

    // Only confirmed, non-cancelled, non-declined bookings count toward earnings
    const totalEarnings = consultations
      .filter((b) => b.paymentStatus === 'CONFIRMED' && b.status !== 'CANCELLED' && b.status !== 'DECLINED')
      .reduce((sum, b) => sum + (b.mentorPayoutAmount || Math.round((b.amountPaid || 0) * 0.85)), 0)

    return res.json({
      profile: mentorProfile,
      consultations,
      stats: {
        totalConsultations: consultations.length,
        confirmedCount: consultations.filter(
          (b) => b.paymentStatus === 'CONFIRMED' && b.status !== 'CANCELLED' && b.status !== 'DECLINED'
        ).length,
        totalEarnings,
      },
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Workspace me error')
    return res.status(500).json({ message: 'Failed to fetch mentor workspace profile' })
  }
})

/* ─── MENTOR WORKSPACE: PUT /api/mentors/workspace/availability ─── */
router.put('/workspace/availability', requireAuth, async (req, res) => {
  try {
    const { availability, mentorId } = req.body
    if (!isValidAvailability(availability)) {
      return res.status(400).json({ message: 'Availability must contain valid weekday slots in 24-hour UTC format.' })
    }

    const mentorProfile = await MentorProfile.findOne({ user: req.user._id })
    if (!mentorProfile && req.user.role !== 'admin') {
      return res
        .status(403)
        .json({ message: 'Unauthorized: Only verified mentors can update their availability schedule.' })
    }
    if (
      mentorProfile &&
      (!mentorProfile.isVerified || !['mentor', 'consultant'].includes(req.user.role)) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Availability can be changed after administrator verification.' })
    }

    let targetProfile = mentorProfile
    if (!targetProfile && req.user.role === 'admin') {
      if (!mentorId || !mongoose.Types.ObjectId.isValid(mentorId)) {
        return res.status(400).json({ message: 'Admin must specify a valid mentorId to update availability.' })
      }
      targetProfile = await MentorProfile.findById(mentorId)
      if (!targetProfile) {
        return res.status(404).json({ message: 'Target mentor profile not found.' })
      }
    }

    targetProfile.availability = availability
    await targetProfile.save()

    return res.json({
      success: true,
      message: 'Mentor availability schedule updated successfully',
      availability: targetProfile.availability,
    })
  } catch (err) {
    logger.error({ err }, '[mentors] Update availability error')
    return res.status(500).json({ message: 'Failed to update availability' })
  }
})

/* ─── MENTOR WORKSPACE: PUT /api/mentors/workspace/consultations/:id/status ─── */
router.put('/workspace/consultations/:id/status', requireAuth, async (req, res) => {
  try {
    const { status } = req.body
    const allowedStatuses = ['REQUESTED', 'CONFIRMED', 'COMPLETED', 'DECLINED', 'CANCELLED']

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${allowedStatuses.join(', ')}` })
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid consultation ID format' })
    }

    const booking = await Booking.findById(req.params.id)
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' })
    }

    const mentorProfile = await MentorProfile.findOne({ user: req.user._id })
    const isMentorOwner =
      ['mentor', 'consultant'].includes(req.user.role) &&
      mentorProfile?.isVerified &&
      booking.mentor &&
      booking.mentor.toString() === mentorProfile._id.toString()
    const isFounderOwner = booking.founder.toString() === req.user._id.toString()
    const isAdmin = req.user.role === 'admin'

    // Founders may only request cancellation of their own sessions.
    if (isFounderOwner && status !== 'CANCELLED' && !isAdmin) {
      return res.status(403).json({ message: 'Founders can only cancel bookings.' })
    }

    // Non-owners cannot modify status
    if (!isMentorOwner && !isFounderOwner && !isAdmin) {
      return res.status(403).json({ message: 'You do not have permission to alter this booking.' })
    }

    const transition = validateBookingStatusTransition({
      currentStatus: booking.status,
      nextStatus: status,
      paymentStatus: booking.paymentStatus,
      scheduledStartUtc: booking.scheduledStartUtc,
      refundStatus: booking.refundStatus,
      isAdmin,
    })
    if (!transition.allowed) return res.status(409).json({ message: transition.message })

    if (status === 'CANCELLED' && booking.paymentStatus === 'CONFIRMED') {
      if (booking.refundStatus === 'NOT_REQUESTED' || booking.refundStatus === 'REJECTED') {
        booking.refundStatus = 'REQUESTED'
        booking.refundRequestedAt = new Date()
        booking.refundReason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 1000) : ''
        await booking.save()
      }
      return res.status(202).json({
        success: true,
        message:
          'Cancellation and refund request recorded. An administrator must process the refund with JazzCash and record its reference.',
        booking,
      })
    }
    if (status === 'CONFIRMED' && booking.paymentStatus !== 'CONFIRMED') {
      return res.status(409).json({ message: 'A booking cannot be confirmed before verified payment.' })
    }
    if (isMentorOwner && status === 'REQUESTED' && booking.paymentStatus !== 'PENDING_PAYMENT') {
      return res.status(409).json({ message: 'Only a pending unpaid request can return to requested status.' })
    }
    if (status === 'DECLINED' && booking.paymentStatus === 'CONFIRMED') {
      booking.refundStatus = 'REQUESTED'
      booking.refundRequestedAt = new Date()
      booking.refundReason = 'Mentor declined the paid consultation.'
      await booking.save()
      return res
        .status(202)
        .json({ success: true, message: 'Refund request recorded for administrator processing.', booking })
    }

    booking.status = status
    if (status === 'CANCELLED' || status === 'DECLINED') {
      booking.paymentStatus = 'CANCELLED'
      booking.slotKeys = []
    }
    await booking.save()

    return res.json({ success: true, booking })
  } catch (err) {
    logger.error({ err }, '[mentors] Update consultation status error')
    return res.status(500).json({ message: 'Failed to update consultation status' })
  }
})

router.post('/workspace/consultations/:id/refund', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid consultation ID.' })
    const { action, refundReference } = req.body
    if (!['PROCESSING', 'REFUNDED', 'REJECTED'].includes(action))
      return res.status(400).json({ message: 'Choose PROCESSING, REFUNDED, or REJECTED.' })
    const booking = await Booking.findById(req.params.id)
    if (!booking) return res.status(404).json({ message: 'Booking not found.' })
    if (booking.paymentStatus !== 'CONFIRMED' || booking.refundStatus === 'NOT_REQUESTED')
      return res.status(409).json({ message: 'Only a paid booking with a refund request can be processed.' })
    if (action === 'REFUNDED' && (typeof refundReference !== 'string' || !refundReference.trim()))
      return res
        .status(400)
        .json({ message: 'Record the JazzCash refund transaction reference before confirming refund.' })
    booking.refundStatus = action
    if (action === 'REFUNDED') {
      booking.refundReference = refundReference.trim().slice(0, 120)
      booking.refundedAt = new Date()
      booking.paymentStatus = 'REFUNDED'
      booking.status = 'CANCELLED'
      booking.slotKeys = []
      booking.payoutStatus = 'NOT_DUE'
    }
    await booking.save()

    if (action === 'REFUNDED') {
      await logAuditEvent({
        action: 'BOOKING_REFUNDED',
        targetType: 'Booking',
        targetId: booking._id,
        req,
        metadata: {
          refundReference: booking.refundReference,
          amountPaid: booking.amountPaid,
        },
      })
    }

    return res.json({ success: true, booking })
  } catch (err) {
    logger.error({ err }, '[mentors] Refund workflow error')
    return res.status(500).json({ message: 'Failed to update refund request.' })
  }
})

router.post('/workspace/consultations/:id/payout', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid consultation ID.' })
    const reference = typeof req.body.reference === 'string' ? req.body.reference.trim() : ''
    if (!reference) return res.status(400).json({ message: 'Record the external mentor payout reference.' })
    const booking = await Booking.findById(req.params.id)
    if (!booking) return res.status(404).json({ message: 'Booking not found.' })
    if (
      booking.status !== 'COMPLETED' ||
      booking.paymentStatus !== 'CONFIRMED' ||
      ['REQUESTED', 'PROCESSING', 'REFUNDED'].includes(booking.refundStatus) ||
      booking.payoutStatus === 'PAID'
    ) {
      return res
        .status(409)
        .json({ message: 'A paid session must be completed before its mentor payout can be recorded.' })
    }
    booking.payoutStatus = 'PAID'
    booking.payoutReference = reference.slice(0, 120)
    booking.paidOutAt = new Date()
    await booking.save()

    await logAuditEvent({
      action: 'BOOKING_PAYOUT_RECORDED',
      targetType: 'Booking',
      targetId: booking._id,
      req,
      metadata: {
        payoutReference: booking.payoutReference,
        mentorPayoutAmount: booking.mentorPayoutAmount,
      },
    })

    return res.json({ success: true, booking })
  } catch (err) {
    logger.error({ err }, '[mentors] Payout workflow error')
    return res.status(500).json({ message: 'Failed to record payout.' })
  }
})

router.post('/workspace/consultations/:id/meeting/retry', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid consultation ID.' })
    const booking = await Booking.findById(req.params.id).populate('mentor')
    if (!booking) return res.status(404).json({ message: 'Booking not found.' })
    const isMentorOwner =
      ['mentor', 'consultant'].includes(req.user.role) &&
      booking.mentor?.isVerified &&
      booking.mentor?.user?.toString() === req.user._id.toString()
    if (!isMentorOwner && req.user.role !== 'admin')
      return res.status(403).json({ message: 'Only the session mentor or an admin can provision its meeting.' })
    if (booking.paymentStatus !== 'CONFIRMED')
      return res.status(409).json({ message: 'The meeting can only be provisioned after verified payment.' })
    if (booking.meetingProvisioningStatus === 'READY') return res.json({ success: true, booking })
    await createMeetingForBooking(booking)
    await booking.populate('mentor')
    return res.json({ success: booking.meetingProvisioningStatus === 'READY', booking })
  } catch (err) {
    logger.error({ err }, '[mentors] Meeting retry error')
    return res.status(500).json({ message: 'Failed to provision the meeting.' })
  }
})

/* ─── PATCH /api/mentors/bookings/:id/reschedule (Founder or Admin reschedule unpaid/paid session) ─── */
router.patch('/bookings/:id/reschedule', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid booking ID.' })
    }

    const { scheduledStartUtc, durationMins } = req.body
    const newStart = new Date(scheduledStartUtc)
    const newDuration = Number(durationMins)

    if (!Number.isFinite(newStart.getTime()) || newStart <= new Date(Date.now() + 15 * 60 * 1000)) {
      return res.status(400).json({ message: 'New session time must be at least 15 minutes in the future.' })
    }
    if (![30, 45, 60].includes(newDuration)) {
      return res.status(400).json({ message: 'Duration must be 30, 45, or 60 minutes.' })
    }
    if (newStart.getUTCSeconds() !== 0 || newStart.getUTCMilliseconds() !== 0 || newStart.getUTCMinutes() % 15 !== 0) {
      return res.status(400).json({ message: 'Session time must be on a 15-minute boundary.' })
    }

    // Release expired unpaid holds first, then load the booking so its state is current
    // (loading it before the sweep let an expired, cancelled hold be re-reserved).
    await expireUnpaidBookings()
    const booking = await Booking.findById(req.params.id).populate('mentor')
    if (!booking) return res.status(404).json({ message: 'Booking not found.' })

    const isFounder = booking.founder.toString() === req.user._id.toString()
    const isAdmin = req.user.role === 'admin'

    if (!isFounder && !isAdmin) {
      return res.status(403).json({ message: 'Only the booking founder or an administrator can reschedule.' })
    }

    // Cannot reschedule cancelled/completed sessions or released/refunded payments
    if (
      ['CANCELLED', 'COMPLETED', 'DECLINED'].includes(booking.status) ||
      !['PENDING_PAYMENT', 'CONFIRMED'].includes(booking.paymentStatus)
    ) {
      return res.status(409).json({ message: 'Only active sessions can be rescheduled.' })
    }

    // For paid sessions, only admin can reschedule (founder must cancel and re-book)
    if (booking.paymentStatus === 'CONFIRMED' && newDuration !== booking.durationMins) {
      return res.status(409).json({
        message: 'A paid session duration cannot be changed. Cancel and re-book to change the session length.',
      })
    }
    if (booking.paymentStatus === 'CONFIRMED' && !isAdmin) {
      return res.status(403).json({
        message:
          'Paid sessions can only be rescheduled by an administrator. To change your time, cancel and book a new session.',
      })
    }

    // Verify slot fits mentor availability
    if (
      booking.mentor &&
      !slotFitsAvailability(newStart, newDuration, booking.mentor.availability, booking.mentor.timezone)
    ) {
      return res.status(400).json({ message: "The new time is outside this mentor's published availability." })
    }

    // Check conflicts
    const newEnd = new Date(newStart.getTime() + newDuration * 60 * 1000)
    const conflicts = await Booking.find({
      mentor: booking.mentor?._id,
      _id: { $ne: booking._id },
      paymentStatus: { $in: ['PENDING_PAYMENT', 'CONFIRMED'] },
      scheduledStartUtc: { $gte: new Date(newStart.getTime() - 60 * 60 * 1000), $lt: newEnd },
    }).select('scheduledStartUtc durationMins paymentStatus paymentExpiresAt')

    const hasConflict = conflicts.some((c) => {
      const stillHeld = c.paymentStatus === 'CONFIRMED' || (c.paymentExpiresAt && c.paymentExpiresAt > new Date())
      const cEnd = new Date(c.scheduledStartUtc.getTime() + c.durationMins * 60 * 1000)
      return stillHeld && c.scheduledStartUtc < newEnd && cEnd > newStart
    })

    if (hasConflict) {
      return res.status(409).json({ message: 'The new time overlaps an existing reservation.' })
    }

    booking.scheduledStartUtc = newStart
    booking.durationMins = newDuration
    booking.slotKeys = makeSlotKeys(newStart, newDuration)
    if (booking.paymentStatus === 'PENDING_PAYMENT') {
      booking.paymentExpiresAt = new Date(Date.now() + 15 * 60 * 1000)
      booking.paymentReference = ''
      booking.paymentAmountMinor = null
    }
    // Re-price only unpaid reservations. A paid booking keeps the amounts actually charged,
    // even if the mentor's hourly rate has changed since payment.
    if (booking.paymentStatus === 'PENDING_PAYMENT') {
      const sessionFee = Math.round((Number(booking.mentor?.hourlyRate) * newDuration) / 60)
      if (!Number.isSafeInteger(sessionFee) || sessionFee < 1) {
        return res.status(400).json({ message: 'Mentor session pricing is invalid.' })
      }
      booking.platformFeeAmount = Math.round(sessionFee * 0.15)
      booking.amountPaid = sessionFee + booking.platformFeeAmount
      booking.mentorPayoutAmount = sessionFee
    }
    await booking.save()

    if (booking.paymentStatus === 'CONFIRMED' && (booking.meetingId || booking.meetingUrl)) {
      await createMeetingForBooking(booking)
    }

    await logAuditEvent({
      action: 'BOOKING_RESCHEDULED',
      targetType: 'Booking',
      targetId: booking._id,
      req,
      metadata: { newScheduledStartUtc: newStart, newDurationMins: newDuration },
    })

    return res.json({ success: true, booking })
  } catch (err) {
    logger.error({ err }, '[mentors] Reschedule error')
    if (err.code === 11000) return res.status(409).json({ message: 'That time was just reserved.' })
    return res.status(500).json({ message: 'Failed to reschedule booking.' })
  }
})

export default router

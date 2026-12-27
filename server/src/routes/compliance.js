import { Router } from 'express'
import mongoose from 'mongoose'
import { requireAuth, requireBusinessAccount, requireRole } from '../middleware/auth.js'
import { validateBody, complianceDeadlineSchema } from '../middleware/validate.js'
import { ComplianceDeadline } from '../models/ComplianceDeadline.js'
import { GrantApplication } from '../models/GrantApplication.js'
import { NotificationLog } from '../models/NotificationLog.js'
import { runComplianceScan } from '../workers/complianceWorker.js'
import { triggerImmediateScan } from '../workers/complianceQueue.js'
import { computeDynamicDaysLeft, resolveComplianceDate } from '../utils/complianceDates.js'
import { logger } from '../config/logger.js'

const router = Router()
const GRANT_REVIEW_WINDOW_MS = 90 * 24 * 60 * 60 * 1000

function isGrantReviewCurrent(grant, now = new Date()) {
  const reviewedAt = new Date(grant.lastReviewedAt)
  return Number.isFinite(reviewedAt.getTime()) && now.getTime() - reviewedAt.getTime() <= GRANT_REVIEW_WINDOW_MS
}

function isHttpsUrl(value) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' && Boolean(parsed.hostname)
  } catch {
    return false
  }
}

const grantOpportunities = [
  {
    id: 'pakistan-startup-fund',
    title: 'Pakistan Startup Fund',
    sponsor: 'Ignite National Technology Fund',
    amount: 'US$50,000–US$1,000,000; up to 30% of the investment round',
    deadline: 'Rolling applications; confirm current requirements with Ignite',
    category: 'Technology & SaaS',
    eligibility:
      'Pakistan-incorporated startup (up to 10 years old), active FBR filer, and private investment secured or in advanced stages of securing.',
    status: 'Open',
    featured: true,
    sourceUrl: 'https://ignite.org.pk/pakistan-startup-fund/',
    applyUrl: 'https://ignite.org.pk/pakistan-startup-fund/',
    lastReviewedAt: '2026-11-25',
  },
]

/* ─── GET /api/compliance/deadlines (With Real Dynamic Countdown Calculation) ─── */
router.get('/deadlines', async (req, res) => {
  try {
    const now = new Date()
    const reviewCutoff = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000)
    const rawDeadlines = await ComplianceDeadline.find({
      active: true,
      reviewedAt: { $gte: reviewCutoff },
      sourceUrl: { $ne: '' },
    })

    const deadlines = rawDeadlines
      .map((d) => {
        const resolved = resolveComplianceDate(d.dueDate, now)
        if (!resolved || (resolved.isRecurring && resolved.daysLeft < 0)) return null
        return {
          id: d._id,
          _id: d._id,
          title: d.title,
          agency: d.agency,
          dueDate: d.dueDate,
          nextDueDate: resolved.nextDueDate,
          daysLeft: resolved.daysLeft,
          severity: d.severity,
          desc: d.desc,
          applicability: d.applicability,
          penaltyInfo: d.penaltyInfo,
          reminderDays: d.reminderDays || [30, 14, 3],
          sourceUrl: d.sourceUrl,
          reviewedAt: d.reviewedAt,
        }
      })
      .filter(Boolean)
      .sort((a, b) => a.daysLeft - b.daysLeft)

    return res.json({ deadlines })
  } catch (err) {
    logger.error({ err }, '[compliance] Deadlines error')
    return res.status(500).json({ message: 'Failed to fetch compliance deadlines' })
  }
})

router.get('/deadlines/admin', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const deadlines = await ComplianceDeadline.find().sort({ active: -1, dueDate: 1 })
    return res.json({ deadlines })
  } catch (error) {
    next(error)
  }
})

/* Admin-managed, source-reviewed deadline rules. Unreviewed seed data stays inactive. */
router.post(
  '/deadlines',
  requireAuth,
  requireRole('admin'),
  validateBody(complianceDeadlineSchema),
  async (req, res, next) => {
    try {
      const { title, agency, dueDate, desc, sourceUrl, applicability, applicabilityRules, reminderDays } = req.body
      const cleanTitle = typeof title === 'string' ? title.trim() : ''
      const cleanAgency = typeof agency === 'string' ? agency.trim() : ''
      const cleanDueDate = typeof dueDate === 'string' ? dueDate.trim() : ''
      const cleanDesc = typeof desc === 'string' ? desc.trim() : ''
      const cleanSource = typeof sourceUrl === 'string' ? sourceUrl.trim() : ''
      const parsedDate = resolveComplianceDate(cleanDueDate)
      if (!cleanTitle || !cleanAgency || !cleanDueDate || !cleanDesc || !isHttpsUrl(cleanSource) || !parsedDate) {
        return res
          .status(400)
          .json({ message: 'Title, agency, due date, description, and an HTTPS source URL are required.' })
      }
      if (parsedDate.daysLeft < 0) {
        return res.status(400).json({
          message: parsedDate.isRecurring
            ? 'Recurring deadline cannot have a negative days remaining.'
            : 'A one-time deadline must not be in the past.',
        })
      }
      const days = Array.isArray(reminderDays) ? reminderDays.map(Number) : [30, 14, 3]
      if (!days.length || days.some((day) => !Number.isInteger(day) || day < 1 || day > 365)) {
        return res.status(400).json({ message: 'Reminder days must be whole numbers between 1 and 365.' })
      }
      const deadline = await ComplianceDeadline.create({
        title: cleanTitle,
        agency: cleanAgency,
        dueDate: cleanDueDate,
        daysLeft: 0,
        desc: cleanDesc,
        sourceUrl: cleanSource,
        reviewedAt: new Date(),
        active: true,
        applicability: String(applicability || 'All businesses').trim(),
        applicabilityRules: applicabilityRules || {},
        reminderDays: days,
      })
      return res.status(201).json({ deadline })
    } catch (error) {
      next(error)
    }
  }
)

router.patch('/deadlines/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid deadline ID.' })
    const allowed = [
      'title',
      'agency',
      'dueDate',
      'desc',
      'sourceUrl',
      'applicability',
      'applicabilityRules',
      'reminderDays',
      'active',
    ]
    const update = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)))
    for (const key of ['title', 'agency', 'dueDate', 'desc', 'applicability']) {
      if (update[key] !== undefined && (typeof update[key] !== 'string' || !update[key].trim())) {
        return res.status(400).json({ message: `${key} must be a non-empty string.` })
      }
    }
    if (update.sourceUrl !== undefined && (typeof update.sourceUrl !== 'string' || !isHttpsUrl(update.sourceUrl))) {
      return res.status(400).json({ message: 'Source URL must use HTTPS.' })
    }
    if (update.dueDate !== undefined) {
      const parsedUpdateDate = resolveComplianceDate(update.dueDate)
      if (!parsedUpdateDate) {
        return res.status(400).json({ message: 'Due date must be a valid date or supported recurring deadline.' })
      }
      if (parsedUpdateDate.isRecurring && parsedUpdateDate.daysLeft < 0) {
        return res.status(400).json({ message: 'Recurring deadline cannot have a negative days remaining.' })
      }
    }
    if (update.active !== undefined && typeof update.active !== 'boolean') {
      return res.status(400).json({ message: 'active must be true or false.' })
    }
    if (
      update.reminderDays !== undefined &&
      (!Array.isArray(update.reminderDays) ||
        update.reminderDays.some((day) => !Number.isInteger(Number(day)) || Number(day) < 1 || Number(day) > 365))
    ) {
      return res.status(400).json({ message: 'Reminder days must be whole numbers between 1 and 365.' })
    }
    const deadline = await ComplianceDeadline.findById(req.params.id)
    if (!deadline) return res.status(404).json({ message: 'Deadline not found.' })
    Object.assign(deadline, update)
    if (
      Object.hasOwn(update, 'sourceUrl') ||
      Object.hasOwn(update, 'dueDate') ||
      Object.hasOwn(update, 'applicabilityRules')
    ) {
      deadline.reviewedAt = new Date()
    }
    if (
      deadline.active &&
      (!isHttpsUrl(deadline.sourceUrl || '') ||
        !deadline.reviewedAt ||
        computeDynamicDaysLeft(deadline.dueDate) === null)
    ) {
      return res.status(400).json({ message: 'An active deadline needs a valid due date and reviewed HTTPS source.' })
    }
    await deadline.save()
    return res.json({ deadline })
  } catch (error) {
    next(error)
  }
})

/* ─── GET /api/compliance/grants ─── */
router.get('/grants', async (req, res) => {
  try {
    const now = new Date()
    const grants = grantOpportunities.map((grant) => ({
      ...grant,
      status: isGrantReviewCurrent(grant, now) ? grant.status : 'Review required',
      acceptingApplications: isGrantReviewCurrent(grant, now) && grant.status === 'Open',
    }))
    return res.json({ grants })
  } catch (err) {
    logger.error({ err }, '[compliance] Grants error')
    return res.status(500).json({ message: 'Failed to fetch grants' })
  }
})

/* ─── GET /api/compliance/notifications (User Notification Logs) ─── */
router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const includeSeen = req.query.includeSeen === 'true'
    const filter = { user: req.user._id, ...(includeSeen ? {} : { seenAt: null }) }

    // Never return stored message bodies or retry payloads (they may contain one-time codes).
    const notifications = await NotificationLog.find(filter)
      .select(
        'type subject message status recipientEmail sentAt seenAt createdAt updatedAt metadata.deadlineId metadata.reminderDay metadata.targetDueDate metadata.daysLeft metadata.title metadata.agency metadata.sourceUrl metadata.purpose'
      )
      .sort({ createdAt: -1 })
      .limit(50)
    return res.json({ notifications })
  } catch (err) {
    logger.error({ err }, '[compliance] Notifications error')
    return res.status(500).json({ message: 'Failed to fetch compliance notifications' })
  }
})

/* ─── POST /api/compliance/notifications/mark-seen ─── */
router.post('/notifications/mark-seen', requireAuth, async (req, res) => {
  try {
    const rawIds = req.body?.ids
    let validIds = null

    if (rawIds !== undefined) {
      if (
        !Array.isArray(rawIds) ||
        rawIds.length > 100 ||
        rawIds.some((id) => typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id))
      ) {
        return res.status(400).json({ message: 'Provide an array of valid notification IDs' })
      }
      if (rawIds.length === 0) {
        return res.json({ success: true, seenCount: 0 })
      }
      validIds = rawIds
    }

    const filter = {
      user: req.user._id,
      seenAt: null,
      ...(validIds ? { _id: { $in: validIds } } : {}),
    }

    const result = await NotificationLog.updateMany(filter, { $set: { seenAt: new Date() } })
    const seenCount = result?.modifiedCount ?? result?.nModified ?? 0

    return res.json({ success: true, seenCount })
  } catch (err) {
    logger.error({ err }, '[compliance] Mark notifications seen error')
    return res.status(500).json({ message: 'Failed to mark notifications as seen' })
  }
})

/* ─── POST /api/compliance/worker/run (Protected: Admin Only) ─── */
router.post('/worker/run', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const scanResults = await runComplianceScan()
    if (scanResults.error) {
      return res.status(500).json({ success: false, message: 'Compliance worker reported an error.', scanResults })
    }
    return res.json({
      success: true,
      message: 'Compliance background worker executed successfully',
      scanResults,
    })
  } catch (err) {
    logger.error({ err }, '[compliance] Worker run error')
    return res.status(500).json({ message: 'Failed to execute compliance worker' })
  }
})

/* ─── POST /api/compliance/scan/trigger (Protected: Admin Only — Queue-backed immediate scan) ─── */
router.post('/scan/trigger', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const outcome = await triggerImmediateScan()
    if (outcome.result?.error) {
      return res.status(500).json({ success: false, message: 'Compliance scan reported an error.', ...outcome })
    }
    return res.json({
      success: true,
      message: outcome.queued ? 'Compliance scan queued via Agenda.' : 'Compliance scan executed directly.',
      ...outcome,
    })
  } catch (err) {
    logger.error({ err }, '[compliance] Scan trigger error')
    return res.status(500).json({ message: 'Failed to trigger compliance scan' })
  }
})

/* ─── POST /api/compliance/grants/apply (Live Grant Submission with Validation) ─── */
router.post('/grants/apply', requireAuth, requireBusinessAccount, async (req, res) => {
  try {
    const { grantId, requestedAmount, businessName, pitchSummary, useOfFunds, ntnNumber } = req.body

    const cleanGrantId = String(grantId || '').trim()
    const cleanPitch = typeof pitchSummary === 'string' ? pitchSummary.trim() : ''
    const cleanUseOfFunds = typeof useOfFunds === 'string' ? useOfFunds.trim() : ''

    if (
      !cleanGrantId ||
      cleanPitch.length < 10 ||
      cleanPitch.length > 10000 ||
      cleanUseOfFunds.length < 3 ||
      cleanUseOfFunds.length > 5000
    ) {
      return res.status(400).json({ message: 'Missing required grant application fields' })
    }

    // Verify grant exists in system records
    const grant = grantOpportunities.find((g) => g.id === cleanGrantId)
    if (!grant) {
      return res.status(404).json({ message: 'Grant opportunity not found' })
    }

    // Verify grant is currently accepting applications
    if (!isGrantReviewCurrent(grant) || grant.status !== 'Open') {
      return res
        .status(400)
        .json({ message: 'This grant information needs a fresh official-source review before a draft can be created.' })
    }

    // Duplicate submission prevention
    const existingApplication = await GrantApplication.findOne({
      user: req.user._id,
      grantId: cleanGrantId,
      status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'] },
    })

    if (existingApplication) {
      return res.status(409).json({
        message: 'An application for this opportunity has already been submitted and is being tracked.',
      })
    }

    const existingDraft = await GrantApplication.findOne({ user: req.user._id, grantId: cleanGrantId, status: 'DRAFT' })

    const refNumber = `GRANT-${cleanGrantId.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`
    const verifiedTitle = grant.title
    const verifiedSponsor = grant.sponsor
    const verifiedAmount =
      requestedAmount && String(requestedAmount).trim().length > 0 ? String(requestedAmount).trim() : grant.amount

    const application =
      existingDraft ||
      new GrantApplication({
        user: req.user._id,
        grantId: cleanGrantId,
        grantTitle: verifiedTitle,
        sponsor: verifiedSponsor,
        requestedAmount: verifiedAmount,
        businessName:
          typeof businessName === 'string' ? businessName.trim().slice(0, 160) : req.user.name + "'s Enterprise",
        contactEmail: req.user.email,
        pitchSummary: cleanPitch,
        useOfFunds: cleanUseOfFunds,
        ntnNumber: ntnNumber ? String(ntnNumber).trim() : '',
        status: 'DRAFT',
        referenceNumber: refNumber,
        officialSubmissionUrl: grant.applyUrl,
      })

    if (existingDraft) {
      existingDraft.requestedAmount = verifiedAmount
      existingDraft.businessName =
        typeof businessName === 'string' ? businessName.trim().slice(0, 160) : existingDraft.businessName
      existingDraft.pitchSummary = cleanPitch
      existingDraft.useOfFunds = cleanUseOfFunds
      existingDraft.ntnNumber = ntnNumber ? String(ntnNumber).trim().slice(0, 80) : ''
      existingDraft.officialSubmissionUrl = grant.applyUrl
    }

    await application.save()

    return res.status(201).json({
      success: true,
      message: 'Application details saved as a draft. Submit through the sponsor’s official process.',
      application,
      sourceUrl: grant.applyUrl,
    })
  } catch (err) {
    logger.error({ err }, '[compliance] Grant apply error')
    return res.status(500).json({ message: 'Failed to save grant application draft' })
  }
})

/* ─── GET /api/compliance/grants/my-applications ─── */
router.get('/grants/my-applications', requireAuth, requireBusinessAccount, async (req, res) => {
  try {
    const applications = await GrantApplication.find({ user: req.user._id }).sort({ createdAt: -1 })
    return res.json({ applications })
  } catch (err) {
    logger.error({ err }, '[compliance] My applications error')
    return res.status(500).json({ message: 'Failed to fetch grant applications' })
  }
})

router.post('/grants/my-applications/:id/mark-submitted', requireAuth, requireBusinessAccount, async (req, res) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid application ID.' })
    const submissionReference =
      typeof req.body.submissionReference === 'string' ? req.body.submissionReference.trim() : ''
    if (submissionReference.length < 3 || submissionReference.length > 160)
      return res
        .status(400)
        .json({ message: 'Enter the sponsor confirmation/reference received after external submission.' })
    const application = await GrantApplication.findOne({ _id: req.params.id, user: req.user._id })
    if (!application) return res.status(404).json({ message: 'Grant draft not found.' })
    if (application.status !== 'DRAFT')
      return res.status(409).json({ message: 'Only a saved draft can be marked externally submitted.' })
    application.status = 'SUBMITTED'
    application.submissionReference = submissionReference
    application.submittedAt = new Date()
    await application.save()
    return res.json({ success: true, application })
  } catch (err) {
    logger.error({ err }, '[compliance] Grant status update error')
    return res.status(500).json({ message: 'Failed to record external submission.' })
  }
})

export default router

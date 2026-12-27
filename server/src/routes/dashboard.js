import { Studio, Survey } from '../models/Studio.js'
import { studioEvidence } from '../utils/studio.js'
import { Router } from 'express'
import { CapexModel } from '../models/CapexModel.js'
import { Meta } from '../models/Meta.js'
import { Outreach } from '../models/Outreach.js'
import { User } from '../models/User.js'
import { Booking } from '../models/Booking.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { UserTask } from '../models/UserTask.js'
import { ComplianceDeadline } from '../models/ComplianceDeadline.js'
import { GrantApplication } from '../models/GrantApplication.js'
import { computeDynamicDaysLeft } from '../utils/complianceDates.js'
import { readinessReview } from '../utils/readiness.js'
import { formatDomainLabel } from '../utils/pdfGenerator.js'
import { requireAuth, requireBusinessAccount, requireRole } from '../middleware/auth.js'
import { isJazzCashConfigured, isCheckoutHttpsUrl } from '../services/jazzCashService.js'
import { isZoomConfigured } from '../services/zoomService.js'
import { isEmailConfigured, getActiveEmailProvider } from '../services/emailService.js'
import { isGmailApiConfigured } from '../services/gmailApiService.js'
import { DEFAULT_AI_MODEL } from '../config/ai.js'

const router = Router()

router.get('/', requireAuth, requireBusinessAccount, async (req, res, next) => {
  try {
    // Same visibility rules as GET /api/capex: admins see all models, consultants see their
    // region plus their own, everyone else (including mentors) only their own models.
    const filter =
      req.user.role === 'admin'
        ? {}
        : req.user.role === 'consultant' && req.user.region
          ? { $or: [{ region: req.user.region }, { user: req.user._id }] }
          : { user: req.user._id }

    const [modelCount, recent, viable, outreach, accounts, meta] = await Promise.all([
      CapexModel.countDocuments(filter),
      CapexModel.find(filter).sort({ createdAt: -1 }).limit(5).populate('region', 'name province').lean(),
      CapexModel.countDocuments({ ...filter, 'result.viability': 'Viable' }),
      Outreach.aggregate([{ $group: { _id: null, smeCount: { $sum: '$smeCount' }, events: { $sum: 1 } } }]),
      req.user.role === 'admin' ? User.countDocuments() : Promise.resolve(null),
      Meta.findOne({ key: 'seed' }).lean(),
    ])

    const investment = recent.reduce((sum, model) => sum + (model.result?.totalInvestment || 0), 0)

    res.json({
      modelCount,
      viableCount: viable,
      sampleInvestment: investment,
      outreach: outreach[0] || { smeCount: 0, events: 0 },
      accounts,
      seededAt: meta?.seededAt || null,
      recent: recent.map((model) => ({
        id: model._id,
        title: model.title,
        sectorName: model.sectorName,
        facilitySize: model.facilitySize,
        viability: model.result?.viability,
        totalInvestment: model.result?.totalInvestment,
        annualRoi: model.result?.annualRoi,
        paybackMonths: model.result?.paybackMonths,
        createdAt: model.createdAt,
        region: model.region?.name || '',
      })),
    })
  } catch (error) {
    next(error)
  }
})

router.get('/venture-summary', requireAuth, requireBusinessAccount, async (req, res, next) => {
  try {
    const sixMonthsAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)
    const [profile, tasks, modelCount, viableCount, rawDeadlines, grantApps, studio, surveys] = await Promise.all([
      BusinessProfile.findOne({ user: req.user._id }).populate('region', 'name province').lean(),
      UserTask.find({ user: req.user._id }).sort({ stageNumber: 1, order: 1 }).lean(),
      CapexModel.countDocuments({ user: req.user._id }),
      CapexModel.countDocuments({ user: req.user._id, 'result.viability': 'Viable' }),
      ComplianceDeadline.find({
        active: true,
        reviewedAt: { $gte: sixMonthsAgo },
        sourceUrl: /^https:\/\//i,
      }).lean(),
      GrantApplication.find({ user: req.user._id }).select('status grantTitle sponsor').lean(),
      Studio.findOne({ owner: req.user._id }).select('entries.data').lean(),
      Survey.find({ owner: req.user._id }).select('responses.intent').lean(),
    ])

    const totalTasks = tasks.length
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length
    const overallProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

    const mandatoryTasks = tasks.filter((t) => t.isMandatory !== false)
    const mandatoryCompleted = mandatoryTasks.filter((t) => t.status === 'COMPLETED').length
    const mandatoryProgress =
      mandatoryTasks.length > 0 ? Math.round((mandatoryCompleted / mandatoryTasks.length) * 100) : 0

    const stageLabels = {
      1: 'Validation',
      2: 'Legal & Tax',
      3: 'Financial Setup',
      4: 'Go-To-Market',
    }
    const stageProgress = [1, 2, 3, 4].map((num) => {
      const stTasks = tasks.filter((t) => t.stageNumber === num)
      const done = stTasks.filter((t) => t.status === 'COMPLETED').length
      const locked = stTasks.length > 0 && stTasks.every((t) => t.status === 'LOCKED')
      return {
        stageNumber: num,
        title: stageLabels[num],
        completed: done,
        total: stTasks.length,
        progress: stTasks.length > 0 ? Math.round((done / stTasks.length) * 100) : 0,
        locked,
      }
    })

    const nextActive = tasks.find((t) => t.status === 'ACTIVE') || null
    const upcomingDeadlines = (rawDeadlines || [])
      .map((dl) => ({
        id: dl._id,
        title: dl.title,
        agency: dl.agency,
        dueDate: dl.dueDate,
        daysLeft: computeDynamicDaysLeft(dl.dueDate),
      }))
      .filter((dl) => dl.daysLeft !== null)
      .sort((a, b) => Number(a.daysLeft < 0) - Number(b.daysLeft < 0) || Math.abs(a.daysLeft) - Math.abs(b.daysLeft))
      .slice(0, 4)

    const stage2Done = tasks.filter((t) => t.stageNumber === 2 && t.status === 'COMPLETED').length
    const readiness = readinessReview({
      mandatoryTotal: mandatoryTasks.length,
      mandatoryCompleted,
      stage2MandatoryRemaining: mandatoryTasks.filter((t) => t.stageNumber === 2 && t.status !== 'COMPLETED').length,
      hasProfile: Boolean(profile),
      mandatoryProgress,
      modelCount,
      viableCount,
      stage2Total: tasks.filter((t) => t.stageNumber === 2).length,
      evidence: studioEvidence(
        studio?.entries.map((entry) => entry.data),
        surveys
      ),
      stage2Completed: stage2Done,
      upcomingDeadlineCount: upcomingDeadlines.length,
    })

    res.json({
      hasProfile: Boolean(profile),
      profile: profile
        ? {
            businessName: profile.businessName,
            industry: formatDomainLabel('industry', profile.industry),
            stage: formatDomainLabel('stage', profile.stage),
            entityType: formatDomainLabel('entity', profile.entityType),
            budgetRange: formatDomainLabel('budget', profile.budgetRange),
            primaryGoal: profile.primaryGoal,
            region: profile.region?.name || 'Pakistan',
          }
        : null,
      readinessIndex: readiness.readinessIndex,
      readinessTier: readiness.readinessTier,
      scoreBreakdown: readiness.scoreBreakdown,
      actions: readiness.actions,
      checks: readiness.checks,
      scenarios: readiness.scenarios,
      assessedAt: new Date().toISOString(),
      roadmap: {
        totalTasks,
        completedTasks,
        overallProgress,
        mandatoryTotal: mandatoryTasks.length,
        mandatoryCompleted,
        mandatoryProgress,
        stageProgress,
        nextTask: nextActive
          ? {
              id: nextActive._id,
              masterTaskId: nextActive.masterTaskId,
              stageNumber: nextActive.stageNumber,
              title: nextActive.title,
              description: nextActive.description,
              isMandatory: nextActive.isMandatory !== false,
            }
          : null,
      },
      compliance: {
        upcomingDeadlines,
        grantApplicationsCount: grantApps.length,
        submittedGrantsCount: grantApps.filter((g) => ['SUBMITTED', 'SUBMITTED_EXTERNALLY'].includes(g.status)).length,
      },
    })
  } catch (error) {
    next(error)
  }
})

router.get('/outcomes', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const now = new Date()
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const [
      registeredAccounts,
      profiles,
      eligibleCohort,
      activeCohort,
      bookings,
      confirmedBookings,
      completedBookings,
      refundedBookings,
      paidOutBookings,
    ] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      BusinessProfile.find({}, { user: 1, createdAt: 1 }).lean(),
      User.countDocuments({ role: { $ne: 'admin' }, createdAt: { $lte: ninetyDaysAgo } }),
      User.countDocuments({
        role: { $ne: 'admin' },
        createdAt: { $lte: ninetyDaysAgo },
        lastActiveAt: { $gte: thirtyDaysAgo },
      }),
      Booking.countDocuments(),
      Booking.countDocuments({ paymentStatus: 'CONFIRMED' }),
      Booking.countDocuments({ status: 'COMPLETED', paymentStatus: 'CONFIRMED' }),
      Booking.countDocuments({ paymentStatus: 'REFUNDED' }),
      Booking.countDocuments({ payoutStatus: 'PAID' }),
    ])
    const userIds = profiles.map((profile) => profile.user).filter(Boolean)
    const users = await User.find({ _id: { $in: userIds } }, { createdAt: 1 }).lean()
    const userCreatedAt = new Map(users.map((user) => [String(user._id), user.createdAt]))
    const onboardingDurationsHours = profiles
      .map((profile) => {
        const createdAt = userCreatedAt.get(String(profile.user))
        return createdAt && profile.createdAt ? (new Date(profile.createdAt) - new Date(createdAt)) / 3_600_000 : null
      })
      .filter((duration) => Number.isFinite(duration) && duration >= 0)
    const meanHours = onboardingDurationsHours.length
      ? onboardingDurationsHours.reduce((total, duration) => total + duration, 0) / onboardingDurationsHours.length
      : null

    return res.json({
      asOf: now.toISOString(),
      definitions: {
        registeredAccounts: 'Non-admin accounts currently in the database.',
        roadmapProfiles: 'Accounts with a saved business intake profile.',
        averageHoursToIntake:
          'Mean time from account creation to first saved business profile; excludes profiles without a matching account timestamp.',
        ninetyDayRetention:
          'Among accounts at least 90 days old, the share with an authenticated request in the last 30 days. Instrumentation began with lastActiveAt deployment; older history is not backfilled.',
        bookingPaymentRate:
          'Provider-confirmed payments divided by all booking records. This is not a marketplace visit-to-booking conversion rate.',
      },
      registeredAccounts,
      roadmapProfiles: profiles.length,
      onboardingSampleSize: onboardingDurationsHours.length,
      averageHoursToIntake: meanHours === null ? null : Number(meanHours.toFixed(1)),
      retentionCohortSize: eligibleCohort,
      activeNinetyDayAccounts: activeCohort,
      ninetyDayRetentionPercent: eligibleCohort ? Number(((activeCohort / eligibleCohort) * 100).toFixed(1)) : null,
      totalBookings: bookings,
      providerConfirmedBookings: confirmedBookings,
      bookingPaymentRatePercent: bookings ? Number(((confirmedBookings / bookings) * 100).toFixed(1)) : null,
      completedPaidSessions: completedBookings,
      refundedBookings,
      mentorPayoutsRecorded: paidOutBookings,
    })
  } catch (error) {
    next(error)
  }
})

router.get('/integrations/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const hasEmail = isEmailConfigured()
    const hasGmailApi = isGmailApiConfigured()
    const emailProvider = getActiveEmailProvider()
    const hasJazzCash = isJazzCashConfigured()
    const hasZoom = isZoomConfigured()

    const aiProvider = String(process.env.AI_PROVIDER || 'gemini').toLowerCase()
    const aiKeyMap = {
      gemini: process.env.GEMINI_API_KEY,
      deepseek: process.env.DEEPSEEK_API_KEY,
      openrouter: process.env.OPENROUTER_API_KEY,
      groq: process.env.GROQ_API_KEY,
      openai: process.env.OPENAI_API_KEY,
    }
    const activeAiKey = aiKeyMap[aiProvider]
    const hasAiProvider = Boolean(
      activeAiKey &&
      typeof activeAiKey === 'string' &&
      !/your-|replace-with|placeholder/i.test(activeAiKey) &&
      activeAiKey.trim().length >= 20
    )

    let hasHttpsTermsUrl = false
    try {
      const parsedTerms = new URL(process.env.BOOKING_TERMS_URL || '')
      hasHttpsTermsUrl = parsedTerms.protocol === 'https:' && parsedTerms.hostname !== 'example.com'
    } catch {
      hasHttpsTermsUrl = false
    }

    let hasHttpsClientOrigin = false
    try {
      const parsedClient = new URL(process.env.CLIENT_ORIGIN || '')
      hasHttpsClientOrigin =
        parsedClient.protocol === 'https:' && !['example.com', 'localhost'].includes(parsedClient.hostname)
    } catch {
      hasHttpsClientOrigin = false
    }

    const hasManualPayouts = process.env.MENTOR_PAYOUTS_MANUAL === 'true'

    const reasonsNotReady = []
    if (!hasJazzCash) reasonsNotReady.push('JazzCash merchant credentials or HTTPS URLs are incomplete.')
    if (!hasZoom) reasonsNotReady.push('Zoom Server-to-Server OAuth credentials are not fully configured.')
    if (!hasHttpsTermsUrl) reasonsNotReady.push('BOOKING_TERMS_URL must be a valid public HTTPS URL.')
    if (!hasHttpsClientOrigin) reasonsNotReady.push('CLIENT_ORIGIN must be a valid public HTTPS URL.')
    if (!hasManualPayouts) reasonsNotReady.push('MENTOR_PAYOUTS_MANUAL must be explicitly confirmed as "true".')

    const isBookingReady = reasonsNotReady.length === 0

    res.json({
      booking: {
        enabled: isBookingReady,
        reasonsNotReady,
      },
      integrations: {
        smtp: {
          name: hasGmailApi ? 'Gmail API (OAuth2)' : 'SMTP Email Delivery',
          configured: hasEmail,
          provider: emailProvider,
          details: {
            provider: emailProvider,
            gmailApiConfigured: hasGmailApi,
            gmailUserConfigured: Boolean(process.env.GMAIL_USER),
            hostConfigured: Boolean(process.env.SMTP_HOST),
            port: Number(process.env.SMTP_PORT || 587),
            userConfigured: Boolean(process.env.SMTP_USER),
            fromAddress:
              process.env.EMAIL_FROM ||
              (hasGmailApi && process.env.GMAIL_USER ? process.env.GMAIL_USER : 'no-reply@businesscraftguide.com'),
          },
        },
        jazzCash: {
          name: 'JazzCash Hosted Payment Gateway',
          configured: hasJazzCash,
          details: {
            merchantIdConfigured: Boolean(process.env.JAZZCASH_MERCHANT_ID),
            passwordConfigured: Boolean(process.env.JAZZCASH_PASSWORD),
            saltConfigured: Boolean(process.env.JAZZCASH_INTEGRITY_SALT),
            paymentUrlConfigured: isCheckoutHttpsUrl(process.env.JAZZCASH_PAYMENT_URL),
            publicApiUrlConfigured: isCheckoutHttpsUrl(process.env.PUBLIC_API_URL),
          },
        },
        zoom: {
          name: 'Zoom Server-to-Server OAuth',
          configured: hasZoom,
          details: {
            accountIdConfigured: Boolean(process.env.ZOOM_ACCOUNT_ID),
            clientIdConfigured: Boolean(process.env.ZOOM_CLIENT_ID),
            clientSecretConfigured: Boolean(process.env.ZOOM_CLIENT_SECRET),
            hostUserIdConfigured: Boolean(process.env.ZOOM_HOST_USER_ID),
          },
        },
        aiAdvisor: {
          name: 'AI Deep Thinking Advisor',
          configured: hasAiProvider,
          provider: aiProvider,
          model: process.env.AI_MODEL || DEFAULT_AI_MODEL,
        },
        policy: {
          name: 'Operations & Policy Terms',
          configured: hasHttpsTermsUrl && hasHttpsClientOrigin && hasManualPayouts,
          termsUrlConfigured: hasHttpsTermsUrl,
          clientOriginHttpsConfigured: hasHttpsClientOrigin,
          manualPayoutsConfirmed: hasManualPayouts,
        },
      },
    })
  } catch (error) {
    next(error)
  }
})

export default router

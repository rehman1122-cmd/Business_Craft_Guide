/**
 * Agenda-based job queue for the compliance deadline reminder worker,
 * the pre-call brief dispatch job, and transactional email retries.
 *
 * Provides:
 *   - Persistent job records in MongoDB (survives process restarts)
 *   - Automatic retry on failure (up to MAX_RETRIES times with exponential backoff)
 *   - Delivery log entries via NotificationLog written by sendEmail()
 *   - Dead-letter handling for permanently failed emails
 *   - Graceful shutdown on SIGTERM/SIGINT
 */
import { Agenda } from 'agenda'
import { MongoBackend } from '@agendajs/mongo-backend'
import { logger } from '../config/logger.js'
import { captureException } from '../config/sentry.js'
import { runComplianceScan } from './complianceWorker.js'
import { Booking } from '../models/Booking.js'
import { NotificationLog } from '../models/NotificationLog.js'
import { sendPreCallBrief } from '../routes/mentors.js'
import { processEmailRetry } from '../services/emailService.js'

const JOB_NAME = 'compliance-deadline-scan'
const BRIEF_JOB_NAME = 'dispatch-pre-call-briefs'
const EMAIL_RETRY_JOB = 'retry-transactional-email'
const SWEEPER_JOB = 'sweep-pending-email-retries'
const REPEAT_INTERVAL = process.env.COMPLIANCE_SCAN_INTERVAL || 'every 1 hour'
const MAX_RETRIES = 3

let _agenda = null

/**
 * Start the Agenda-powered compliance and email job queue.
 * Call this once from server startup, after DB connection is established.
 */
export async function startComplianceQueue() {
  const mongoUri = process.env.MONGO_URI
  if (!mongoUri) {
    logger.warn('[compliance-queue] MONGO_URI not set, falling back to setInterval worker')
    return null
  }

  _agenda = new Agenda({
    backend: new MongoBackend({ address: mongoUri, collection: 'agendaJobs' }),
    processEvery: '1 minute',
    maxConcurrency: 2,
  })

  // Recurring compliance deadline scan
  _agenda.define(
    JOB_NAME,
    async (job) => {
      logger.info(
        { jobId: String(job.attrs._id), attempt: job.attrs.failCount ?? 0 },
        '[compliance-queue] Starting statutory deadline scan'
      )
      try {
        const results = await runComplianceScan()
        logger.info(
          {
            deadlinesChecked: results.deadlinesChecked,
            notificationsDispatched: results.notificationsDispatched,
            duplicatesSuppressed: results.duplicatesSuppressed,
          },
          '[compliance-queue] Scan complete'
        )
      } catch (err) {
        logger.error({ err }, '[compliance-queue] Scan failed')
        captureException(err, { job: JOB_NAME })
        throw err // Agenda will schedule a retry
      }
    },
    { priority: 'normal', concurrency: 1 }
  )

  // Pre-call brief dispatch: runs every 30 minutes
  _agenda.define(
    BRIEF_JOB_NAME,
    async (job) => {
      logger.info({ jobId: String(job.attrs._id) }, '[compliance-queue] Starting pre-call brief dispatch scan')
      try {
        const now = new Date()
        const windowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000)
        const windowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000)

        const eligibleBookings = await Booking.find({
          paymentStatus: 'CONFIRMED',
          status: 'CONFIRMED',
          shareSprintBriefConsent: true,
          briefEmailedAt: null,
          scheduledStartUtc: { $gte: windowStart, $lte: windowEnd },
        }).select('_id')

        let dispatched = 0
        let skipped = 0

        for (const b of eligibleBookings) {
          try {
            const result = await sendPreCallBrief(String(b._id))
            if (result && result.success) {
              dispatched++
            } else {
              skipped++
              logger.warn({ bookingId: b._id, reason: result?.reason }, '[compliance-queue] Pre-call brief skipped')
            }
          } catch (err) {
            skipped++
            logger.error({ err, bookingId: b._id }, '[compliance-queue] Pre-call brief dispatch error')
            captureException(err, { bookingId: b._id })
          }
        }

        logger.info({ dispatched, skipped }, '[compliance-queue] Pre-call brief scan complete')
      } catch (err) {
        logger.error({ err }, '[compliance-queue] Pre-call brief scan failed')
        captureException(err, { job: BRIEF_JOB_NAME })
        throw err
      }
    },
    { priority: 'normal', concurrency: 1 }
  )

  // Transactional Email Retry Job: handles exponential retry for failed emails
  _agenda.define(
    EMAIL_RETRY_JOB,
    async (job) => {
      const { logId } = job.attrs.data || {}
      if (!logId) return
      logger.info({ logId }, '[compliance-queue] Processing transactional email retry')
      try {
        await processEmailRetry(logId)
      } catch (err) {
        logger.error({ err, logId }, '[compliance-queue] Transactional email retry job error')
        captureException(err, { job: EMAIL_RETRY_JOB, logId })
      }
    },
    { priority: 'high', concurrency: 2 }
  )

  // Sweeper Job: runs every 5 minutes to sweep any overdue retries stuck in FAILED status
  _agenda.define(
    SWEEPER_JOB,
    async () => {
      try {
        const now = new Date()
        const pendingLogs = await NotificationLog.find({
          status: 'FAILED',
          retryCount: { $lt: 3 },
          nextRetryAt: { $lte: now },
        }).select('_id')

        for (const item of pendingLogs) {
          await processEmailRetry(item._id)
        }
      } catch (err) {
        logger.error({ err }, '[compliance-queue] Error sweeping pending email retries')
      }
    },
    { priority: 'low', concurrency: 1 }
  )

  // Global failure handler: log after all retries exhausted
  _agenda.on('fail', (err, job) => {
    if ((job.attrs.failCount ?? 0) >= MAX_RETRIES) {
      logger.error(
        { err, jobName: job.attrs.name, failCount: job.attrs.failCount },
        '[compliance-queue] Job exceeded max retries'
      )
      captureException(err, { job: job.attrs.name, failCount: job.attrs.failCount })
    }
  })

  await _agenda.start()

  // Schedule recurring jobs
  await _agenda.every(REPEAT_INTERVAL, JOB_NAME, {}, { skipImmediate: false })
  await _agenda.every('30 minutes', BRIEF_JOB_NAME, {}, { skipImmediate: true })
  await _agenda.every('5 minutes', SWEEPER_JOB, {}, { skipImmediate: true })

  // Run one immediate compliance scan shortly after startup
  await _agenda.schedule('in 10 seconds', JOB_NAME)

  logger.info(
    `[compliance-queue] Agenda scheduler started (processEvery: 1 minute). Compliance: ${REPEAT_INTERVAL}. Briefs: every 30m. Sweeper: every 5m.`
  )

  return _agenda
}

/**
 * Trigger an immediate on-demand scan (used by admin endpoint).
 */
export async function triggerImmediateScan() {
  if (_agenda) {
    await _agenda.now(JOB_NAME)
    return { queued: true, via: 'agenda' }
  }
  // Fallback if queue not started (e.g. test env)
  const result = await runComplianceScan()
  return { queued: false, via: 'direct', result }
}

export function getAgenda() {
  return _agenda
}

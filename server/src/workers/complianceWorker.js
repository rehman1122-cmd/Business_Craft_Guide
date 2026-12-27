import { ComplianceDeadline } from '../models/ComplianceDeadline.js'
import { User } from '../models/User.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { hasReminderBeenSent, sendEmail, renderComplianceReminderTemplate } from '../services/emailService.js'
import { resolveComplianceDate } from '../utils/complianceDates.js'
import { logger } from '../config/logger.js'

/**
 * Execute automated statutory compliance deadline scan with complete idempotency
 * and structured responsive HTML notifications.
 */
export async function runComplianceScan() {
  const scanTime = new Date()
  const results = {
    scannedAt: scanTime.toISOString(),
    deadlinesChecked: 0,
    notificationsDispatched: 0,
    duplicatesSuppressed: 0,
    dispatchedAlerts: [],
  }

  try {
    const reviewCutoff = new Date(scanTime.getTime() - 180 * 24 * 60 * 60 * 1000)
    const deadlines = await ComplianceDeadline.find({
      active: true,
      reviewedAt: { $gte: reviewCutoff },
      sourceUrl: { $ne: '' },
    })
    const users = await User.find({ isEmailVerified: true, role: { $in: ['founder', 'sme_owner'] } })
    const profiles = await BusinessProfile.find({ user: { $in: users.map((user) => user._id) } }).lean()
    const profileByUser = new Map(profiles.map((profile) => [String(profile.user), profile]))

    results.deadlinesChecked = deadlines.length

    for (const deadline of deadlines) {
      // Dynamic countdown calculation and target due date resolution
      const resolved = resolveComplianceDate(deadline.dueDate, scanTime)
      if (!resolved) continue
      const effectiveDaysLeft = resolved.daysLeft
      const targetCycleDate = resolved.nextDueDate || deadline.dueDate

      const configuredMilestones = deadline.reminderDays || [30, 14, 3]
      const activeMilestone = configuredMilestones
        .filter((milestone) => effectiveDaysLeft <= milestone)
        .sort((a, b) => a - b)[0]
      if (!activeMilestone || effectiveDaysLeft <= 0) continue

      // Send only the nearest reminder threshold reached.
      for (const user of users) {
        // Respect the user's opt-out from statutory reminder emails (Account Settings).
        if (user.notificationPreferences?.statutoryReminders === false) continue
        const profile = profileByUser.get(String(user._id))
        const rules = deadline.applicabilityRules || {}
        if (rules.requiresProfile && !profile) continue
        if (rules.industries?.length && (!profile || !rules.industries.includes(profile.industry))) continue
        if (rules.stages?.length && (!profile || !rules.stages.includes(profile.stage))) continue
        if (rules.entityTypes?.length && (!profile || !rules.entityTypes.includes(profile.entityType))) continue
        if (rules.regions?.length && !rules.regions.some((region) => String(region) === String(user.region))) continue

        // Check if reminder was already sent for this user, deadline, milestone, and cycle
        const alreadySent = await hasReminderBeenSent(user._id, deadline._id, activeMilestone, targetCycleDate)
        if (alreadySent) {
          results.duplicatesSuppressed++
          continue
        }

        // Dispatch automated statutory reminder email with mobile-responsive HTML and plain text
        const subject = `Statutory Notice: ${deadline.title} due in ${effectiveDaysLeft} days`
        const text = `Filing Reminder from Business Craft Guide:\n\nDeadline: ${deadline.title}\nDue Date: ${deadline.dueDate} (approx ${effectiveDaysLeft} days remaining)\nRegulatory Agency: ${deadline.agency}\nApplicability: ${deadline.applicability}\nNon-compliance Penalty: ${deadline.penaltyInfo || 'Statutory fines apply'}\n\nPlease review your filing checklist to ensure reconciliation before the statutory deadline.`
        const html = renderComplianceReminderTemplate({
          title: deadline.title,
          agency: deadline.agency,
          dueDate: deadline.dueDate,
          daysLeft: effectiveDaysLeft,
          applicability: deadline.applicability,
          penaltyInfo: deadline.penaltyInfo,
          desc: deadline.desc,
          ctaUrl: `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/app/compliance`,
        })

        const delivery = await sendEmail({
          to: user.email,
          userId: user._id,
          type: `COMPLIANCE_REMINDER_${activeMilestone}D`,
          subject,
          text,
          html,
          metadata: {
            deadlineId: deadline._id,
            reminderDay: activeMilestone,
            targetDueDate: targetCycleDate,
            daysLeft: effectiveDaysLeft,
            title: deadline.title,
            agency: deadline.agency,
            sourceUrl: deadline.sourceUrl,
          },
          idempotencyKey: `compliance:${user._id}:${deadline._id}:${targetCycleDate}:${activeMilestone}`,
        })

        if (delivery.success) {
          results.notificationsDispatched++
          results.dispatchedAlerts.push({
            recipient: user.email,
            deadlineTitle: deadline.title,
            milestoneDay: activeMilestone,
            daysLeft: effectiveDaysLeft,
          })
        }
      }
    }

    logger.info(
      { sent: results.notificationsDispatched, suppressed: results.duplicatesSuppressed },
      '[Compliance Worker] Scan complete'
    )
    return results
  } catch (err) {
    logger.error({ err }, '[Compliance Worker] Error during compliance scan')
    return { ...results, error: err.message }
  }
}

/**
 * Start periodic compliance worker in background
 */
export function startComplianceWorker(intervalMs = 3600000) {
  logger.info('[Compliance Worker] Initialized statutory reminder background monitor.')
  setTimeout(() => {
    runComplianceScan().catch((err) => logger.error({ err }, '[Compliance Worker] Initial scan error'))
  }, 10000)

  const timer = setInterval(() => {
    runComplianceScan().catch((err) => logger.error({ err }, '[Compliance Worker] Scheduled scan error'))
  }, intervalMs)

  return timer
}

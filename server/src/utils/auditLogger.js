import { AuditLog } from '../models/AuditLog.js'
import { logger } from '../config/logger.js'

/**
 * Record an audit log entry safely without interrupting primary workflow
 */
export async function logAuditEvent({
  action,
  actor = null,
  actorEmail = '',
  actorRole = '',
  targetType = '',
  targetId = '',
  metadata = {},
  req = null,
}) {
  try {
    let resolvedActor = actor
    let resolvedEmail = actorEmail
    let resolvedRole = actorRole
    let ip = ''
    let userAgent = ''

    if (req) {
      ip = req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || ''
      userAgent = req.headers['user-agent'] || ''
      if (req.user) {
        resolvedActor = resolvedActor || req.user._id
        resolvedEmail = resolvedEmail || req.user.email
        resolvedRole = resolvedRole || req.user.role
      }
    }

    await AuditLog.create({
      action,
      actor: resolvedActor,
      actorEmail: resolvedEmail,
      actorRole: resolvedRole,
      targetType,
      targetId: String(targetId || ''),
      metadata,
      ip: String(ip),
      userAgent: String(userAgent).slice(0, 500),
    })
  } catch (err) {
    // Audit failures are logged but never fail the user's operation
    logger.warn({ err, action }, '[audit-log] Failed to write audit entry')
  }
}

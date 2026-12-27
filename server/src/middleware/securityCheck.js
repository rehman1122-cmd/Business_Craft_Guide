import { verifySecurityChallenge } from '../utils/securityCheck.js'
import { logger } from '../config/logger.js'

export function isChallengeEnforcementActive() {
  if (process.env.SECURITY_CHECK_ENABLED === 'false') return false
  if (process.env.NODE_ENV === 'test') {
    return process.env.REQUIRE_SECURITY_CHECK === 'true'
  }
  return true
}

/**
 * Determines whether security-check verification must run for this request.
 * - Enabled by default in development and production (unless SECURITY_CHECK_ENABLED=false).
 * - In NODE_ENV=test, enforced when REQUIRE_SECURITY_CHECK=true OR when the caller
 *   explicitly supplies a non-empty securityCheckToken / securityCheckAnswer.
 */
export function isSecurityCheckRequired(req) {
  if (process.env.SECURITY_CHECK_ENABLED === 'false') return false
  if (process.env.NODE_ENV === 'test') {
    if (process.env.REQUIRE_SECURITY_CHECK === 'true') return true
    const hasFields = Boolean(req?.body?.securityCheckToken || req?.body?.securityCheckAnswer)
    return hasFields
  }
  return true
}

/**
 * Express middleware verifying the one-time case-sensitive security check challenge.
 */
export function requireSecurityCheck(req, res, next) {
  if (!isSecurityCheckRequired(req)) {
    return next()
  }

  const token = req.body?.securityCheckToken
  const answer = req.body?.securityCheckAnswer

  const result = verifySecurityChallenge(token, answer)
  if (!result.ok) {
    logger.debug({ reason: result.reason, path: req.originalUrl }, '[security-check] Challenge failed')
    return res.status(400).json({
      message: result.message,
      code: result.reason === 'missing' ? 'SECURITY_CHECK_REQUIRED' : 'INVALID_SECURITY_CHECK',
    })
  }

  return next()
}

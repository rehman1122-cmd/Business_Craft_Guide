import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { createSecurityChallenge } from '../utils/securityCheck.js'
import { isChallengeEnforcementActive } from '../middleware/securityCheck.js'

const router = Router()

const securityCheckLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many security check refreshes from this IP. Please wait a few minutes.' },
})

/* ─── GET /api/security-check ─── */
router.get('/', securityCheckLimiter, (req, res) => {
  const challenge = createSecurityChallenge()
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.json({
    required: isChallengeEnforcementActive(),
    challengeToken: challenge.challengeToken,
    expiresInSeconds: challenge.expiresInSeconds,
    darkImage: challenge.darkImage,
    lightImage: challenge.lightImage,
  })
})

export default router

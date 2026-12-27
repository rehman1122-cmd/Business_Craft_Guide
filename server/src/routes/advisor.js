import { Router } from 'express'
import rateLimit, { ipKeyGenerator } from 'express-rate-limit'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { AdvisorUsage } from '../models/AdvisorUsage.js'
import { dispatchDeepThinkingQuery } from '../utils/deepThinkingAdvisor.js'
import { getKarachiParts } from '../utils/complianceDates.js'
import { validateBody, advisorChatSchema } from '../middleware/validate.js'
import { requireAuth } from '../middleware/auth.js'
import { logger } from '../config/logger.js'

const router = Router()

const advisorRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => (req.user ? String(req.user._id) : ipKeyGenerator(req.ip)),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'AI query rate limit reached. Please wait a few minutes before submitting new queries.' },
})

// A stale access token must trigger the usual refresh, never spend a guest question.
function optionalAuth(req, res, next) {
  res.set('Cache-Control', 'private, no-store')
  if (req.headers.authorization) return requireAuth(req, res, next)
  next()
}

export function quotaWindow(user, ip, now = new Date()) {
  const { year, month, day } = getKarachiParts(now)
  const date = [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
  const resetsAt = new Date(Date.UTC(year, month - 1, day + 1, -5)).toISOString()
  const raw = user ? process.env.AI_USER_DAILY_QUOTA : process.env.AI_ANON_DAILY_QUOTA
  const configured = Number(raw?.trim() || (user ? 30 : 5))
  const limit = Number.isSafeInteger(configured) && configured >= 0 ? configured : 0
  const key = { identifier: user ? String(user._id) : ipKeyGenerator(ip), date }
  return {
    key,
    resetsAt,
    limit,
  }
}

const ALLOWED_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'deepseek-reasoner',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'deepseek/deepseek-r1',
  'o3-mini',
  'o1',
])
const ALLOWED_PROVIDERS = new Set(['gemini', 'deepseek', 'openrouter', 'groq', 'openai'])

/* ─── POST /api/advisor/chat (Protected with Rate Limiting) ─── */
router.post('/chat', optionalAuth, advisorRateLimiter, validateBody(advisorChatSchema), async (req, res) => {
  let reservation
  try {
    const message = String(req.body.message || '').trim()
    const rawHistory = Array.isArray(req.body.history) ? req.body.history.slice(-6) : []

    // Validate history payload length to prevent resource exhaustion
    let totalHistoryChars = 0
    const history = []
    for (const item of rawHistory) {
      if (item && typeof item === 'object' && item.role && item.content) {
        const role = item.role === 'assistant' ? 'assistant' : 'user'
        const content = String(item.content).slice(0, 1500)
        totalHistoryChars += content.length
        if (totalHistoryChars <= 4000) {
          history.push({ role, content })
        }
      }
    }

    const userApiKey = req.headers['x-api-key'] || req.headers['x-gemini-key'] || req.body.apiKey || null
    const provider = req.headers['x-provider'] || req.body.provider || null
    if (provider && !ALLOWED_PROVIDERS.has(String(provider).toLowerCase())) {
      return res.status(400).json({ message: 'Unsupported AI provider.' })
    }

    const quota = quotaWindow(req.user, req.ip)
    const quotaExceededResponse = () => {
      res.set('Retry-After', String(Math.max(1, Math.ceil((Date.parse(quota.resetsAt) - Date.now()) / 1000))))
      return res.status(429).json({
        message: req.user
          ? 'Daily question limit reached. Your allowance resets at midnight Pakistan time.'
          : 'Guest question limit reached. Sign in or wait until midnight Pakistan time.',
        quotaExceeded: true,
      })
    }

    // Whitelist allowable model names from env and allowed list
    const envModel = process.env.AI_MODEL && ALLOWED_MODELS.has(process.env.AI_MODEL) ? process.env.AI_MODEL : null
    const requestedModel = typeof req.body.model === 'string' ? req.body.model.trim() : null
    const model = requestedModel && ALLOWED_MODELS.has(requestedModel) ? requestedModel : envModel

    if (!message) {
      return res.status(400).json({ message: 'Message is required' })
    }
    if (message.length > 3000) {
      return res.status(400).json({ message: 'Message too long (max 3000 characters)' })
    }

    if (!quota.limit) return quotaExceededResponse()
    const filter = { ...quota.key, count: { $lt: quota.limit } }
    let usage
    try {
      usage = await AdvisorUsage.findOneAndUpdate(
        filter,
        { $inc: { count: 1 }, $setOnInsert: { isAnonymous: !req.user } },
        { upsert: true, returnDocument: 'after' }
      )
    } catch (quotaError) {
      if (quotaError.code !== 11000) throw quotaError
      // Another tab may have created today's counter between our match and insert.
      // Retry without inserting. The same atomic guard still protects the last question.
      usage = await AdvisorUsage.findOneAndUpdate(filter, { $inc: { count: 1 } }, { returnDocument: 'after' })
      if (!usage) return quotaExceededResponse()
    }

    reservation = quota.key
    const profile = req.user
      ? await BusinessProfile.findOne({ user: req.user._id })
          .select('country industry stage entityType budgetRange teamSize primaryGoal')
          .lean()
      : null
    const businessContext = profile
      ? Object.entries(profile)
          .filter(([key]) => key !== '_id' && key !== 'user' && key !== '__v')
          .map(([key, value]) => `${key}: ${String(value)}`)
          .join('\n')
      : ''

    const result = await dispatchDeepThinkingQuery({
      message,
      history,
      userApiKey,
      language: req.body.language,
      provider,
      model,
      businessContext,
    })

    reservation = null
    return res.json({
      text: result.text || '',
      provider: result.provider || 'Configured AI provider',
      suggestions: result.suggestions || [],
      source: result.source || 'provider-backed-ai',
    })
  } catch (err) {
    if (reservation) {
      try {
        await AdvisorUsage.updateOne({ ...reservation, count: { $gt: 0 } }, { $inc: { count: -1 } })
      } catch {
        logger.error('[advisor] Could not release failed request')
      }
    }
    logger.error('[advisor] Chat error')
    const notConfigured = err.code === 'AI_NOT_CONFIGURED' || /not configured/i.test(err.message)
    const status = notConfigured ? 503 : 502
    const providerName = String(req.body.provider || process.env.AI_PROVIDER || 'gemini').toUpperCase()
    return res.status(status).json({
      message: notConfigured
        ? `Live ${providerName} AI is not configured. Add its API key to enable chat.`
        : 'The live AI provider is temporarily unavailable. Please try again shortly.',
    })
  }
})

/* ─── GET /api/advisor/status ─── */
router.get('/status', (req, res) => {
  const provider = String(process.env.AI_PROVIDER || 'gemini').toLowerCase()
  const key = {
    gemini: process.env.GEMINI_API_KEY,
    deepseek: process.env.DEEPSEEK_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
    groq: process.env.GROQ_API_KEY,
    openai: process.env.OPENAI_API_KEY,
  }[provider]
  const ready = Boolean(
    key && typeof key === 'string' && key.trim().length >= 20 && !/your-|replace-with|placeholder/i.test(key)
  )
  res.json({
    active: true,
    engine: 'Business Craft Deep Thinking API 2.0',
    mode: ready ? 'provider-backed AI' : 'offline advisory mode',
    providerReady: ready,
    ready: true,
  })
})

export default router

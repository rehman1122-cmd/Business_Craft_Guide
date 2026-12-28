import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import mongoose from 'mongoose'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { join, dirname } from 'path'
import swaggerUi from 'swagger-ui-express'
import YAML from 'yaml'
import { connectDb } from './config/db.js'
import { logger } from './config/logger.js'
import { initSentry, sentryRequestHandler, sentryErrorHandler } from './config/sentry.js'
import { validateDocument } from './middleware/requestPolicy.js'
import { requestId, requestLogger } from './middleware/requestLogger.js'

// Eagerly import every model so Mongoose's schema registry is fully populated
// before any route calls .populate(). Missing imports cause MissingSchemaError.
import './models/CapexModel.js'
import './models/Cluster.js'
import './models/Meta.js'
import './models/Outreach.js'
import './models/Region.js'
import './models/Sector.js'
import './models/Template.js'
import './models/User.js'
import './models/BusinessProfile.js'
import './models/MasterTask.js'
import './models/UserTask.js'
import './models/MentorProfile.js'
import './models/Booking.js'
import './models/Review.js'
import './models/ComplianceDeadline.js'
import './models/GrantApplication.js'
import './models/NotificationLog.js'
import './models/AuditLog.js'
import './models/SupportTicket.js'
import './models/AdvisorUsage.js'

import { startComplianceWorker } from './workers/complianceWorker.js'
import { startComplianceQueue, getAgenda } from './workers/complianceQueue.js'
import { verifyEmailHealth } from './services/emailService.js'
import { requireAuth, requireRole } from './middleware/auth.js'
import authRoutes from './routes/auth.js'
import advisorRoutes from './routes/advisor.js'
import roadmapRoutes from './routes/roadmap.js'
import mentorRoutes from './routes/mentors.js'
import complianceRoutes from './routes/compliance.js'
import capexRoutes from './routes/capex.js'
import dashboardRoutes from './routes/dashboard.js'
import outreachRoutes from './routes/outreach.js'
import regionRoutes from './routes/regions.js'
import templateRoutes from './routes/templates.js'
import userRoutes from './routes/users.js'
import studioRoutes from './routes/studio.js'
import { startReminders } from './workers/whatsapp.js'
import supportRoutes from './routes/support.js'
import securityCheckRoutes from './routes/securityCheck.js'

// Startup security check: JWT_REFRESH_SECRET must be configured and distinct from JWT_SECRET in every environment
const startupSecret = process.env.JWT_SECRET || ''
const startupRefreshSecret = process.env.JWT_REFRESH_SECRET || ''
if (!startupRefreshSecret) {
  logger.fatal('FATAL: JWT_REFRESH_SECRET must be defined in environment variables.')
  process.exit(1)
}
if (startupSecret && startupRefreshSecret === startupSecret) {
  logger.fatal('FATAL: JWT_REFRESH_SECRET must not be identical to JWT_SECRET.')
  process.exit(1)
}

// Production safety verification
if (process.env.NODE_ENV === 'production') {
  const secret = process.env.JWT_SECRET || ''
  const isPlaceholder =
    !secret ||
    secret.length < 32 ||
    /^(super-secret|your-)/i.test(secret) ||
    /replace-with|your-secret|placeholder|change-me|secret123|example-secret/i.test(secret)
  if (isPlaceholder) {
    logger.fatal(
      'FATAL: In production, JWT_SECRET must be configured with a strong, non-placeholder secret of at least 32 characters.'
    )
    process.exit(1)
  }

  const refreshSecret = process.env.JWT_REFRESH_SECRET || ''
  const isRefreshPlaceholder =
    !refreshSecret ||
    refreshSecret.length < 32 ||
    /^(super-secret|your-)/i.test(refreshSecret) ||
    /replace-with|your-secret|placeholder|change-me|secret123|example-secret/i.test(refreshSecret)
  if (isRefreshPlaceholder) {
    logger.fatal(
      'FATAL: In production, JWT_REFRESH_SECRET must be configured with a strong, non-placeholder secret of at least 32 characters.'
    )
    process.exit(1)
  }

  if (secret === refreshSecret) {
    logger.fatal('FATAL: In production, JWT_REFRESH_SECRET must differ from JWT_SECRET.')
    process.exit(1)
  }

  const clientOrigin = process.env.CLIENT_ORIGIN || ''
  if (!clientOrigin || /example\.com|placeholder/i.test(clientOrigin)) {
    logger.fatal('FATAL: In production, CLIENT_ORIGIN must be configured with a valid, non-placeholder URL.')
    process.exit(1)
  }
}

// Load OpenAPI spec for Swagger UI
const __dirname = dirname(fileURLToPath(import.meta.url))
let openApiSpec = null
try {
  const yamlText = readFileSync(join(__dirname, 'config', 'openapi.yaml'), 'utf8')
  openApiSpec = YAML.parse(yamlText)
} catch (err) {
  logger.warn('[openapi] Could not load openapi.yaml: ' + err.message)
}

const app = express()
const isVercel = process.env.VERCEL === '1'
let dbInitializationPromise = null
let dbInitialized = false
app.set('query parser', 'simple')
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  next()
})

// Trust proxy configuration. Default 0 (do not trust proxies unless explicitly configured).
if (process.env.NODE_ENV === 'production' && !process.env.TRUST_PROXY) {
  logger.warn(
    'TRUST_PROXY is unset in production; IP-based rate limits will treat all users as one IP behind a reverse proxy. Set TRUST_PROXY=1 when deployed behind one trusted proxy.'
  )
}
app.set('trust proxy', process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : 0)

// Derive allowed origins from environment configuration
function parseOrigin(urlStr) {
  try {
    return urlStr ? new URL(urlStr).origin : null
  } catch {
    return null
  }
}

const clientOrigin = parseOrigin(process.env.CLIENT_ORIGIN) || 'http://localhost:5173'
const publicApiOrigin = parseOrigin(process.env.PUBLIC_API_URL)
const additionalOrigins = (process.env.ADDITIONAL_ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => parseOrigin(s.trim()))
  .filter(Boolean)

const allowedOrigins = [
  clientOrigin,
  publicApiOrigin,
  ...additionalOrigins,
  ...(process.env.NODE_ENV !== 'production'
    ? ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5001', 'http://127.0.0.1:5001']
    : []),
].filter(Boolean)

const connectSources = [
  "'self'",
  clientOrigin,
  publicApiOrigin,
  ...additionalOrigins,
  ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:*', 'ws://localhost:*', 'http://127.0.0.1:*'] : []),
].filter(Boolean)

// Security Headers via Helmet with dynamic Content Security Policy
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
        frameSrc: ["'self'", 'https://accounts.google.com/gsi/'],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://fonts.googleapis.com',
          'https://accounts.google.com/gsi/style',
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: [...connectSources, 'https://accounts.google.com/gsi/'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
        // WebKit otherwise upgrades local HTTP assets to HTTPS on the development server.
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginEmbedderPolicy: false,
  })
)

const apiCors = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true)
    if (
      allowedOrigins.includes(origin) ||
      (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
    ) {
      return callback(null, true)
    }
    const corsErr = new Error(`Origin ${origin} not allowed by CORS policy`)
    corsErr.status = 403
    return callback(corsErr)
  },
  credentials: true,
})

app.use((req, res, next) => {
  // A hosted checkout returns via a browser form, not a credentialed API request.
  // Allow only this navigation. The route still verifies the signature and booking.
  if (
    req.method === 'POST' &&
    req.path === '/api/mentors/jazzcash/return' &&
    req.is('application/x-www-form-urlencoded') &&
    req.headers.origin?.startsWith('https://') &&
    req.headers.origin === parseOrigin(process.env.JAZZCASH_PAYMENT_URL)
  ) {
    return next()
  }
  return apiCors(req, res, next)
})

app.use(express.json({ limit: '1mb' }))
app.use('/api', validateDocument)

// Assign request ID and structured HTTP logging (silent in test)
app.use(requestId)
app.use(requestLogger)

// Sentry request handler (no-op when SENTRY_DSN not set)
app.use(sentryRequestHandler())

// Global API rate limiter for DoS protection across all endpoints (health/ready probes exempt)
const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || req.path === '/ready',
  message: { message: 'Too many requests from this IP. Please slow down and try again shortly.' },
})

// Auth rate limiter to protect brute force on authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' },
})

app.use('/api', globalApiLimiter)

// Wait for MongoDB before routing requests in Vercel's exported Express app.
app.use('/api', async (req, res, next) => {
  if (!isVercel || req.method === 'OPTIONS') return next()
  if (dbInitialized && mongoose.connection.readyState === 1) return next()

  try {
    if (!dbInitializationPromise) {
      dbInitializationPromise = connectDb()
        .then(() => {
          dbInitialized = true
        })
        .finally(() => {
          dbInitializationPromise = null
        })
    }
    await dbInitializationPromise
    return next()
  } catch (error) {
    logger.error({ err: error }, 'Database connection failed')
    return res.status(503).json({ message: 'Database is temporarily unavailable.' })
  }
})

// Comprehensive Health Check (includes DB status)
app.get('/api/health', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1
  return res.status(isDbConnected ? 200 : 503).json({
    ok: isDbConnected,
    service: 'business-craft-guide-api',
    database: isDbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  })
})

// Readiness probe — suitable for Docker HEALTHCHECK and Kubernetes readinessProbe
app.get('/api/ready', (req, res) => {
  const dbOk = mongoose.connection.readyState === 1
  const secret = process.env.JWT_SECRET || ''
  const jwtOk =
    secret.length >= 32 && !/replace-with|your-secret|placeholder|change-me|secret123|example-secret/i.test(secret)

  const ready = dbOk && jwtOk
  return res.status(ready ? 200 : 503).json({ ready })
})

// SMTP email connectivity probe — admin only
app.get('/api/health/email', requireAuth, requireRole('admin'), async (req, res) => {
  const result = await verifyEmailHealth()
  return res.status(result.ok ? 200 : 503).json(result)
})

// Swagger / OpenAPI interactive documentation
const shouldEnableDocs = process.env.NODE_ENV !== 'production' || process.env.ENABLE_API_DOCS === 'true'
if (openApiSpec && shouldEnableDocs) {
  app.use(
    '/api/docs',
    (req, res, next) => {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:"
      )
      next()
    },
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
      customSiteTitle: 'Business Craft Guide API',
      swaggerOptions: { persistAuthorization: false },
    })
  )
  logger.info('[openapi] Swagger UI available at /api/docs')
}

app.use('/api/auth', authLimiter, authRoutes)
app.use('/api/security-check', securityCheckRoutes)
app.use('/api/advisor', advisorRoutes)
app.use('/api/roadmap', roadmapRoutes)
app.use('/api/mentors', mentorRoutes)
app.use('/api/compliance', complianceRoutes)
app.use('/api/templates', templateRoutes)
app.use('/api/regions', regionRoutes)
app.use('/api/capex', capexRoutes)
app.use('/api/outreach', outreachRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/users', userRoutes)
app.use('/api/support', supportRoutes)
app.use('/api/studio', studioRoutes)

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Endpoint not found' })
})

// Sentry error handler must be before the generic error handler
app.use(sentryErrorHandler())

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  // Client-side data errors from Mongoose / body parsing are 400s, not server faults.
  const isClientDataError =
    error?.name === 'ValidationError' || error?.name === 'CastError' || error?.type === 'entity.parse.failed'
  const status = error.status || error.statusCode || (isClientDataError ? 400 : 500)
  if (status >= 500) logger.error({ err: error, requestId: req.requestId }, 'Unhandled server error')
  const message =
    status >= 500
      ? 'Something went wrong on the server'
      : isClientDataError
        ? 'Invalid request data.'
        : status === 413
          ? 'Request exceeds the allowed size.'
          : error.message
  res.status(status).json({ message })
})

const port = Number(process.env.PORT || 5001)

if (process.env.NODE_ENV !== 'test' && isVercel) {
  initSentry().catch((error) => logger.error({ err: error }, 'Sentry initialization failed'))
}

if (process.env.NODE_ENV !== 'test' && !isVercel) {
  // Initialize Sentry before connecting (async, non-blocking)
  initSentry().then(async () => {
    try {
      await connectDb()

      let httpServer = null
      let shuttingDown = false

      const shutdown = async (signal) => {
        if (shuttingDown) return
        shuttingDown = true
        logger.info(`[server] Received ${signal}, closing HTTP server and background workers...`)
        try {
          if (httpServer) {
            await new Promise((resolve) => httpServer.close(() => resolve()))
          }
          const agenda = getAgenda()
          if (agenda) {
            await agenda.stop().catch(() => {})
          }
          await mongoose.connection.close(false).catch(() => {})
        } finally {
          if (signal === 'SIGUSR2') {
            process.kill(process.pid, 'SIGUSR2')
          } else {
            process.exit(0)
          }
        }
      }

      process.once('SIGTERM', () => shutdown('SIGTERM'))
      process.once('SIGINT', () => shutdown('SIGINT'))
      process.once('SIGUSR2', () => shutdown('SIGUSR2'))

      const startListening = (retried = false) => {
        const srv = app.listen(port, async () => {
          httpServer = srv
          startReminders()
          logger.info(`Business Craft Guide API listening on http://localhost:${port}`)
          // Start Agenda job queue; falls back to setInterval if queue fails
          try {
            await startComplianceQueue()
          } catch (queueErr) {
            logger.warn('[compliance] Agenda queue failed to start, falling back to setInterval: ' + queueErr.message)
            startComplianceWorker(3600000)
          }
        })

        // Mitigate Slowloris / slow-client DoS while allowing 60s AI & PDF requests
        srv.headersTimeout = 15_000
        srv.requestTimeout = 65_000
        srv.keepAliveTimeout = 65_000

        srv.on('error', (err) => {
          if (err.code === 'EADDRINUSE' && !retried) {
            logger.warn(`[server] Port ${port} busy during reload, retrying in 800ms...`)
            setTimeout(() => startListening(true), 800)
            return
          }
          if (err.code === 'EADDRINUSE') {
            logger.fatal(
              `[server] Port ${port} is already in use by another running instance. Stop the duplicate server process or change PORT in server/.env.`
            )
          } else {
            logger.fatal({ err }, '[server] HTTP server failed to start')
          }
          process.exit(1)
        })
      }

      startListening()
    } catch (error) {
      logger.fatal({ err: error }, 'Database connection failed')
      process.exit(1)
    }
  })
}

export { app }
export default app

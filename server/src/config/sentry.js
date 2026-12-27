/**
 * Sentry error tracking hook (optional, disabled unless SENTRY_DSN is configured)
 *
 * Usage:
 *   import { initSentry, sentryRequestHandler, sentryErrorHandler } from './config/sentry.js'
 *   initSentry(app)
 *   app.use(sentryRequestHandler())   <- before routes
 *   app.use(sentryErrorHandler())     <- after routes, before generic error handler
 *
 * No Sentry SDK is bundled as a hard dependency. The module dynamically imports
 * @sentry/node only when SENTRY_DSN is present, so the app starts cleanly without it.
 */
import { logger } from './logger.js'

let _Sentry = null

export async function initSentry() {
  const dsn = process.env.SENTRY_DSN
  if (!dsn) {
    logger.info('[sentry] SENTRY_DSN not set, error tracking is disabled')
    return
  }

  try {
    _Sentry = await import('@sentry/node')
    _Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || 'development',
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 0,
    })
    logger.info('[sentry] Sentry error tracking initialized')
  } catch (err) {
    logger.warn('[sentry] Failed to initialize Sentry (is @sentry/node installed?): ' + err.message)
    _Sentry = null
  }
}

/**
 * Returns the Sentry request handler Express middleware.
 * Resolves dynamically per request so async initSentry() wiring always takes effect.
 */
export function sentryRequestHandler() {
  let cachedHandler = null
  let cachedSentry = null
  return (req, res, next) => {
    if (_Sentry?.Handlers?.requestHandler) {
      if (cachedSentry !== _Sentry) {
        cachedSentry = _Sentry
        cachedHandler = _Sentry.Handlers.requestHandler()
      }
      return cachedHandler(req, res, next)
    }
    return next()
  }
}

/**
 * Returns the Sentry error handler Express middleware.
 * Supports both Sentry v7 (Handlers.errorHandler) and v8+ (captureException).
 * Resolves dynamically so async initSentry() takes effect after route mounting.
 */
export function sentryErrorHandler() {
  let cachedHandler = null
  let cachedSentry = null
  return (err, req, res, next) => {
    if (_Sentry?.Handlers?.errorHandler) {
      if (cachedSentry !== _Sentry) {
        cachedSentry = _Sentry
        cachedHandler = _Sentry.Handlers.errorHandler()
      }
      return cachedHandler(err, req, res, next)
    }
    if (_Sentry?.captureException) {
      const status = err?.status || err?.statusCode || 500
      if (status >= 500) {
        captureException(err, {
          requestId: req?.requestId,
          method: req?.method,
          path: req?.originalUrl || req?.url,
        })
      }
    }
    return next(err)
  }
}

/**
 * Capture a non-request exception manually (e.g. from background jobs).
 */
export function captureException(err, context) {
  if (_Sentry?.captureException) {
    _Sentry.withScope((scope) => {
      if (context) scope.setContext('details', context)
      _Sentry.captureException(err)
    })
  }
}

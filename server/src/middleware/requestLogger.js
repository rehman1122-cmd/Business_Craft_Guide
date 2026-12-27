/**
 * Request ID and Pino HTTP logging middleware
 *
 * - Assigns a unique X-Request-Id to every incoming request (uses header if
 *   already present, e.g. from an upstream load balancer).
 * - Attaches req.requestId for downstream code and audit log entries.
 * - Logs structured JSON: method, url, status, response time, request ID.
 * - Silent in test environments.
 */
import { randomUUID } from 'crypto'
import { pinoHttp } from 'pino-http'
import { logPath } from './requestPolicy.js'
import { logger } from '../config/logger.js'

const isTest = process.env.NODE_ENV === 'test'

// Assign request ID middleware (runs before pino-http so the ID is available)
export function requestId(req, res, next) {
  // Reuse an upstream ID only if it looks like one; anything else (oversized or odd characters)
  // is replaced so clients cannot inject arbitrary text into logs and response headers.
  const incoming = req.headers['x-request-id']
  const id = typeof incoming === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(incoming) ? incoming : randomUUID()
  req.requestId = id
  res.setHeader('X-Request-Id', id)
  next()
}

// Pino-HTTP logging middleware
export const requestLogger = isTest
  ? (_req, _res, next) => next() // no-op in tests
  : pinoHttp({
      logger,
      // Attach request ID to every log line
      genReqId: (req) => req.requestId,
      // Customize log level based on status code
      customLogLevel(_req, res, err) {
        if (err || res.statusCode >= 500) return 'error'
        if (res.statusCode >= 400) return 'warn'
        return 'info'
      },
      // Suppress health/ready polling from logs to reduce noise
      autoLogging: {
        ignore: (req) => req.url === '/api/health' || req.url === '/api/ready',
      },
      // Serializers strip sensitive fields from logged objects
      serializers: {
        req(req) {
          return {
            id: req.id,
            method: req.method,
            url: logPath(req.url),
            remoteAddress: req.remoteAddress,
          }
        },
        res(res) {
          return { statusCode: res.statusCode }
        },
      },
    })

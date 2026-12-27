/**
 * Pino structured logger
 * - In production: JSON output for log aggregation pipelines
 * - In development: pretty-printed output for readability
 * - In test: silent (no output) to keep test runner clean
 *
 * All log entries include a request ID when used via requestLogger middleware.
 */
import { createRequire } from 'node:module'
import pino from 'pino'

const isDev = process.env.NODE_ENV === 'development'
const isTest = process.env.NODE_ENV === 'test'

// pino-pretty is a dev dependency. Use it only when it is installed, so a server started with
// NODE_ENV=development but production dependencies still boots (and logs JSON) instead of crashing.
function hasPrettyTransport() {
  try {
    createRequire(import.meta.url).resolve('pino-pretty')
    return true
  } catch {
    return false
  }
}

export const logger = pino({
  level: isTest ? 'silent' : process.env.LOG_LEVEL || 'info',
  ...(isDev && hasPrettyTransport()
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
  base: {
    service: 'business-craft-guide-api',
    env: process.env.NODE_ENV || 'development',
  },
  redact: {
    // Prevent secrets from ever appearing in log output
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-api-key"]',
      'req.headers["x-gemini-key"]',
      'body.password',
      'body.credential',
      'body.nonce',
      'body.newPassword',
      'body.refreshToken',
      'body.apiKey',
    ],
    censor: '[REDACTED]',
  },
})

/**
 * Shared bootstrap for the database-free unit test suite.
 *
 * Import this module FIRST in every unit test file: ES module imports are evaluated in
 * order, so the environment below is in place before src/index.js or any service reads it.
 *
 * Mongoose command buffering is disabled so any model call that a test forgot to stub
 * fails immediately instead of hanging for 10 seconds waiting for a connection.
 */
import mongoose from 'mongoose'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = process.env.JWT_SECRET || 'unit-test-access-secret-0123456789abcdef'
process.env.JWT_REFRESH_SECRET = 'unit-test-refresh-secret-0123456789abcdef'
process.env.LOG_LEVEL = 'silent'
// Blank (rather than delete) provider settings: src/index.js loads dotenv, which never
// overrides a variable that already exists, so a developer's server/.env cannot make the
// unit suite send real e-mail or call a live AI provider.
for (const key of [
  'EMAIL_PROVIDER',
  'GMAIL_CLIENT_ID',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_REFRESH_TOKEN',
  'GMAIL_USER',
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'GEMINI_API_KEY',
  'GROQ_API_KEY',
  'DEEPSEEK_API_KEY',
  'OPENROUTER_API_KEY',
  'OPENAI_API_KEY',
  'AI_PROVIDER',
  'AI_MODEL',
  'JAZZCASH_MERCHANT_ID',
  'JAZZCASH_PASSWORD',
  'JAZZCASH_INTEGRITY_SALT',
  'JAZZCASH_PAYMENT_URL',
  'PUBLIC_API_URL',
  'ZOOM_ACCOUNT_ID',
  'ZOOM_CLIENT_ID',
  'ZOOM_CLIENT_SECRET',
  'ZOOM_HOST_USER_ID',
  'SENTRY_DSN',
  'TRUST_PROXY',
  'AI_ANON_DAILY_QUOTA',
  'AI_USER_DAILY_QUOTA',
  'CLIENT_ORIGIN',
  'ADDITIONAL_ALLOWED_ORIGINS',
]) {
  process.env[key] = ''
}
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/unit-tests-never-connect'

mongoose.set('bufferCommands', false)

/**
 * Builds a thenable stand-in for a Mongoose Query. Chain methods (select, populate,
 * sort, limit, skip, lean) return the same object; awaiting it resolves to `value`.
 * The calls made on it are recorded for assertions.
 */
export function q(value) {
  const calls = []
  const chain = {
    calls,
    then(resolve, reject) {
      return Promise.resolve(typeof value === 'function' ? value() : value).then(resolve, reject)
    },
    catch(reject) {
      return Promise.resolve(value).catch(reject)
    },
  }
  for (const method of ['select', 'populate', 'sort', 'limit', 'skip', 'lean', 'exec', 'session']) {
    chain[method] = (...args) => {
      calls.push([method, ...args])
      return chain
    }
  }
  return chain
}

export const oid = () => new mongoose.Types.ObjectId()

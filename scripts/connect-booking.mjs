import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync, unlinkSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const { parse } = createRequire(new URL('../server/package.json', import.meta.url))('dotenv')
const sandbox = 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform'
const groups = {
  jazzcash: ['JAZZCASH_MERCHANT_ID', 'JAZZCASH_PASSWORD', 'JAZZCASH_INTEGRITY_SALT'],
  zoom: ['ZOOM_ACCOUNT_ID', 'ZOOM_CLIENT_ID', 'ZOOM_CLIENT_SECRET', 'ZOOM_HOST_USER_ID'],
}

export function configure(file, service, values) {
  const current = readFileSync(file, 'utf8')
  const env = parse(current)
  const names = service === 'prepare' ? [] : groups[service]
  if (!Array.isArray(names) || names.length !== values.length) throw new Error('Invalid setup input.')
  if (env.MENTOR_PAYOUTS_MANUAL === 'true' || env.NODE_ENV === 'production')
    throw new Error('This setup is for local use with booking paused.')
  if (names.some((name) => env[name])) throw new Error('Existing credentials were kept. Check the server settings.')
  const changes = new Map()
  if (service !== 'zoom') {
    if (env.JAZZCASH_PAYMENT_URL && env.JAZZCASH_PAYMENT_URL !== sandbox)
      throw new Error('A different gateway is already configured.')
    if (!env.JAZZCASH_PAYMENT_URL && groups.jazzcash.some((name) => env[name]))
      throw new Error('Existing merchant credentials need manual review.')
    changes.set('JAZZCASH_PAYMENT_URL', sandbox)
  }
  names.forEach((name, i) => {
    const value = values[i].trim()
    if (
      !value ||
      /[\x00-\x1f\x7f]/.test(value) ||
      value.length > 512 ||
      /^(?:your[_-]|replace[_-]|placeholder)/i.test(value)
    )
      throw new Error('Paste one valid value per field.')
    changes.set(name, value)
  })
  let output = current
  for (const [key, value] of changes) {
    if (env[key] === value) continue
    const quote = ["'", '"', '`'].find((symbol) => !value.includes(symbol))
    if (!quote) throw new Error('Unsupported value format.')
    const pattern = new RegExp('^[ \\t]*(?:export[ \\t]+)?' + key + '[ \\t]*=.*$', 'gm')
    const line = key + '=' + quote + value + quote
    if ((output.match(pattern) || []).length > 1) throw new Error('Duplicate setting found.')
    output = pattern.test(output) ? output.replace(pattern, () => line) : output.trimEnd() + '\n' + line + '\n'
  }
  const parsed = parse(output)
  if (Object.entries({ ...env, ...Object.fromEntries(changes) }).some(([key, value]) => parsed[key] !== value))
    throw new Error('Unable to preserve all settings.')
  if (output === current) return
  const temp = new URL('.env.' + randomUUID() + '.tmp', file)
  try {
    writeFileSync(temp, output, { mode: 0o600, flag: 'wx' })
    if (readFileSync(file, 'utf8') !== current) throw new Error('Settings changed during setup. Try again.')
    renameSync(temp, file)
  } finally {
    try {
      unlinkSync(temp)
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const values = process.argv[2] === 'prepare' ? [] : readFileSync(0, 'utf8').replace(/\0$/, '').split('\0')
    configure(new URL('../server/.env', import.meta.url), process.argv[2], values)
    console.log(
      'Local settings saved. Restart the server to apply them. No external request was sent. Booking is paused.'
    )
  } catch (error) {
    console.error(error.code ? 'Could not read or save server settings.' : error.message)
    process.exitCode = 1
  }
}

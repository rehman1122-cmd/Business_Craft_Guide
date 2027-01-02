import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const require = createRequire(import.meta.url)
const express = require('../../server/node_modules/express')
const app = express()
const dist = fileURLToPath(new URL('../dist', import.meta.url))
app.get('/api/regions', (_req, res) =>
  res.json({ regions: [{ id: 'test-region', name: 'Lahore', province: 'Punjab' }] })
)
app.get('/api/security-check', (_req, res) => res.json({ required: false }))
app.get('/api/auth/google/config', (_req, res) => res.json({ clientId: null }))
app.use('/api', (_req, res) => res.status(404).json({ message: 'Not available in this test' }))
app.use(express.static(dist))
app.get('*', (_req, res) => res.sendFile(join(dist, 'index.html')))
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = `http://127.0.0.1:${server.address().port}`
let browser
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' })
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' })
  await context.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(origin + '/login')
  await page.getByRole('heading', { name: 'Sign in to Business Craft Guide.' }).waitFor()
  await page.getByRole('button', { name: 'Switch to Urdu (RTL)' }).click()
  await page.getByRole('heading', { name: 'بزنس کرافٹ گائیڈ میں سائن اِن کریں۔' }).waitFor()
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl')
  for (const selector of ['h1', 'input[type=email]', 'button']) {
    assert.match(await page.locator(selector).first().evaluate((element) => getComputedStyle(element).fontFamily), /Noto Nastaliq Urdu/)
  }
  await page.locator('input[type=email]').fill('founder@example.invalid')
  await page.getByRole('button', { name: 'انگریزی میں تبدیل کریں' }).click()
  assert.equal(await page.locator('input[type=email]').inputValue(), 'founder@example.invalid')
  await page.getByRole('button', { name: 'Switch to Urdu (RTL)' }).click()
  await page.getByRole('link', { name: 'مفت اکاؤنٹ بنائیں' }).click()
  await page.getByRole('heading', { name: 'اپنے آغاز کا انتخاب کریں۔' }).waitFor()
  await page.getByText('بانی', { exact: true }).first().waitFor()
  await page.getByLabel('آپ کا نام', { exact: true }).fill('A founder name')
  await page.getByRole('button', { name: 'انگریزی میں تبدیل کریں' }).click()
  assert.equal(await page.getByLabel('Your name', { exact: true }).inputValue(), 'A founder name')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true)
  await page.getByRole('button', { name: 'Switch to Urdu (RTL)' }).click()
  await page.goto(origin + '/faq')
  await page.getByText('بزنس کرافٹ گائیڈ کیا ہے اور چار مرحلوں کا روڈ میپ کیسے کام کرتا ہے؟').waitFor()
  await page.getByText(/یہ پلیٹ فارم پاکستانی کاروباری بانیوں کو چار مراحل میں رہنمائی دیتا ہے/).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true)
  assert.deepEqual(errors, [])
  console.log('Urdu sign-in, registration, language switching, preserved input and mobile layout passed.')
} finally {
  if (browser) await browser.close()
  await new Promise((resolve) => server.close(resolve))
}

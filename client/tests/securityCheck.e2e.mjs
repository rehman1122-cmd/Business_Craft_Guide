import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright-core'

process.env.NODE_ENV = 'test'
process.env.REQUIRE_SECURITY_CHECK = 'true'
process.env.EXPOSE_DEV_OTP = 'true'
process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null'
process.env.JWT_SECRET = randomUUID() + '-' + randomUUID()
process.env.JWT_REFRESH_SECRET = randomUUID() + '-' + randomUUID()

assert.match(
  process.env.MONGO_URI || '',
  /^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/\w*test\w*$/,
  'Use a disposable local test database'
)

const express = createRequire(new URL('../../server/package.json', import.meta.url))('express')
const { app } = await import('../../server/src/index.js')
const { connectDb } = await import('../../server/src/config/db.js')
const { runProductionBootstrap } = await import('../../server/src/seed/bootstrapProduction.js')
const { User } = await import('../../server/src/models/User.js')
const { createChallengeForCode, resetSecurityCheckCacheForTest } =
  await import('../../server/src/utils/securityCheck.js')

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const conn = await connectDb()
let browser
let server
const errors = []
const testEmail = `e2e-sec-${randomUUID()}@example.pk`
const testPassword = 'StrongPassword123!'

try {
  await runProductionBootstrap({})
  await User.create({
    name: 'E2E Security Tester',
    email: testEmail,
    password: testPassword,
    role: 'founder',
    isEmailVerified: true,
  })

  app.use(express.static(dist))
  app.get('*', (_req, res) => res.sendFile(join(dist, 'index.html')))
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port

  browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  })

  async function newPage() {
    const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' })
    await context.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(origin + '/')
        ? route.continue()
        : route.abort()
    )
    await context.addInitScript(() => localStorage.setItem('bcg_cookie_consent', JSON.stringify({ type: 'essential' })))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) {
        errors.push(`console.error: ${msg.text()}`)
      }
    })
    return page
  }

  // 1. Live unmodified /api/security-check UI checks on Login, Dark Mode, Refresh Button, Contact, Register
  {
    const page = await newPage()
    await page.goto(origin + '/login')
    const img = page.locator('img[alt="Case-sensitive security check characters"]')
    await img.waitFor({ state: 'visible' })

    const lightImgSrc = await img.getAttribute('src')
    assert.ok(lightImgSrc?.startsWith('data:image/svg+xml;base64,'), 'Light mode SVG should load cleanly')
    const decodedLight = await img.evaluate((el) => el.complete && el.naturalWidth > 0)
    assert.equal(decodedLight, true, 'SVG challenge image must decode with non-zero width in Chrome')

    // Toggle dark mode and confirm dark SVG variant renders
    await page.getByRole('button', { name: /Switch to dark mode/i }).click()
    const darkImgSrc = await img.getAttribute('src')
    assert.ok(darkImgSrc?.startsWith('data:image/svg+xml;base64,') && darkImgSrc !== lightImgSrc)
    const decodedDark = await img.evaluate((el) => el.complete && el.naturalWidth > 0)
    assert.equal(decodedDark, true, 'Dark mode SVG challenge image must decode cleanly')

    // Click Refresh button and verify new challenge image replaces the old one
    const refreshRespPromise = page.waitForResponse((r) => r.url().includes('/api/security-check'))
    await page.getByRole('button', { name: 'Refresh security check' }).click()
    const refreshResp = await refreshRespPromise
    assert.equal(refreshResp.status(), 200)
    const refreshedSrc = await img.getAttribute('src')
    assert.notEqual(refreshedSrc, darkImgSrc)

    // Verify space-padded paste normalization in input
    const secInput = page.getByLabel('Enter security check code')
    await secInput.fill('  Ab2dE  ')
    assert.equal(await secInput.inputValue(), 'Ab2dE')

    // Check Forgot Password screen also renders SecurityCheck
    await page.getByRole('button', { name: 'Forgot password?' }).click()
    await img.waitFor({ state: 'visible' })
    assert.equal(await img.evaluate((el) => el.complete && el.naturalWidth > 0), true)

    await page.goto(origin + '/register')
    await img.waitFor({ state: 'visible' })
    assert.equal(await img.evaluate((el) => el.complete && el.naturalWidth > 0), true)

    await page.goto(origin + '/contact')
    await img.waitFor({ state: 'visible' })
    assert.equal(await img.evaluate((el) => el.complete && el.naturalWidth > 0), true)
    await page.context().close()
    console.log(
      'Verified real Chromium SVG rendering, dark/light themes, refresh, and paste handling across all 4 forms.'
    )
  }

  // 2. End-to-End enforcement & automatic refresh on wrong case, then valid login + Business Model & Levels check
  {
    resetSecurityCheckCacheForTest()
    let fixtureCount = 0
    const fixtureCodes = ['Ab2dE', 'Mn4Qr', 'Rt7Bm', 'De6Mq']
    const page = await newPage()
    await page.route(origin + '/api/security-check', async (route) => {
      const code = fixtureCodes[fixtureCount % fixtureCodes.length]
      fixtureCount++
      const ch = createChallengeForCode(code)
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          required: true,
          challengeToken: ch.challengeToken,
          expiresInSeconds: ch.expiresInSeconds,
          darkImage: ch.darkImage,
          lightImage: ch.lightImage,
        }),
      })
    })

    await page.goto(origin + '/login')
    await page.locator('input[type="email"]').fill(testEmail)
    await page.locator('input[type="password"]').fill(testPassword)
    const secInput = page.getByLabel('Enter security check code')

    // Wrong case must be rejected with 400 and auto-refresh challenge + clear input
    await secInput.fill('ab2de')
    const failRespPromise = page.waitForResponse((r) => r.url() === origin + '/api/auth/login')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    const failResp = await failRespPromise
    assert.equal(failResp.status(), 400)
    await page.getByText(/Incorrect security check code/i).waitFor({ state: 'visible' })
    assert.equal(fixtureCount >= 2, true, 'Failed captcha should trigger automatic refresh')
    assert.equal(await secInput.inputValue(), '', 'Input should clear on refreshed challenge')

    // Correct next challenge code ('Mn4Qr') with surrounding spaces signs user in cleanly
    await secInput.fill(' Mn4Qr ')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.waitForURL(origin + '/app/founder')

    // Also verify Sector Studies Business Levels & Business Model Canvas in real browser
    await page.goto(origin + '/app/studies')
    await page.getByRole('heading', { name: /Sector studies & business models/i }).waitFor({ state: 'visible' })
    await page.getByRole('button', { name: /Medium \(1\.75×\)/i }).click()
    await page
      .getByRole('button', { name: /View Business Model Canvas/i })
      .first()
      .click()
    await page.getByText(/Professional Business Model Canvas/i).waitFor({ state: 'visible' })
    await page.getByRole('button', { name: 'Close', exact: true }).click()

    await page.context().close()
    console.log('Verified case-sensitive rejection, auto-refresh, valid sign-in, and Sector Business Models E2E.')
  }

  // 3. End-to-End Contact form security check enforcement
  {
    resetSecurityCheckCacheForTest()
    const page = await newPage()
    await page.route(origin + '/api/security-check', async (route) => {
      const ch = createChallengeForCode('Gh5Tn')
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ required: true, ...ch }),
      })
    })
    await page.goto(origin + '/contact')
    await page.locator('#contact-name').fill('Hassan Raza')
    await page.locator('#contact-email').fill('hassan@example.pk')
    await page.locator('#contact-subject').fill('Scale Plan Question')
    await page.locator('#contact-message').fill('Looking to evaluate the Medium enterprise tier CapEx model.')
    await page.getByLabel('Enter security check code').fill('Gh5Tn')
    const contactRespPromise = page.waitForResponse((r) => r.url() === origin + '/api/support/contact')
    await page.getByRole('button', { name: /Submit Support Ticket/i }).click()
    const contactResp = await contactRespPromise
    assert.equal(contactResp.status(), 201)
    await page.getByRole('heading', { name: 'Message Dispatched' }).waitFor({ state: 'visible' })
    await page.context().close()
    console.log('Verified Contact page SecurityCheck end-to-end submission.')
  }

  assert.deepEqual(errors, [], 'Unexpected browser errors: ' + errors.join('; '))
  console.log('ALL SECURITY CHECK E2E BROWSER TESTS PASSED!')
} finally {
  if (browser) await browser.close()
  if (server) await new Promise((resolve) => server.close(resolve))
  await User.deleteMany({ email: testEmail }).catch(() => {})
  await conn?.close().catch(() => {})
}

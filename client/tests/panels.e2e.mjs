import assert from 'node:assert/strict'
import crypto, { randomUUID } from 'node:crypto'
import { mock } from 'node:test'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright-core'

process.env.NODE_ENV = 'test'
process.env.REQUIRE_ADMIN_2FA = 'true'
process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null'
process.env.JWT_SECRET = randomUUID()
process.env.JWT_REFRESH_SECRET = randomUUID()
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
const { MentorProfile } = await import('../../server/src/models/MentorProfile.js')
const dist = process.env.STUDIO_DIST || fileURLToPath(new URL('../dist', import.meta.url))
const conn = await connectDb()
let browser, server
const password = randomUUID()
const accounts = Object.fromEntries(
  ['applicant', 'member', 'founder', 'admin', 'consultant'].map((role) => [role, randomUUID() + '@example.invalid'])
)
const errors = []
try {
  await runProductionBootstrap({})
  for (const role of ['member', 'founder', 'admin', 'consultant']) {
    await User.create({ name: 'Test ' + role, role, email: accounts[role], password, isEmailVerified: true })
  }
  app.use(express.static(dist))
  app.get('*', (_req, res) => res.sendFile(join(dist, 'index.html')))
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  })
  async function visit(path, width = 1366) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' })
    await context.route('**/*', (r) =>
      r
        .request()
        .url()
        .startsWith(origin + '/')
        ? r.continue()
        : r.abort()
    )
    await context.addInitScript(() => localStorage.setItem('bcg_cookie_consent', JSON.stringify({ type: 'essential' })))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.url().startsWith(origin + '/api/') && r.status() >= 400)
        errors.push(r.status() + ' ' + new URL(r.url()).pathname)
    })
    await page.goto(origin + path)
    return page
  }
  const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
  async function credentials(p, key) {
    await p.locator('input[type=email]').fill(accounts[key])
    await p.locator('input[type=password]').fill(password)
  }
  async function login(key, role = key, width) {
    const p = await visit('/login', width)
    await credentials(p, key)
    const fixed = key === 'admin' ? mock.method(crypto, 'randomInt', () => 731629) : null
    await button(p, 'Sign in').click()
    if (fixed) {
      await p.getByText('Confirm admin sign-in').waitFor()
      fixed.mock.restore()
      assert.equal(await p.evaluate(() => localStorage.getItem('bcg_token')), null)
      await p.locator('input[autocomplete=one-time-code]').fill('731629')
      await button(p, 'Verify and sign in').click()
    }
    await p.waitForURL(origin + '/app/' + role)
    await p
      .locator('main')
      .getByText(new RegExp('^' + role + ' panel$', 'i'))
      .first()
      .waitFor()
    console.log('Signed in to', role, 'panel')
    // Check translated panels in a disposable account without changing stored user data.
    const originalViewport = p.viewportSize()
    await p.evaluate(() => localStorage.setItem('bcg_lang', 'ur'))
    await p.reload()
    await p.waitForFunction(() => document.documentElement.dir === 'rtl')
    await p.locator('main').waitFor()
    assert.match(await p.locator('main').innerText(), /[\u0600-\u06ff]/u)
    await p.setViewportSize({ width: 375, height: 812 })
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'Urdu mobile overflow: ' + role)
    await p.setViewportSize(originalViewport)
    await p.evaluate(() => localStorage.setItem('bcg_lang', 'en'))
    await p.reload()
    await p.waitForFunction(() => document.documentElement.dir === 'ltr')
    return p
  }
  // Simulate only the two Google boundaries. Exercise the real app, database and session code.
  const { OAuth2Client } = createRequire(new URL('../../server/package.json', import.meta.url))('google-auth-library')
  process.env.GOOGLE_CLIENT_ID = 'test.apps.googleusercontent.com'
  const googleSub = randomUUID()
  const verification = mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken }) => ({
    getPayload: () => ({ sub: googleSub, email: accounts.founder, email_verified: true, nonce: idToken }),
  }))
  const googlePage = await visit('/', 375)
  await googlePage.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.google={accounts:{id:{
      initialize(options){this.options=options},
      renderButton(node,settings){
        const btn=document.createElement('button')
        btn.type='button'
        btn.textContent=settings.text
        btn.onclick=()=>this.options.callback({credential:this.options.nonce})
        node.appendChild(btn)
      }
    }}}`,
    })
  )
  await googlePage.goto(origin + '/register')
  const terms = googlePage.getByRole('checkbox', { name: /I agree to the Terms/ })
  const termsHint = googlePage.getByText('Review and accept the terms above to continue with Google.')
  const googleControl = googlePage.getByText('continue_with', { exact: true })
  await termsHint.waitFor()
  await googleControl.waitFor()
  assert.ok(await googleControl.evaluate((node) => Boolean(node.closest('[inert]'))))
  await terms.check()
  await termsHint.waitFor({ state: 'hidden' })
  assert.equal(await googleControl.evaluate((node) => Boolean(node.closest('[inert]'))), false)
  await terms.uncheck()
  await termsHint.waitFor()
  await googlePage.goto(origin + '/login')
  await button(googlePage, 'continue_with').waitFor()
  assert.equal(await googlePage.getByText('or sign in with email', { exact: true }).count(), 0)
  await button(googlePage, 'continue_with').click()
  await googlePage.getByLabel('Business Craft Guide password', { exact: true }).fill(password)
  await button(googlePage, 'Link account and sign in').click()
  await googlePage.waitForURL(origin + '/app/founder')
  await googlePage.setViewportSize({ width: 1366, height: 900 })
  const signOut = googlePage.waitForResponse((r) => r.url() === origin + '/api/auth/logout')
  await button(googlePage, 'Sign out').click()
  assert.ok((await signOut).ok())
  await googlePage.context().close()
  verification.mock.restore()
  process.env.GOOGLE_CLIENT_ID = ''
  console.log('Passed mobile Google button, account linking and founder session with simulated Google.')
  async function mobile(p) {
    await p.setViewportSize({ width: 375, height: 812 })
    await p.evaluate(() => document.fonts.ready)
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
      console.error(
        'Overflow',
        await p.evaluate(() =>
          [...document.querySelectorAll('main,main *,header,header *')]
            .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
            .slice(0, 6)
            .map((el) => [el.tagName, el.className, el.getBoundingClientRect().right])
        )
      )
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      true,
      'Mobile overflow on ' + p.url()
    )
  }
  const member = await login('member', 'member', 375)
  await mobile(member)
  for (const route of ['admin', 'mentor', 'founder', 'studio', 'roadmap']) {
    await member.goto(origin + '/app/' + route)
    await member.waitForURL(origin + '/app/member')
    await button(member, 'Switch to Founder').waitFor()
  }
  await member.goto(origin + '/app/mentors')
  await button(member, 'Mentor Directory').waitFor()
  assert.equal(await member.locator('a[href="/app/mentor"]').count(), 0)
  await member.goto(origin + '/app/member')
  await button(member, 'Switch to Founder').click()
  await member.waitForURL(origin + '/app/founder')
  await member.context().close()
  const founder = await login('founder')
  await founder.evaluate(() => localStorage.setItem('bcg_lang', 'ur'))
  await founder.goto(origin + '/app/roadmap')
  await founder.getByText('مرحلہ ۱: توثیق', { exact: true }).first().waitFor()
  await founder.getByText('گاہک کے مسئلے اور ادائیگی کی آمادگی کی جانچ', { exact: true }).first().waitFor()
  await founder.evaluate(() => localStorage.setItem('bcg_lang', 'en'))
  await founder.goto(origin + '/app/founder')
  const device = await login('founder')
  await device.goto(origin + '/app/settings')
  await button(device, 'Active Sessions').click()
  await button(device, 'Sign out this browser').waitFor()
  await mobile(device)
  await device.context().close()
  await founder.goto(origin + '/app/settings')
  await button(founder, 'Active Sessions').click()
  await button(founder, 'Sign out this browser').click()
  await founder.getByText('Signed out of that browser.').waitFor()
  await founder.goto(origin + '/app/founder')
  const review = founder.getByRole('region', { name: 'Readiness review' })
  await review.locator('summary').click()
  assert.equal(await review.locator('details li').count(), 8)
  await review.locator('select').selectOption({ index: 1 })
  await review.getByText(/Current 0\/100 → Projected 25\/100/).waitFor()
  await mobile(founder)
  await founder.evaluate(() => {
    window.print = () => {}
  })
  await button(founder, 'Print review or save PDF').click()
  const report = await founder.locator('.venture-print').textContent()
  assert.ok(report.includes('0/100 · Foundation'))
  assert.ok(!report.includes('Projected 25'))
  await founder.emulateMedia({ media: 'print' })
  assert.ok(await founder.locator('#root').isHidden())
  assert.equal((await founder.pdf({ format: 'A4' })).subarray(0, 4).toString(), '%PDF')
  await founder.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await founder.emulateMedia({ media: 'screen' })
  await founder.route('**/api/roadmap/business-plan/export', (r) => r.abort())
  await button(founder, 'Download business plan PDF').click()
  await founder.getByRole('alert').first().waitFor()
  assert.ok(await review.isVisible())
  await founder.route('**/api/dashboard/venture-summary', (r) => r.abort())
  await founder.reload()
  await button(founder, 'Retry dashboard').waitFor()
  assert.equal(await founder.getByText('0/100', { exact: true }).count(), 0)
  await founder.unroute('**/api/dashboard/venture-summary')
  await button(founder, 'Retry dashboard').click()
  await review.waitFor()
  await founder.route('**/api/advisor/chat', (r) =>
    r.fulfill({ json: { text: '### Sample\n**Margin** <b>retail</b> & wholesale' } })
  )
  await founder.goto(origin + '/app/advisor')
  const prompt = founder.getByPlaceholder(/Ask about business models/)
  await prompt.fill('Explain gross margin')
  await prompt.press('Enter')
  const reply = founder.locator('main .advisor-prose').filter({ hasText: 'wholesale' })
  await reply.waitFor()
  assert.ok((await reply.textContent()).includes('<b>retail</b>'))
  assert.equal(await reply.locator('b').count(), 0)
  assert.equal(await reply.locator('strong').textContent(), 'Margin')
  await founder.unroute('**/api/advisor/chat')
  const language = founder.locator('main').getByRole('combobox', { name: 'Response language' })
  const requests = []
  await founder.route('**/api/advisor/chat', async (route) => {
    const { language, message } = route.request().postDataJSON()
    requests.push({ language, message })
    const text = { Urdu: 'پہلا گاہک', 'Roman Urdu': 'Pehla grahak', English: 'First customer', Auto: 'خودکار جواب' }[
      language
    ]
    await route.fulfill({ json: { text, provider: 'Demo' } })
  })
  await language.selectOption('Urdu')
  await founder.getByText('آپ کس فیصلے میں مدد چاہتے ہیں؟').waitFor()
  assert.equal(requests.length, 0)
  await button(founder, 'پچھلے سوال کا جواب اردو میں لیں').click()
  const urdu = founder.locator('main .advisor-prose').filter({ hasText: 'پہلا گاہک' })
  await urdu.waitFor()
  assert.equal(await urdu.evaluate((el) => getComputedStyle(el).direction), 'rtl')
  assert.deepEqual(requests, [{ language: 'Urdu', message: 'Explain gross margin' }])
  await mobile(founder)
  await founder.reload()
  assert.equal(await language.inputValue(), 'Urdu')
  await button(founder, 'Open AI Business Advisor').click()
  const widgetLanguage = founder.getByRole('combobox', { name: 'Chat language' })
  assert.equal(await widgetLanguage.inputValue(), 'Urdu')
  await widgetLanguage.selectOption('Roman Urdu')
  assert.equal(await language.inputValue(), 'Roman Urdu')
  const widgetInput = founder.getByPlaceholder(/Karobar, kharch/).last()
  await widgetInput.fill('Test a sale')
  await widgetInput.press('Enter')
  await founder.locator('.advisor-prose').filter({ hasText: 'Pehla grahak' }).waitFor()
  assert.equal(requests.at(-1).language, 'Roman Urdu')
  await button(founder, 'Close').click()
  await language.selectOption('English')
  await button(founder, 'Ask again in English').click()
  await founder.locator('main .advisor-prose').filter({ hasText: 'First customer' }).waitFor()
  await language.selectOption('Auto')
  await prompt.fill('میرا سوال')
  await prompt.press('Enter')
  await founder.getByText('خودکار جواب').waitFor()
  assert.deepEqual(
    requests.map((r) => r.language),
    ['Urdu', 'Roman Urdu', 'English', 'Auto']
  )
  await founder.setViewportSize({ width: 1366, height: 900 })
  console.log('Passed advisor scripts, saved selection, widget synchronization and language switching.')
  await founder.unroute('**/api/advisor/chat')
  const otherTab = await founder.context().newPage()
  otherTab.setDefaultTimeout(10000)
  await otherTab.goto(origin + '/app/founder')
  await otherTab.getByRole('region', { name: 'Readiness review' }).waitFor()
  await button(founder, 'Sign out').click()
  await otherTab.waitForURL(origin + '/login')
  console.log(
    'Passed readiness projections, actual-only PDF, failed export and summary recovery, plain-text rendering and cross-tab logout.'
  )
  await founder.context().close()
  const consultant = await login('consultant')
  assert.equal(await consultant.locator('a[href="/app/mentor"]').count(), 0)
  await consultant.context().close()
  process.env.REQUIRE_EMAIL_VERIFICATION = 'true'
  process.env.EXPOSE_DEV_OTP = 'false'
  const applicant = await visit('/register', 375)
  await applicant.locator('input[value=mentor]').check()
  await applicant.getByLabel('Your name', { exact: true }).fill('Test Applicant')
  await credentials(applicant, 'applicant')
  await applicant.locator('#register-terms').check()
  const generated = mock.method(crypto, 'randomInt', () => 654321)
  await button(applicant, 'Create Account').click()
  await applicant.getByRole('heading', { name: 'Verify your email' }).waitFor()
  generated.mock.restore()
  assert.equal(await applicant.evaluate(() => localStorage.getItem('bcg_token')), null)
  await applicant.locator('input[autocomplete="one-time-code"]').fill('654321')
  await button(applicant, 'Verify and sign in').click()
  await applicant.waitForURL(origin + '/app/mentors/onboard')
  for (const [key, value] of Object.entries({
    title: 'Retail coach',
    experience: '6 years',
    hourlyRate: '1500',
    expertiseTags: 'Retail, Growth',
    bio: 'I advise small retail businesses.',
  }))
    await applicant.locator('[name="' + key + '"]').fill(value)
  await button(applicant, 'Submit application').click()
  await applicant.getByText('Pending review', { exact: true }).waitFor()
  await mobile(applicant)
  const admin = await login('admin')
  await admin.getByText('Last sign-in · PKT', { exact: true }).waitFor()
  const row = admin.locator('tbody tr').filter({ hasText: accounts.applicant })
  await row.locator('time').waitFor()
  await button(admin, /^General Member/).click()
  await row.waitFor()
  await button(admin, /^Mentor Approvals/).click()
  await button(admin, 'Approve & Verify').click()
  await admin.getByText(/Mentor profile approved and verified/).waitFor()
  await button(admin, /^User Accounts/).click()
  await button(admin, /^Mentor \(/).click()
  await row.waitFor()
  assert.equal(await row.locator('select').inputValue(), 'mentor')
  await row.getByText('General Member', { exact: true }).first().waitFor()
  await mobile(admin)
  await button(applicant, 'Refresh status').click()
  await applicant.getByRole('link', { name: /Open Mentor panel/ }).click()
  await applicant.getByText('Working Hours & Availability').waitFor()
  await mobile(applicant)
  await applicant.getByLabel('Working day').selectOption('Sunday')
  await button(applicant, 'Add Slot').click()
  await button(applicant, /Remove Sunday/).waitFor()
  await applicant.context().close()
  const mentor = await login('applicant', 'mentor')
  await mentor.getByText('Working Hours & Availability').waitFor()
  await button(mentor, /Remove Sunday/).click()
  await button(mentor, /Remove Sunday/).waitFor({ state: 'detached' })
  assert.deepEqual(errors, [])
  console.log(
    'Passed panel redirects, mobile layouts, application review, role filters, login history and mentor access.'
  )
} catch (error) {
  console.error(errors)
  for (const ctx of browser?.contexts() || [])
    for (const p of ctx.pages()) console.error(p.url(), (await p.locator('body').innerText()).slice(0, 750))
  throw error
} finally {
  await browser?.close()
  if (server) await new Promise((resolve) => server.close(resolve))
  const ids = await User.find({ email: { $in: Object.values(accounts) } }).distinct('_id')
  await MentorProfile.deleteMany({ user: { $in: ids } })
  await User.deleteMany({ _id: { $in: ids } })
  await conn.close()
}

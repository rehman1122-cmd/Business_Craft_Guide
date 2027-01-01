import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { chromium, firefox, webkit } from 'playwright-core'

process.env.NODE_ENV = 'test'
process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null'
process.env.JWT_SECRET = randomUUID()
process.env.JWT_REFRESH_SECRET = randomUUID()
assert.match(
  process.env.MONGO_URI || '',
  /^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/\w*test\w*$/,
  'Use a disposable local test database'
)
const require = createRequire(import.meta.url)
const express = createRequire(new URL('../../server/package.json', import.meta.url))('express')
const { app } = await import('../../server/src/index.js')
const { connectDb } = await import('../../server/src/config/db.js')
const { runProductionBootstrap } = await import('../../server/src/seed/bootstrapProduction.js')
const { User } = await import('../../server/src/models/User.js')
const { signToken } = await import('../../server/src/middleware/auth.js')
const dist = process.env.STUDIO_DIST || fileURLToPath(new URL('../dist', import.meta.url))
const conn = await connectDb()
let browser, server, page, user
try {
  await runProductionBootstrap({})
  user = await User.create({
    email: randomUUID() + '@example.invalid',
    password: randomUUID(),
    name: 'Studio Tester',
    isEmailVerified: true,
    lastActiveAt: new Date(),
  })
  app.use(express.static(dist))
  app.get('*', (_req, res) => res.sendFile(join(dist, 'index.html')))
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const engine = process.env.STUDIO_BROWSER || 'chrome'
  const browserType = { chrome: chromium, firefox, webkit }[engine]
  assert.ok(browserType, 'Unknown STUDIO_BROWSER')
  console.log('Browser', engine)
  browser = await browserType.launch({
    headless: true,
    ...(engine === 'chrome'
      ? process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : { channel: 'chrome' }
      : {}),
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
    serviceWorkers: 'block',
    timezoneId: 'Asia/Karachi',
  })
  await context.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()))
  const errors = [],
    issues = []
  const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8')
  await context.addInitScript({ content: axe })
  async function audit(p, label) {
    await p.evaluate(async () => {
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === 1)
          .map((a) => a.finished.catch(() => {}))
      )
    })
    const violations = await p.evaluate(async () => {
      const results = await window.axe.run(document.querySelector('main'), {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return results.violations.map((v) => [
        v.id,
        v.impact,
        v.nodes.slice(0, 4).map((n) => [n.target.join(' '), n.failureSummary]),
      ])
    })
    if (violations.length) {
      issues.push({ label, violations })
      console.log('Check', label, JSON.stringify(violations))
    }
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
    assert.equal(overflow, false, 'horizontal overflow on ' + label)
  }
  page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error('Page error', e.message)
  })
  page.on('requestfailed', (r) => {
    if (r.url().includes('127.0.0.1')) console.log('Request failed', new URL(r.url()).pathname, r.failure()?.errorText)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('HTTP', r.status(), new URL(r.url()).pathname)
  })
  await page.addInitScript((value) => localStorage.setItem('bcg_token', value), signToken(user))
  await page.goto(origin + '/app/studio')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const visit = async (slug) => {
    await page.locator('nav[aria-label="Studio sections"] a[href="/app/studio/' + slug + '"]').click()
    await page.locator('main section h2').first().waitFor()
  }
  const saved = () => page.getByRole('status').filter({ hasText: 'Saved' }).first().waitFor()
  await btn('Essential Only').click()
  await btn('Find matches').click()
  await btn('Review Online tutoring').click()
  await audit(page, 'recommendations')
  if (process.env.STUDIO_ARTIFACTS) await page.screenshot({ path: join(process.env.STUDIO_ARTIFACTS, 'studio.png') })
  await field('Venture name').fill('Studio Tutors')
  await field('Monthly rent (PKR)').fill('1234')
  await page.getByLabel(/Consultancy & legal advice/).fill('3000')
  await page.getByLabel(/Social media content/).fill('0')
  await btn('+ Add an expense').click()
  await field('Expense name 1').fill('Annual audit')
  await page.getByRole('combobox', { name: /Frequency/ }).selectOption('annual')
  await field('Amount (PKR)').fill('12000')
  await btn('Start this business').click()
  await page.getByText('Financial model and roadmap created.', { exact: true }).waitFor()
  const profile = await conn.model('BusinessProfile').findOne({ user: user._id })
  const model = await conn.model('CapexModel').findOne({ user: user._id })
  assert.ok(model.region.equals(profile.region))
  assert.equal(model.result.monthly.rent, 1234)
  assert.equal(model.inputs.expenses.consultancy, 3000)
  assert.equal(model.inputs.expenses.socialMedia, 0)
  assert.equal(model.result.monthly.expenses.find((x) => x.label === 'Annual audit').monthlyAmount, 1000)
  assert.ok(await conn.model('UserTask').countDocuments({ user: user._id }))
  await page.goto(origin + '/app/roadmap')
  await btn('Review business plan').click()
  await btn('Edit & print PDF').click()
  const planText = page.getByRole('textbox', { name: /Editable draft/i })
  assert.match(await planText.inputValue(), /Executive Summary/)
  await planText.fill('Testing my plan')
  await btn('View original').click()
  await btn('Edit & print PDF').click()
  assert.equal(await planText.inputValue(), 'Testing my plan')
  await btn('Close business plan').click()
  await page.goto(origin + '/app/studio')
  await visit('risk')
  await field('Demand change (%)').fill('-100')
  await page.getByText('Realistic · edited').waitFor()
  await audit(page, 'risk')
  console.log('Business ranking, financial model, roadmap and stress test passed')
  await visit('money')
  await field('Description').fill('First sale')
  await field('Amount in PKR').fill('4200')
  await field('New paying customers').fill('1')
  await btn('Add transaction').click()
  await saved()
  await page.getByText('First sale', { exact: true }).waitFor()
  const [file] = await Promise.all([page.waitForEvent('download'), btn('Export Excel').click()])
  assert.equal((await readFile(await file.path())).subarray(0, 2).toString(), 'PK')
  assert.match(file.suggestedFilename(), /\.xlsx$/)
  if (process.env.STUDIO_ARTIFACTS) await file.saveAs(join(process.env.STUDIO_ARTIFACTS, 'ledger.xlsx'))
  await page.getByRole('status').filter({ hasText: 'Workbook downloaded' }).waitFor()
  await audit(page, 'cash')
  await visit('research')
  await field('Survey title').fill('Class interest')
  await field('Target price in PKR').fill('3500')
  await btn('Publish survey').click()
  const href = await page.locator('a[href*="/survey/"]').first().getAttribute('href')
  const anonymous = await browser.newContext({ serviceWorkers: 'block' })
  await anonymous.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()))
  await anonymous.addInitScript({ content: axe })
  const publicPage = await anonymous.newPage()
  publicPage.setDefaultTimeout(15000)
  await publicPage.setViewportSize({ width: 375, height: 812 })
  await publicPage.goto(href)
  assert.ok(await publicPage.evaluate(() => !localStorage.getItem('bcg_token')))
  await publicPage.getByRole('button', { name: 'Essential Only' }).click()
  await publicPage.getByLabel('What do you use today?').fill('Books')
  await publicPage.getByLabel('What would make you switch?').fill('Better practice')
  await publicPage.getByLabel('Maximum you would pay in PKR').fill('4000')
  await publicPage.getByLabel('Would you buy?').selectOption('Buy')
  await audit(publicPage, 'public mobile survey')
  await publicPage.getByRole('button', { name: 'Submit anonymously' }).click()
  await publicPage.getByText('Thank you.', { exact: false }).waitFor()
  await btn('Refresh').click()
  await page.getByText(/1\/500 anonymous/).waitFor()
  await btn('Close survey').click()
  await btn('Reopen survey').waitFor()
  await publicPage.reload()
  await publicPage.getByText('This survey is unavailable.').waitFor()
  await audit(page, 'research')
  console.log('Cash entry, Excel export, anonymous mobile submission and survey closure passed')
  await page.setViewportSize({ width: 390, height: 844 })
  await visit('stock')
  await field('Item or SKU').fill('Notebook')
  await btn('Add stock item').click()
  await page.getByText('Restock now').waitFor()
  await audit(page, 'mobile inventory')
  await btn('Edit').click()
  await field('On hand').fill('20')
  await btn('Save changes').click()
  await page.getByText(/20 × piece/).waitFor()
  await visit('directory')
  for (const [label, value] of [
    ['Supplier name', 'Paper shop'],
    ['City', 'Karachi'],
    ['Item or service', 'Paper'],
    ['Unit', 'ream'],
    ['Quoted PKR per unit', '950'],
    ['Business contact', 'shop'],
    ['Source or quote reference', 'Quote 7'],
  ])
    await field(label).fill(value)
  await btn('Add supplier').click()
  await page.getByText('Karachi · PKR 950', { exact: true }).waitFor()
  await audit(page, 'mobile directory')
  await visit('funding')
  await field('Applicant age').fill('23')
  await field('Resident Pakistani citizen with CNIC').check()
  await btn('Check eligibility').click()
  await page.getByText(/Potential Tier/).waitFor()
  await audit(page, 'mobile funding')
  await visit('plans')
  await page.getByRole('combobox', { name: /Response language/i }).selectOption({ label: 'Urdu' })
  await page.locator('main p[dir=auto]').first().waitFor()
  await page.route('**/api/advisor/chat', async (route) => {
    const message = route.request().postDataJSON().message
    assert.equal(route.request().postDataJSON().language, 'Urdu')
    assert.match(message, /Studio Tutors/)
    assert.doesNotMatch(message, /Paper shop|Better practice/)
    await route.fulfill({ json: { text: 'کاروباری منصوبہ', provider: 'Test provider' } })
  })
  await btn('Generate AI business plan').click()
  await page.getByText(/Generated by Test provider/).waitFor()
  assert.equal(await page.getByRole('textbox', { name: /Editable draft/i }).inputValue(), 'کاروباری منصوبہ')
  const preview = page.getByRole('region', { name: 'Document preview' })
  assert.equal(
    await preview
      .locator('p')
      .first()
      .evaluate((el) => getComputedStyle(el).direction),
    'rtl'
  )
  await btn('Create draft').click()
  assert.match(await page.getByRole('textbox', { name: /Editable draft/i }).inputValue(), /Studio Tutors/)
  const draftField = page.getByRole('textbox', { name: /Editable draft/i })
  await draftField.fill('## First customers\nTalk to **three** shops this week.\nکیا وہ دوبارہ خریدیں گے؟\n<b>Text</b>')
  assert.equal(await preview.locator('strong').textContent(), 'three')
  assert.equal(await preview.locator('b').count(), 0)
  await page.getByRole('textbox', { name: /Prepared by/i }).fill('Studio Tutors')
  await page.getByRole('combobox', { name: /Accent colour/i }).selectOption('Ocean')
  await page.getByRole('checkbox', { name: /Show today/i }).check()
  if (engine === 'chrome') {
    await page.evaluate(() => {
      window.print = () => {}
    })
    await btn('Print or save PDF').first().click()
    await page.emulateMedia({ media: 'print' })
    assert.ok(await page.locator('.venture-print').isVisible())
    assert.ok(await page.locator('#root').isHidden())
    assert.match(await page.locator('.venture-print').textContent(), /Talk to three shops/)
    const pdf = await page.pdf({
      format: 'A4',
      ...(process.env.STUDIO_ARTIFACTS ? { path: join(process.env.STUDIO_ARTIFACTS, 'edited-plan.pdf') } : {}),
    })
    assert.equal(pdf.subarray(0, 4).toString(), '%PDF')
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    await page.emulateMedia({ media: 'screen' })
  }
  page.once('dialog', (d) => d.accept())
  await btn('Restore original').click()
  assert.match(await draftField.inputValue(), /Studio Tutors/)
  await btn('Save to shared documents').click()
  await page.getByText('View document').waitFor()
  await audit(page, 'mobile plans')
  await visit('team')
  await btn('Create one-time code').click()
  await btn('Revoke code').waitFor()
  await field('Reminder').fill('Check rent')
  assert.match(await page.getByRole('link', { name: /Open WhatsApp draft/ }).getAttribute('href'), /Check%20rent/)
  await audit(page, 'mobile team')
  await page.evaluate(() => {
    localStorage.setItem('bcg_theme', 'dark')
    localStorage.setItem('bcg_lang', 'ur')
  })
  await page.reload()
  await page.getByRole('heading', { name: 'کاروباری مرکز', exact: true }).waitFor()
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl')
  await audit(page, 'dark RTL mobile')
  console.log('Mobile inventory, quotes, funding, documents, invite, WhatsApp draft and Urdu RTL passed')
  await page.evaluate(() => localStorage.setItem('bcg_lang', 'en'))
  const software = await conn.model('Template').findOne({ slug: 'software' })
  await page.evaluate(() => localStorage.setItem('bcg_lang', 'ur'))
  await page.goto(origin + '/app/lab?template=' + software.id + '&size=small')
  await page.getByText('سطح ۲ · چھوٹا کاروبار (۱ گنا)', { exact: true }).first().waitFor()
  await page.getByText(/اس منصوبے کے لیے/).first().waitFor()
  await page.getByText('ماہانہ آمدن', { exact: true }).first().waitFor()
  await page.evaluate(() => localStorage.setItem('bcg_lang', 'en'))
  await page.goto(origin + '/app/lab?template=' + software.id + '&size=small')
  await field('Venture / Plan Name').fill('Demo studio')
  const content = page.getByLabel(/Social media content/)
  await page.getByText('Total operating expenses', { exact: true }).first().waitFor()
  assert.equal(await content.inputValue(), '15000')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false)
  await content.fill('')
  assert.equal(await btn('Save this plan').isDisabled(), true)
  await content.fill('3400')
  await btn('+ Add an expense').click()
  await field('Expense name 1').fill('Printing')
  await field('Amount (PKR)').fill('5600')
  await page
    .getByRole('button', { name: /^Medium/, pressed: false })
    .first()
    .click()
  await page
    .getByRole('button', { name: /^Small/, pressed: false })
    .first()
    .click()
  assert.equal(await content.inputValue(), '3400')
  assert.equal(await field('Expense name 1').inputValue(), 'Printing')
  assert.equal(await field('Amount (PKR)').inputValue(), '5600')
  await btn('Remove expense').click()
  await page.getByLabel(/Materials \/ direct costs/).fill('80')
  await page.getByLabel(/Sales commissions & payment fees/).fill('20')
  await page.getByText('Breakeven sales', { exact: true }).first().waitFor()
  assert.match(
    await page.getByText('Breakeven sales', { exact: true }).first().locator('..').innerText(),
    /Unreachable/i
  )
  await page.getByLabel(/Materials \/ direct costs/).fill('8')
  await page.getByLabel(/Marketing & sales outreach/).fill('6000')
  await page.getByLabel(/Consultancy & legal advice/).fill('11000')
  await page.getByLabel(/Sales commissions & payment fees/).fill('2')
  await btn('Save this plan').click()
  await page.waitForURL(/app\/models\//)
  const stored = await conn.model('CapexModel').findOne({ user: user._id, title: 'Demo studio' })
  assert.equal(stored.inputs.expenses.socialMedia, 3400)
  assert.equal(stored.inputs.expenses.marketing, 6000)
  assert.equal(stored.inputs.expenses.consultancy, 11000)
  assert.equal(stored.result.monthly.salesFees, Math.round(stored.result.monthly.revenue * 0.02))
  const pdfResponse = await page.request.get(origin + '/api/capex/' + stored.id + '/export-pdf', {
    headers: { Authorization: 'Bearer ' + signToken(user) },
  })
  assert.equal(pdfResponse.status(), 200)
  assert.equal((await pdfResponse.body()).subarray(0, 4).toString(), '%PDF')
  console.log('Software house budget editing, persistence and feasibility PDF passed')
  console.log('Accessibility checks', JSON.stringify(issues))
  assert.deepEqual(errors, [])
  assert.deepEqual(issues, [])
} catch (error) {
  if (page)
    console.error(
      (
        await page
          .locator('body')
          .innerText({ timeout: 1500 })
          .catch(() => '')
      ).slice(-1300)
    )
  throw error
} finally {
  await browser?.close()
  server?.close()
  if (user) {
    for (const name of ['Studio', 'Survey', 'Reminder', 'BusinessProfile', 'UserTask', 'CapexModel']) {
      const field = ['Studio', 'Survey', 'Reminder'].includes(name) ? 'owner' : 'user'
      await conn.model(name).deleteMany({ [field]: user._id })
    }
    await User.deleteOne({ _id: user._id })
  }
  await conn.close()
}

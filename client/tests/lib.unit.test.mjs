/**
 * UT-CLI: client library unit tests (src/lib/format.js, src/config/site.js).
 * The sources use Vite-style extensionless imports and import.meta.env, so they are bundled
 * with esbuild (already installed as a Vite dependency) before Node imports them.
 * Run with: npm test  (from the client folder)
 */
import { describe, it, before } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { URDU_IDEAS, translateUi, localizedIdea, ideaMatchesSearch } from '../src/lib/urduLanding.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
let fmt
let bm

before(async () => {
  const out = mkdtempSync(join(tmpdir(), 'bcg-client-'))
  const outfile = join(out, 'format.mjs')
  const bmOutfile = join(out, 'businessModels.mjs')
  await build({
    entryPoints: [join(root, 'src/lib/format.js')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    define: { 'import.meta.env': '{}' },
    logLevel: 'silent',
  })
  await build({
    entryPoints: [join(root, 'src/data/businessModels.js')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: bmOutfile,
    define: { 'import.meta.env': '{}' },
    logLevel: 'silent',
  })
  fmt = await import(pathToFileURL(outfile).href)
  bm = await import(pathToFileURL(bmOutfile).href)
  process.on('exit', () => rmSync(out, { recursive: true, force: true }))
})

describe('UT-CLI: client formatting helpers', () => {
  it('UT-CLI-01 formats PKR amounts with a typographic minus', () => {
    assert.equal(fmt.formatPKR(1500000), 'PKR 1,500,000')
    assert.equal(fmt.formatPKR(-20), '−PKR 20')
    assert.equal(fmt.formatPKR(undefined), 'PKR 0')
  })

  it('UT-CLI-02 compacts large amounts into lac and crore', () => {
    assert.equal(fmt.formatCompact(25000000), 'PKR 2.5 cr')
    assert.equal(fmt.formatCompact(350000), 'PKR 3.5 lac')
    assert.equal(fmt.formatCompact(9999), 'PKR 9,999')
  })

  it('UT-CLI-03 mirrors the server default-quantity scaling', () => {
    assert.equal(fmt.defaultQuantity({ baseQty: 8, scalable: true }, 'large'), 24)
    assert.equal(fmt.defaultQuantity({ baseQty: 8, scalable: false }, 'large'), 8)
  })

  it('UT-CLI-04 [regression BUG-19] only labels times as PKT when shown in Asia/Karachi', () => {
    const value = '2026-12-14T10:00:00Z'
    assert.match(fmt.formatDateTimePKT(value), /PKT$/)
    const london = fmt.formatDateTimePKT(value, 'Europe/London')
    assert.ok(!london.endsWith('PKT'), london)
    assert.ok(london.endsWith('Europe/London'))
    assert.equal(fmt.formatDateTimePKT(null), 'Scheduled')
  })

  it('round-trips booking and reschedule fields in PKT, including the previous UTC day', () => {
    for (const [time, utc] of [
      ['10:00', '2027-01-04T05:00:00.000Z'],
      ['00:00', '2027-01-03T19:00:00.000Z'],
      ['04:45', '2027-01-03T23:45:00.000Z'],
    ]) {
      assert.equal(fmt.pktToUtc('2027-01-04', time), utc)
      assert.deepEqual(fmt.pktDateTimeFields(utc), { date: '2027-01-04', time })
    }
  })

  it('UT-CLI-05 builds an RFC 5545 calendar event with escaped text', () => {
    const ics = fmt.buildIcsEvent({
      uid: 'u1',
      title: 'Call; with, mentor',
      startUtc: '2026-12-14T10:00:00Z',
      durationMins: 30,
    })
    assert.ok(ics.includes('DTSTART:20261214T100000Z'))
    assert.ok(ics.includes('DTEND:20261214T103000Z'))
    assert.ok(ics.includes(String.raw`SUMMARY:Call\; with\, mentor`))
    assert.ok(ics.endsWith('\r\n'))
  })

  it('UT-CLI-06 exposes role and service labels used across the UI', () => {
    assert.equal(fmt.ROLE_LABELS.admin, 'Administrator')
    assert.equal(fmt.SERVICE_LABELS.feasibility_clinic, 'Feasibility Sprint')
  })

  it('UT-CLI-07 formats domain enum slugs and sprint question keys into executive labels', () => {
    assert.equal(fmt.formatDomainLabel('industry', 'saas'), 'Technology & B2B SaaS')
    assert.equal(fmt.formatDomainLabel('entity', 'pvt_ltd'), 'SECP Private Limited (Pvt. Ltd.)')
    assert.equal(fmt.humanizeQuestionKey('q2'), 'Strategic Question 2')
    assert.equal(fmt.humanizeQuestionKey('target_market'), 'Target market')
  })

  it('UT-CLI-08 bounds advisor chat history to recent turns and 1500 chars per turn', () => {
    const msgs = Array.from({ length: 8 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'assistant' : 'user',
      content: `${idx}-` + 'x'.repeat(2500),
    }))
    const bounded = fmt.formatChatHistory(msgs)
    assert.equal(bounded.length, 6)
    assert.equal(bounded[0].content.startsWith('2-'), true)
    assert.equal(bounded[0].content.length, 1500)

    const skippedWelcome = fmt.formatChatHistory(msgs, { skipInitialAssistant: true, maxItems: 10 })
    assert.equal(skippedWelcome.length, 7)
    assert.equal(skippedWelcome[0].content.startsWith('1-'), true)
  })

  it('UT-CLI-09 derives structured professional business models and levels for directory ideas', () => {
    assert.deepEqual(bm.BUSINESS_LEVEL_ORDER, ['micro', 'small', 'medium', 'large'])
    assert.equal(bm.getIdeaBusinessLevelKey({ capitalTier: 'under5' }), 'micro')
    assert.equal(bm.getIdeaBusinessLevelKey({ capitalTier: '15to30' }), 'medium')

    const blueprint = bm.deriveIdeaBusinessModel({
      id: 'saas-crm',
      title: 'WhatsApp B2B Automation & CRM',
      sector: 'tech',
      sectorName: 'Tech & SaaS',
      summary: 'Automated B2B ordering',
      capitalTier: 'under5',
      burn: 'PKR 280,000/mo',
    })
    assert.equal(blueprint.level.key, 'micro')
    assert.equal(blueprint.revenueMechanics.length, 3)
    assert.equal(blueprint.scalePath.length, 4)
    assert.equal(blueprint.scalePath[0].isCurrentTarget, true)
  })

  it('UT-CLI-10 formats fractional PKR unit amounts without rounding non-zero fractions to zero', () => {
    assert.equal(fmt.formatExactPKR(0.1), 'PKR 0.10')
    assert.equal(fmt.formatExactPKR(-0.25), '−PKR 0.25')
    assert.equal(fmt.formatExactPKR(900), 'PKR 900')
    assert.equal(fmt.formatExactPKR(-0), 'PKR 0')
  })
})

describe('Urdu landing localization', () => {
  it('translates the navigation and directory filters while preserving English and unknown labels', () => {
    for (const text of [
      'Sign in',
      'Start Free',
      'All Sectors',
      'All Capital',
      'All Levels',
      'Business Level:',
      'Analyze',
      'Core feature scope, wireframing, sprint-based rapid prototype.',
    ]) {
      assert.equal(translateUi('en', text), text)
      assert.match(translateUi('ur', text), /[\u0600-\u06ff]/)
    }
    assert.equal(translateUi('ur', 'Custom technical data'), 'Custom technical data')
    assert.equal(translateUi('ur', 'constructor'), 'constructor')
  })
  it('contains Urdu display content for all 50 business ideas and keeps financial data and prompts intact', () => {
    assert.equal(Object.keys(URDU_IDEAS).length, 50)
    for (const value of Object.values(URDU_IDEAS)) {
      assert.match(value.title, /[\u0600-\u06ff]/)
      assert.match(value.summary, /[\u0600-\u06ff]/)
      assert.ok(value.tags.length)
    }
    const original = {
      id: 'saas-crm',
      title: 'WhatsApp CRM',
      summary: 'Automation',
      sectorName: 'Tech & SaaS',
      tags: ['CRM'],
      payback: '12 Mo',
      capexNum: 450000,
      prompt: 'Build plan',
    }
    const localized = localizedIdea('ur', original)
    assert.match(localized.title, /واٹس ایپ/)
    assert.equal(localized.payback, '12 ماہ')
    assert.equal(localized.capexNum, original.capexNum)
    assert.equal(localized.prompt, original.prompt)
    assert.strictEqual(localizedIdea('en', original), original)
    assert.equal(original.title, 'WhatsApp CRM')
    assert.ok(ideaMatchesSearch(original, 'واٹس ایپ'))
    assert.ok(ideaMatchesSearch(original, 'whatsapp'))
    assert.ok(!ideaMatchesSearch(original, 'xyz123'))
  })
})

describe('Urdu application interface', () => {
  it('translates known interface labels without altering unknown user content', () => {
    assert.equal(translateUi('ur', 'Choose your starting point.'), 'اپنے آغاز کا انتخاب کریں۔')
    assert.equal(translateUi('ur', 'Email'), 'ای میل')
    assert.equal(translateUi('en', 'Email'), 'Email')
    assert.equal(translateUi('ur', 'A founder’s custom venture name'), 'A founder’s custom venture name')
    assert.equal(translateUi('ur', '__proto__'), '__proto__')
  })
})

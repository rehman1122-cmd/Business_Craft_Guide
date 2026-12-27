import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { entrySchema, studioEvidence, pakistanDate, reminderSchema, responseSchema } from '../../utils/studio.js'
import { scoreVentureReadiness } from '../../utils/readiness.js'
import { calculateCapex } from '../../utils/capex.js'
import { microVentures } from '../../seed/microVentures.js'
import { permittedPhone, sendReminder } from '../../workers/whatsapp.js'
import { capexPreviewSchema } from '../../middleware/validate.js'
describe('Venture Studio', () => {
  it('rejects invalid equipment counts instead of silently pricing defaults', () => {
    const templateId = '0123456789abcdef01234567'
    const parse = (kit) => capexPreviewSchema.safeParse({ templateId, quantities: { kit } })
    for (const bad of [-1, 0.5, 100001, '', '  ', 'abc']) assert.equal(parse(bad).success, false)
    for (const n of [0, '2', 100000]) assert.equal(parse(n).data.quantities.kit, Number(n))
  })
  it('keeps fractional contributions and distinguishes an unreachable break-even', () => {
    const options = { pricePerUnit: 1, materialPercent: 80 }
    const r = calculateCapex(microVentures[0], options)
    assert.equal(r.operating.contributionPerUnit, 0.2)
    assert.equal(r.operating.breakevenUnits, r.monthly.opex * 5)
    const zero = calculateCapex(microVentures[0], { ...options, salesFeePercent: 20 })
    assert.equal(zero.breakevenRevenue, null)
    assert.equal(zero.operating.breakevenUnits, null)
  })
  const row = {
    kind: 'money',
    name: 'Rent',
    flow: 'Expense',
    amount: 200,
    monthly: true,
    category: 'Studio',
    date: '2024-01-01',
  }
  it('rejects impossible dates, reversed recurrence, invalid money, extra fields and customer counts on costs', () => {
    assert.ok(entrySchema.safeParse(row).success)
    for (const fields of [
      { date: '2024-02-30' },
      { until: '2023-01-01' },
      { amount: 1.5 },
      { amount: -1 },
      { amount: 0 },
      { customers: 2 },
      { owner: 'other' },
      { monthly: false, until: '2024-02-01' },
    ])
      assert.equal(entrySchema.safeParse({ ...row, ...fields }).success, false)
  })
  it('keeps anonymous surveys free of account fields and bounds their answers', () => {
    const r = { intent: 'Buy', price: 0, answers: ['Yes'] }
    assert.ok(responseSchema.safeParse(r).success)
    for (const f of [
      { answers: [] },
      { answers: [' '] },
      { email: 'x' },
      { answers: ['a'.repeat(401)] },
      { intent: 'Unknown' },
    ])
      assert.equal(responseSchema.safeParse({ ...r, ...f }).success, false)
  })
  it('counts only recorded receipts this Pakistan month', () => {
    assert.equal(pakistanDate(new Date('2024-01-31T19:01Z')), '2024-02-01')
    const ev = studioEvidence(
      [
        row,
        { ...row, date: '2024-02-01', flow: 'Income', customers: 2 },
        { ...row, date: '2024-02-12' },
        { kind: 'interview', intent: 'No' },
      ],
      [{ responses: [{ intent: 'Pre-order' }] }],
      '2024-02-01'
    )
    assert.deepEqual(ev, { observations: 2, positive: 1, income: 200, expenses: 0, customers: 2 })
  })
  it('requires validating sales, legal progress, feasibility and positive cash evidence even with a high score', () => {
    const full = {
      hasProfile: true,
      mandatoryProgress: 100,
      modelCount: 1,
      viableCount: 1,
      stage2Completed: 2,
      stage2Total: 2,
      evidence: { income: 200, expenses: 100, customers: 5, observations: 10, positive: 5 },
    }
    for (const change of [
      { viableCount: 0 },
      { stage2Completed: 1 },
      { evidence: { ...full.evidence, positive: 0 } },
      { evidence: { ...full.evidence, customers: 0 } },
      { evidence: { ...full.evidence, expenses: 300 } },
    ]) {
      const s = scoreVentureReadiness({ ...full, ...change })
      assert.ok(s.readinessIndex >= 75)
      assert.notEqual(s.readinessTier, 'Investment Ready')
    }
  })
  it('has five sub-500k micro plans with consistent overrides, including zero equipment cost', () => {
    for (const t of microVentures) {
      const original = calculateCapex(t, { facilitySize: 'micro' })
      assert.ok(original.totalInvestment < 500000)
      const changed = calculateCapex(t, {
        facilitySize: 'micro',
        unitCosts: { kit: 0 },
        rent: 5000,
        utilities: 0,
        materialPercent: 100,
      })
      assert.equal(changed.fixedCapital, 10000)
      assert.equal(changed.monthly.net, -changed.monthly.opex)
      assert.equal(changed.breakevenRevenue, null)
      assert.equal(changed.monthly.utilities, 0)
      assert.equal(changed.monthly.rent, 5000)
    }
    const templateId = '0123456789abcdef01234567'
    assert.ok(capexPreviewSchema.safeParse({ templateId, quantities: { kit: 0 } }).success)
    for (const x of [
      { materialPercent: 101 },
      { expenses: { consultancy: -1 } },
      { expenses: { randomKey: 1 } },
      { extraExpenses: [{ period: 'annual', label: '=1+2', amount: 100 }] },
      { salesFeePercent: 101 },
      { unitCosts: { kit: -1 } },
      { utilities: -1 },
      { unitCosts: { 'x.y': 42 } },
    ])
      assert.equal(capexPreviewSchema.safeParse({ templateId, ...x }).success, false)
  })
  it('requires affirmative consent, future delivery, and a configured template', async () => {
    const data = {
      subject: 'Rent',
      phone: '+923000000001',
      due: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
    }
    assert.ok(reminderSchema.safeParse(data).success)
    for (const f of [{ consent: false }, { due: '2020-01-01T00:00:00Z' }, { phone: 'bad' }])
      assert.equal(reminderSchema.safeParse({ ...data, ...f }).success, false)
    const cfg = {
      WHATSAPP_TOKEN: 'test',
      WHATSAPP_VERSION: 'v23.0',
      WHATSAPP_PHONE_ID: '123',
      WHATSAPP_TEMPLATE: 'reminder',
    }
    cfg.WHATSAPP_RECIPIENTS = '123=' + data.phone
    assert.equal(permittedPhone({ _id: '123', phone: data.phone }, cfg), true)
    assert.equal(permittedPhone({ _id: '124', phone: data.phone }, cfg), false)
    await assert.rejects(sendReminder(data, cfg), /disabled/)
    const reminder = { ...data, consentedAt: new Date() }
    await assert.rejects(sendReminder(reminder, {}), /disabled/)
    await sendReminder(reminder, cfg, async (url, opts) => {
      assert.equal(url, 'https://graph.facebook.com/v23.0/123/messages')
      assert.equal(JSON.parse(opts.body).template.components[0].parameters[0].text, 'Rent')
      return { ok: true, json: async () => ({ messages: [{ id: 'test-only' }] }) }
    })
    await assert.rejects(
      sendReminder(reminder, cfg, async () => ({ ok: false })),
      /did not accept/
    )
  })
})

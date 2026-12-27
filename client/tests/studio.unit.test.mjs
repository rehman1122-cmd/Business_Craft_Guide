import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { rankVentures, monthlyReport, scenario, demandReport } from '../src/pages/studio/finance.js'
import { fundingMatch, documentDraft, advice } from '../src/pages/studio/guidance.js'
describe('Venture Studio calculations', () => {
  const result = {
    workingCapitalDetail: { cashBuffer: 1000 },
    monthly: { revenue: 2000, cogs: 1000, payroll: 200, utilities: 100, rent: 100 },
  }
  it('holds back delayed collections without changing accrual profit', () => {
    const base = scenario(result),
      late = scenario(result, { delay: 30 })
    assert.equal(base.net, 600)
    assert.equal(base.breakEven, 800)
    assert.equal(base.runway, Infinity)
    assert.equal(late.net, base.net)
    assert.equal(late.shortfall, 1000)
    assert.equal(late.runway, 0)
  })
  it('keeps recurring expenses in stress tests and excludes commissions from material inflation', () => {
    const plan = {
      ...result,
      monthly: {
        ...result.monthly,
        directCosts: 900,
        salesFees: 100,
        expenses: [{ monthlyAmount: 120 }, { monthlyAmount: 80 }],
      },
    }
    assert.equal(scenario(plan).net, 400)
    assert.equal(scenario(plan, { materials: 10 }).net, 310)
    assert.equal(scenario(plan, { demand: -100 }).net, -600)
  })
  it('uses the original margin instead of rounded variable costs for break-even', () => {
    const plan = {
      ...result,
      monthly: { ...result.monthly, revenue: 123, cogs: 120 },
      operating: { grossMargin: 0.025 },
    }
    assert.equal(scenario(plan).breakEven, 16000)
    assert.equal(scenario(plan, { rent: 100 }).breakEven, 20000)
    assert.equal(scenario({ ...plan, operating: { grossMargin: 0 } }).breakEven, null)
  })
  it('handles zero sales, exhausted reserves and non-positive contribution', () => {
    const drop = scenario(result, { demand: -100 })
    assert.equal(drop.net, -400)
    assert.equal(drop.shortfall, 200)
    assert.equal(drop.runway, 2.5)
    assert.equal(scenario(result, { materials: 100 }).breakEven, null)
    assert.equal(scenario(result, { demand: -50, utilities: 100, rent: 100, salaries: 100 }).net, -300)
  })
  it('clips month-end recurrence to leap day, ends series and avoids double booking', () => {
    const e = {
      kind: 'money',
      name: 'Rent',
      category: 'Shop',
      amount: 500,
      monthly: true,
      date: '2024-01-31',
      until: '2024-02-29',
      flow: 'Expense',
    }
    const r = monthlyReport([e], '2024-02', '2024-02-29')
    assert.equal(r.net, 0)
    assert.equal(r.forecast, -500)
    assert.equal(r.scheduled[0].date, '2024-02-29')
    assert.equal(monthlyReport([e], '2024-03').forecast, 0)
    const paid = monthlyReport([e, { ...e, date: '2024-02-28', monthly: false, amount: 520 }], '2024-02')
    assert.equal(paid.scheduled.length, 0)
    assert.equal(paid.forecast, -520)
  })
  it('reports both price-qualified demand and non-binding intent', () => {
    assert.deepEqual(
      demandReport(
        [
          { price: 10, intent: 'Buy' },
          { price: 20, intent: 'Pre-order' },
          { price: 30, intent: 'No' },
          { price: 5, intent: 'Maybe' },
        ],
        15
      ),
      { n: 4, positive: 2, atPrice: 1, orders: 1, median: 15 }
    )
  })
  it('rewards relevant skills and local clusters while showing a budget gap', () => {
    const templates = ['bakery', 'tutoring'].map((slug) => ({
      slug,
      levelBenchmarks: [{ level: 'micro', totalInvestment: 100, monthlyNet: 30 }],
    }))
    const p = {
      skills: 'teaching',
      resources: 'laptop',
      education: 'Graduate',
      risk: 'Low',
      hours: 20,
      income: 20,
      budget: 90,
      mode: 'Online',
    }
    const best = rankVentures(templates, p, { clusters: [{ sectorSlug: 'tutoring' }] })[0]
    assert.equal(best.slug, 'tutoring')
    assert.equal(best.gap, 10)
    assert.equal(best.score, 70)
    assert.equal(rankVentures(templates, { ...p, budget: 100 }, { clusters: [] })[0].score, 98)
  })
  it('screens loan tier boundaries and reports disqualifying factors separately', () => {
    const p = { resident: true, age: 21, amount: 500000 }
    for (const [amount, tier] of [
      [500000, 1],
      [500001, 2],
      [1500000, 2],
      [7500000, 3],
      [7500001, 4],
      [25000000, 4],
    ])
      assert.equal(fundingMatch({ ...p, amount }).tier, tier)
    for (const patch of [{ age: 20 }, { age: 46 }, { government: true }, { amount: 25000001 }, { tech: true }])
      assert.ok(fundingMatch({ ...p, ...patch }).failures.length)
    assert.equal(fundingMatch({ ...p, age: 18, tech: true, matric: true }).failures.length, 0)
    assert.equal(
      fundingMatch({ ...p, incorporated: true, investor: true, filer: true, innovative: true }).grant.length,
      0
    )
  })
  it('makes an offline invoice and local recommendations in three languages', () => {
    const ctx = { user: { name: 'Demo' }, entries: [], surveys: [], summary: { actions: [], readinessIndex: 0 } }
    assert.match(
      documentDraft(ctx, 'Invoice', { quantity: 3, price: 500, party: 'Ali', item: 'Books', reference: 'R1' }),
      /1,500/
    )
    assert.match(advice(ctx, 'Urdu'), /مالی/)
    assert.match(advice(ctx, 'Roman Urdu'), /Samaan/)
    assert.match(advice(ctx, 'English'), /break-even/)
  })
})

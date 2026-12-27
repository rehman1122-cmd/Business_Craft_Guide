import { describe, it, before } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
let finance

before(async () => {
  const out = mkdtempSync(join(tmpdir(), 'bcg-finance-'))
  const outfile = join(out, 'finance.mjs')
  await build({
    entryPoints: [join(root, 'src/lib/finance.js')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    logLevel: 'silent',
  })
  finance = await import(pathToFileURL(outfile).href)
  process.on('exit', () => rmSync(out, { recursive: true, force: true }))
})

describe('UT-FIN: toolkit finance functions', () => {
  it('UT-FIN-01 computes break-even, target profit, and margin of safety', () => {
    const result = finance.analyzeBreakEven({
      fixedCosts: 250000,
      unitPrice: 1500,
      variableCost: 600,
      plannedUnits: 800,
      targetProfit: 100000,
    })
    assert.equal(result.viable, true)
    assert.equal(result.contribution, 900)
    assert.equal(result.breakEvenUnits, 278)
    assert.equal(result.unitsForTargetProfit, 389)
    assert.ok(result.marginOfSafetyPct > 60)
    assert.equal(result.plannedProfit, 800 * 900 - 250000)
  })

  it('UT-FIN-02 refuses a break-even when price does not cover variable cost', () => {
    const result = finance.analyzeBreakEven({ fixedCosts: 100000, unitPrice: 400, variableCost: 700 })
    assert.equal(result.viable, false)
    assert.equal(result.breakEvenUnits, null)
    assert.equal(result.contribution, -300)
    assert.match(result.diagnosis, /variable cost/i)
  })

  it('UT-FIN-03 reports runway and a 20 percent revenue stress case', () => {
    const result = finance.analyzeRunway({ cashBalance: 3000000, monthlyRevenue: 400000, monthlyExpenses: 850000 })
    assert.equal(result.profitable, false)
    assert.equal(result.netBurn, 450000)
    assert.ok(Math.abs(result.runwayMonths - 3000000 / 450000) < 0.001)
    assert.ok(result.stressRunwayMonths < result.runwayMonths)
    assert.equal(result.rating, 'caution')
    assert.ok(result.cashOutDate)
  })

  it('UT-FIN-04 rates healthy LTV to CAC and infinite runway when cash-flow positive', () => {
    const economics = finance.analyzeUnitEconomics({
      marketingSpend: 150000,
      customersAcquired: 30,
      avgOrderValue: 12000,
      purchaseFrequency: 3.5,
      grossMarginPct: 65,
    })
    assert.equal(economics.cac, 5000)
    assert.ok(economics.ltvToCac >= 3)
    assert.equal(economics.rating, 'scale')

    const runway = finance.analyzeRunway({ cashBalance: 100000, monthlyRevenue: 200000, monthlyExpenses: 80000 })
    assert.equal(runway.profitable, true)
    assert.equal(runway.runwayMonths, null)
    assert.equal(runway.rating, 'healthy')
  })

  it('UT-FIN-05 clamps extreme runway dates without returning Invalid Date', () => {
    const runway = finance.analyzeRunway({ cashBalance: 1e12, monthlyRevenue: 9999.99, monthlyExpenses: 10000 })
    assert.equal(runway.runwayLabel, '100+ years')
    assert.equal(runway.cashOutDate, 'Beyond 100 years')
  })

  it('distinguishes zero spend, missing customers and a small positive acquisition cost', () => {
    const inputs = { customersAcquired: 10, avgOrderValue: 1000, purchaseFrequency: 3, grossMarginPct: 50 }
    const free = finance.analyzeUnitEconomics({ ...inputs, marketingSpend: 0 })
    assert.equal(free.cac, 0)
    assert.equal(free.ltv, 1500)
    assert.equal(free.ltvToCac, null)
    assert.equal(free.ltvToCacLabel, 'N/A')
    assert.equal(free.paybackMonths, 0)
    assert.equal(free.rating, 'no-spend')
    assert.match(free.diagnosis, /no acquisition cost/i)

    const none = finance.analyzeUnitEconomics({ ...inputs, customersAcquired: 0 })
    assert.equal(none.cac, null)
    assert.equal(none.ltvToCac, null)
    assert.equal(none.paybackMonths, null)
    assert.equal(none.rating, 'unknown')

    const low = finance.analyzeUnitEconomics({ ...inputs, marketingSpend: 2 })
    assert.equal(low.cac, 0.2)
    assert.equal(low.ltvToCac, 7500)
    assert.equal(low.rating, 'scale')
  })
})

it('handles decimal contribution without an extra unit', () => {
  const r = finance.analyzeBreakEven({ fixedCosts: 10000, unitPrice: 100.1, variableCost: 100, plannedUnits: 100000 })
  assert.equal(r.breakEvenUnits, 100000)
  assert.equal(r.breakEvenRevenue, 10010000)
  assert.equal(r.unitsForTargetProfit, 100000)
  assert.equal(r.plannedProfit, 0)

  const exact = finance.analyzeBreakEven({ fixedCosts: 30, unitPrice: 10.15, variableCost: 0.15 })
  assert.equal(exact.breakEvenUnits, 3)
  assert.equal(exact.breakEvenRevenue, 30.45)
})
it('distinguishes balanced cash flow from a surplus', () => {
  const r = finance.analyzeRunway({ monthlyRevenue: 50000, monthlyExpenses: 50000, cashBalance: 20000 })
  assert.equal(r.profitable, false)
  assert.equal(r.runwayMonths, null)
  assert.equal(r.runwayLabel, 'Break-even')
  assert.equal(r.stressRunwayMonths, 2)
})

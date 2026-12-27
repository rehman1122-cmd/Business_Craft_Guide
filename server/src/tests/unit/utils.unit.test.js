/**
 * UT-UTIL: Pure utility modules — CapEx engine, compliance date resolver, DAG validator,
 * HTML / RegExp / iCalendar escaping, and booking status transitions.
 */
import './_setup.js'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  calculateCapex,
  defaultQuantity,
  sanitizeQuantities,
  formatPKR,
  SIZE_MULTIPLIER,
  FACILITY_SIZES,
} from '../../utils/capex.js'
import {
  BUSINESS_LEVEL_PROFILES,
  SECTOR_BUSINESS_MODELS,
  buildLevelBenchmarks,
  getBusinessModelForTemplate,
} from '../../utils/businessModels.js'
import { templates } from '../../seed/data.js'
import { resolveComplianceDate, computeDynamicDaysLeft, getKarachiParts } from '../../utils/complianceDates.js'
import { detectCycleInTasks } from '../../utils/dagValidator.js'
import { escapeHtml, stripNewlines, escapeRegex } from '../../utils/escapeHtml.js'
import { escapeIcsText, foldIcsLine } from '../../utils/escapeIcs.js'
import { validateBookingStatusTransition } from '../../utils/bookingStatusTransition.js'
import { masterTasksSeed as masterTasks } from '../../seed/masterTasksData.js'

const garments = templates.find((t) => t.slug === 'garments')

describe('UT-CAPX: CapEx feasibility engine (utils/capex.js)', () => {
  it('UT-CAPX-01 formats PKR with sign and grouping', () => {
    assert.equal(formatPKR(1234567), 'PKR 1,234,567')
    assert.equal(formatPKR(-2500.6), '-PKR 2,501')
    assert.equal(formatPKR('not-a-number'), 'PKR 0')
  })

  it('UT-CAPX-02 scales default quantities by facility size and respects minQty', () => {
    const scalable = { baseQty: 8, scalable: true, minQty: 0 }
    assert.equal(defaultQuantity(scalable, 'micro'), Math.round(8 * 0.55))
    assert.equal(defaultQuantity(scalable, 'large'), 24)
    assert.equal(defaultQuantity({ baseQty: 1, scalable: false, minQty: 1 }, 'large'), 1)
    assert.equal(defaultQuantity({ baseQty: 1, scalable: true, minQty: 2 }, 'micro'), 2)
    assert.equal(defaultQuantity(scalable, 'unknown-size'), 8)
  })

  it('UT-CAPX-03 produces internally consistent totals for every seeded template and size', () => {
    for (const template of templates) {
      for (const size of FACILITY_SIZES) {
        const r = calculateCapex(template, { facilitySize: size })
        const lineSum = r.lines.reduce((s, l) => s + l.amount, 0)
        assert.equal(r.fixedCapital, lineSum, `${template.slug}/${size} fixed capital`)
        const catSum = Object.values(r.byCategory).reduce((s, v) => s + v, 0)
        assert.equal(catSum, r.fixedCapital)
        assert.equal(r.totalInvestment, r.fixedCapital + r.workingCapital)
        assert.ok(r.monthly.expenses.length >= 14)
        for (const key of ['consultancy', 'socialMedia', 'marketing', 'operations', 'support']) {
          assert.ok(r.monthly.expenses.find((row) => row.key === key).monthlyAmount > 0)
        }
        assert.equal(
          r.monthly.opex,
          r.monthly.payroll +
            r.monthly.utilities +
            r.monthly.rent +
            r.monthly.expenses.reduce((sum, row) => sum + row.monthlyAmount, 0)
        )
        assert.equal(r.monthly.net, r.monthly.grossProfit - r.monthly.opex)
        assert.ok(['Viable', 'Marginal', 'Weak', 'Not viable'].includes(r.viability))
        assert.equal(typeof r.narrative, 'string')
        assert.ok(r.workingCapital >= 0)
      }
    }
  })

  it('separates launch, annual, monthly and percentage costs without charging commissions to inventory', () => {
    const t = templates.find((t) => t.slug === 'software')
    const base = calculateCapex(t, { expenses: { consultancy: 0 } })
    const change = calculateCapex(t, {
      expenses: { consultancy: 1000 },
      salesFeePercent: 2,
      extraExpenses: [
        { period: 'annual', label: 'Audit', amount: 12000 },
        { period: 'monthly', label: 'Transport contract', amount: 500 },
        { period: 'once', label: 'Legal review', amount: 9000 },
      ],
    })
    assert.equal(change.fixedCapital, base.fixedCapital + 9000)
    assert.equal(change.monthly.opex, base.monthly.opex + 2500)
    assert.equal(change.monthly.net, base.monthly.net - 2500 - Math.round(base.monthly.revenue * 0.02))
    assert.equal(change.workingCapital, base.workingCapital + 7500)
    assert.ok(change.breakevenRevenue > base.breakevenRevenue)
    assert.equal(change.sensitivity[1].net, change.monthly.net)
  })

  it('UT-CAPX-04 falls back to the small facility size for unknown input', () => {
    const r = calculateCapex(garments, { facilitySize: 'gigantic' })
    assert.equal(r.facilitySize, 'small')
    assert.equal(SIZE_MULTIPLIER[r.facilitySize], 1)
  })

  it('UT-CAPX-05 clamps operating inputs to their documented ranges', () => {
    const r = calculateCapex(garments, {
      employees: 99999,
      avgSalary: 1,
      utilization: 500,
      wcMonths: 99,
      pricePerUnit: -5,
    })
    assert.equal(r.employees, 500)
    assert.equal(r.avgSalary, garments.avgSalary, 'salary below floor falls back to template default')
    assert.equal(r.utilization, 100)
    assert.equal(r.wcMonths, 12)
    assert.equal(r.pricePerUnit, garments.pricePerUnit)
  })

  it('UT-CAPX-06 honours explicit quantities, including zero', () => {
    const r = calculateCapex(garments, { quantities: { sewing: 0, overlock: 10 } })
    assert.equal(r.lines.find((l) => l.key === 'sewing').qty, 0)
    assert.equal(r.lines.find((l) => l.key === 'overlock').qty, 10)
  })

  it('UT-CAPX-07 classifies a loss-making case as "Not viable" with no payback', () => {
    const r = calculateCapex(garments, { utilization: 10, pricePerUnit: 1 })
    assert.equal(r.viability, 'Not viable')
    assert.equal(r.paybackMonths, null)
    assert.match(r.narrative, /not reached/)
  })

  it('UT-CAPX-08 sanitizes quantities: drops unknown keys, negatives, NaN and > 100000', () => {
    const clean = sanitizeQuantities(garments, { sewing: '4', overlock: -1, cutting: 'abc', irons: 100001, ghost: 5 })
    assert.deepEqual(clean, { sewing: 4 })
  })

  it('UT-CAPX-09 attaches business level profiles and builds 9-block business models & 4-tier benchmarks', () => {
    for (const size of FACILITY_SIZES) {
      const profile = BUSINESS_LEVEL_PROFILES[size]
      assert.ok(profile && profile.recommendedLegalEntity && profile.governanceAndControls && profile.kpiTargets)
      const calc = calculateCapex(garments, { facilitySize: size })
      assert.equal(calc.levelProfile.key, size)
      assert.equal(calc.levelProfile.recommendedLegalEntity, profile.recommendedLegalEntity)
    }

    for (const template of templates) {
      const bm = getBusinessModelForTemplate(template.slug)
      assert.ok(SECTOR_BUSINESS_MODELS[template.slug], `missing sector business model for ${template.slug}`)
      assert.ok(bm.valueProposition && bm.customerSegments.length > 0 && bm.revenueStreams.length > 0)
      assert.ok(
        bm.levelPlaybooks.micro && bm.levelPlaybooks.small && bm.levelPlaybooks.medium && bm.levelPlaybooks.large
      )

      const benchmarks = buildLevelBenchmarks(template, calculateCapex)
      assert.equal(benchmarks.length, 4)
      assert.deepEqual(
        benchmarks.map((b) => b.level),
        FACILITY_SIZES
      )
      assert.ok(benchmarks[0].totalInvestment < benchmarks[3].totalInvestment)
    }
  })

  it('UT-CAPX-10 preserves fractional pricePerUnit and computes exact break-even units without rounding noise', () => {
    const r = calculateCapex(garments, { pricePerUnit: 100.1, materialPercent: 50, salesFeePercent: 0 })
    assert.equal(r.pricePerUnit, 100.1)
    assert.equal(r.operating.contributionPerUnit, 50.05)
    assert.equal(r.operating.breakevenUnits, Math.ceil(Number((r.monthly.opex / 50.05).toFixed(9))))
  })
})

describe('UT-DATE: Compliance date resolver (utils/complianceDates.js)', () => {
  // 2026-12-13 10:00 PKT (05:00 UTC)
  const base = new Date('2026-12-13T05:00:00Z')

  it('UT-DATE-01 reads Karachi wall-clock parts (UTC+5)', () => {
    const p = getKarachiParts(new Date('2026-12-31T20:30:00Z'))
    assert.deepEqual([p.year, p.month, p.day, p.hour], [2027, 1, 1, 1])
  })

  it('UT-DATE-02 resolves strict ISO dates, including past ones as negative', () => {
    assert.deepEqual(resolveComplianceDate('2026-12-20', base), {
      nextDueDate: '2026-12-20',
      daysLeft: 7,
      isRecurring: false,
    })
    assert.equal(resolveComplianceDate('2026-12-01', base).daysLeft, -12)
    assert.equal(resolveComplianceDate('2026-02-30', base), null)
  })

  it('UT-DATE-03 resolves "Nth of each month", rolling to next month once passed', () => {
    assert.deepEqual(resolveComplianceDate('15th of each month', base), {
      nextDueDate: '2026-12-15',
      daysLeft: 2,
      isRecurring: true,
    })
    assert.deepEqual(resolveComplianceDate('10 of each month', base), {
      nextDueDate: '2027-01-10',
      daysLeft: 28,
      isRecurring: true,
    })
    assert.equal(resolveComplianceDate('13th of each month', base).daysLeft, 0, 'due today is 0 days')
    assert.equal(resolveComplianceDate('32nd of each month', base), null)
  })

  it('UT-DATE-04 skips months that lack the target day (31st)', () => {
    const febBase = new Date('2027-02-05T05:00:00Z')
    assert.equal(resolveComplianceDate('31st of each month', febBase).nextDueDate, '2027-03-31')
  })

  it('UT-DATE-05 resolves explicit "D Month YYYY" and "Month D, YYYY" forms', () => {
    assert.equal(resolveComplianceDate('30 September 2027', base).nextDueDate, '2027-09-30')
    assert.equal(resolveComplianceDate('September 30, 2027', base).nextDueDate, '2027-09-30')
    assert.equal(resolveComplianceDate('31 April 2027', base), null)
    assert.equal(resolveComplianceDate('30 Smarch 2027', base), null)
  })

  it('UT-DATE-06 resolves recurring annual dates and rolls past ones to next year', () => {
    assert.equal(resolveComplianceDate('31 December', base).nextDueDate, '2026-12-31')
    assert.equal(resolveComplianceDate('September 30', base).nextDueDate, '2027-09-30')
    assert.equal(resolveComplianceDate('Jan 5', base).nextDueDate, '2027-01-05')
  })

  it('UT-DATE-07 [regression BUG-18] rolls 29 February forward to the next leap year', () => {
    // Before 29 Feb in a non-leap year two years before a leap year: used to return null.
    const r = resolveComplianceDate('29 February', new Date('2026-01-10T05:00:00Z'))
    assert.ok(r, 'leap-day deadline must resolve')
    assert.equal(r.nextDueDate, '2028-02-29')
    assert.equal(resolveComplianceDate('29 February', base).nextDueDate, '2028-02-29')
    assert.equal(resolveComplianceDate('31 April', base), null, 'impossible dates still return null')
  })

  it('UT-DATE-08 returns null for ambiguous or non-string input', () => {
    for (const value of ['within 30 days', 'rolling', '', '   ', null, undefined, 42]) {
      assert.equal(resolveComplianceDate(value, base), null)
    }
    assert.equal(computeDynamicDaysLeft('rolling', base), null)
    assert.equal(computeDynamicDaysLeft('2026-12-20', base), 7)
  })
})

describe('UT-DAG: Prerequisite graph validator (utils/dagValidator.js)', () => {
  it('UT-DAG-01 accepts the seeded 30-task curriculum as acyclic', () => {
    assert.equal(masterTasks.length, 30)
    assert.equal(detectCycleInTasks(masterTasks), false)
  })

  it('UT-DAG-02 detects self, direct and indirect cycles', () => {
    assert.equal(detectCycleInTasks([{ taskId: 'a', prerequisites: ['a'] }]), true)
    assert.equal(
      detectCycleInTasks([
        { taskId: 'a', prerequisites: ['b'] },
        { taskId: 'b', prerequisites: ['a'] },
      ]),
      true
    )
    assert.equal(
      detectCycleInTasks([
        { taskId: 'a', prerequisites: ['b'] },
        { taskId: 'b', prerequisites: ['c'] },
        { taskId: 'c', prerequisites: ['a'] },
      ]),
      true
    )
  })

  it('UT-DAG-03 tolerates diamonds, unknown references and missing arrays', () => {
    assert.equal(
      detectCycleInTasks([
        { taskId: 'a', prerequisites: [] },
        { taskId: 'b', prerequisites: ['a'] },
        { taskId: 'c', prerequisites: ['a'] },
        { taskId: 'd', prerequisites: ['b', 'c', 'ghost'] },
        { taskId: 'e' },
      ]),
      false
    )
    assert.equal(detectCycleInTasks([]), false)
  })
})

describe('UT-ESC: Output escaping helpers', () => {
  it('UT-ESC-01 escapes the five HTML-significant characters', () => {
    assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#039;&amp;&#039;&lt;/a&gt;')
    assert.equal(escapeHtml(null), '')
    assert.equal(escapeHtml(5), '5')
  })

  it('UT-ESC-02 strips CR/LF to prevent header injection', () => {
    assert.equal(stripNewlines('Subject\r\nBcc: evil@x.com'), 'Subject Bcc: evil@x.com')
    assert.equal(stripNewlines(undefined), '')
  })

  it('UT-ESC-03 escapeRegex neutralises RegExp metacharacters (BUG-16 helper)', () => {
    const hostile = '(a+)+$.*[x]{2}|\\'
    const re = new RegExp(escapeRegex(hostile))
    assert.ok(re.test(`prefix ${hostile} suffix`))
    assert.equal(re.test('aaaaaaaaaaaaaaaaaaaaaaaaaaaaab'), false)
    assert.equal(escapeRegex(null), '')
  })

  it('UT-ESC-04 escapes iCalendar TEXT values per RFC 5545', () => {
    assert.equal(escapeIcsText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne')
    assert.equal(escapeIcsText('line1\r\nline2\rline3'), 'line1\\nline2\\nline3')
  })

  it('UT-ESC-05 folds long iCalendar lines at 75 characters with a leading space', () => {
    const line = 'DESCRIPTION:' + 'x'.repeat(200)
    const folded = foldIcsLine(line)
    const parts = folded.split('\r\n')
    assert.ok(parts.every((p) => p.length <= 75))
    assert.ok(parts.slice(1).every((p) => p.startsWith(' ')))
    assert.equal(parts.map((p, i) => (i ? p.slice(1) : p)).join(''), line)
    assert.equal(foldIcsLine('short'), 'short')
  })
})

describe('UT-BKST: Booking status transition rules (utils/bookingStatusTransition.js)', () => {
  const past = new Date(Date.now() - 3600_000)
  const future = new Date(Date.now() + 3600_000)
  const base = {
    currentStatus: 'CONFIRMED',
    nextStatus: 'COMPLETED',
    paymentStatus: 'CONFIRMED',
    scheduledStartUtc: past,
    refundStatus: 'NOT_REQUESTED',
  }

  it('UT-BKST-01 allows completing a paid, confirmed session whose time has passed', () => {
    assert.equal(validateBookingStatusTransition(base).allowed, true)
    assert.equal(validateBookingStatusTransition({ ...base, refundStatus: 'REJECTED' }).allowed, true)
  })

  it('UT-BKST-02 blocks completion when unpaid, in the future, unconfirmed, or refund pending', () => {
    assert.equal(validateBookingStatusTransition({ ...base, paymentStatus: 'PENDING_PAYMENT' }).allowed, false)
    assert.equal(validateBookingStatusTransition({ ...base, scheduledStartUtc: future }).allowed, false)
    assert.equal(validateBookingStatusTransition({ ...base, currentStatus: 'REQUESTED' }).allowed, false)
    assert.equal(validateBookingStatusTransition({ ...base, refundStatus: 'REQUESTED' }).allowed, false)
  })

  it('UT-BKST-03 freezes terminal states for non-admins but not for admins', () => {
    for (const terminal of ['CANCELLED', 'DECLINED', 'COMPLETED']) {
      const r = validateBookingStatusTransition({ ...base, currentStatus: terminal, nextStatus: 'CANCELLED' })
      assert.equal(r.allowed, false)
      assert.match(r.message, /cannot be changed/)
      assert.equal(
        validateBookingStatusTransition({ ...base, currentStatus: terminal, nextStatus: 'CANCELLED', isAdmin: true })
          .allowed,
        true
      )
    }
  })
})

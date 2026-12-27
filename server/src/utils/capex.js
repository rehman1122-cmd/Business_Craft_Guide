import { operatingExpenses } from './operatingExpenses.js'
import { getLevelProfile } from './businessModels.js'

export const FACILITY_SIZES = ['micro', 'small', 'medium', 'large']

export const SIZE_MULTIPLIER = {
  micro: 0.55,
  small: 1,
  medium: 1.75,
  large: 3,
}

export const CATEGORY_LABELS = {
  equipment: 'Machinery & equipment',
  civil: 'Premises & civil works',
  furniture: 'Furniture & fixtures',
  preoperating: 'Pre-operating expenses',
  vehicle: 'Vehicles',
}

export function formatPKR(value) {
  const amount = Math.round(Number(value) || 0)
  const sign = amount < 0 ? '-' : ''
  return `${sign}PKR ${Math.abs(amount).toLocaleString('en-PK')}`
}

function clamp(value, min, max, fallback) {
  if (value === '' || value === null || value === undefined) return fallback
  const n = Number(value)
  if (!Number.isFinite(n) || (min > 0 && n < min)) return fallback
  return Math.min(max, Math.max(min, n))
}

export function defaultQuantity(item, facilitySize) {
  const mult = SIZE_MULTIPLIER[facilitySize] ?? 1
  if (!item.scalable) return item.baseQty
  const qty = Math.round(item.baseQty * mult)
  const floor = item.minQty ?? 0
  return Math.max(floor, qty)
}

export function calculateCapex(template, input = {}) {
  const facilitySize = SIZE_MULTIPLIER[input.facilitySize] ? input.facilitySize : 'small'
  const mult = SIZE_MULTIPLIER[facilitySize]
  const quantities = input.quantities || {}

  const lines = template.lineItems.map((item) => {
    const unitCost = input.unitCosts?.[item.key] ?? item.unitCost
    const raw = quantities[item.key]
    const qty =
      raw === undefined || raw === null || raw === ''
        ? defaultQuantity(item, facilitySize)
        : Math.max(0, Math.round(Number(raw) || 0))
    return {
      key: item.key,
      name: item.name,
      category: item.category,
      unit: item.unit,
      unitCost,
      qty,
      amount: qty * unitCost,
    }
  })

  const extras = input.extraExpenses || []
  for (const [index, item] of extras.entries()) {
    if (item.period !== 'once') continue
    lines.push({
      key: 'extra-' + index,
      name: item.label,
      category: 'preoperating',
      qty: 1,
      unit: 'once',
      unitCost: item.amount,
      amount: item.amount,
    })
  }
  const fixedCapital = lines.reduce((sum, line) => sum + line.amount, 0)
  const byCategory = {}
  for (const line of lines) {
    byCategory[line.category] = (byCategory[line.category] || 0) + line.amount
  }

  const employees = Math.max(1, Math.round(clamp(input.employees, 1, 500, Math.round(template.employeesBase * mult))))
  const avgSalary = Math.round(clamp(input.avgSalary, 15000, 2000000, template.avgSalary))
  const utilization = clamp(input.utilization, 10, 100, 70)
  const wcMonths = clamp(input.wcMonths, 1, 12, 3)
  const pricePerUnit = Number(clamp(input.pricePerUnit, 1, 100000000, template.pricePerUnit).toFixed(2))

  const payroll = employees * avgSalary
  const utilities = input.utilities ?? Math.round(template.utilityBase * mult)
  const rent = input.rent ?? Math.round(template.rentBase * mult)
  const util = utilization / 100

  const monthlyRevenue =
    template.capacityMode === 'perEmployee'
      ? Math.round(employees * template.monthlyCapacity * util * pricePerUnit)
      : Math.round(template.monthlyCapacity * mult * util * pricePerUnit)

  const costRatio = input.materialPercent === undefined ? template.cogsRatio : input.materialPercent / 100
  const directCosts = Math.round(monthlyRevenue * costRatio)
  const feeRate = (input.salesFeePercent ?? 0) / 100
  const salesFees = Math.round(monthlyRevenue * feeRate)
  const monthlyCogs = directCosts + salesFees
  const grossProfit = monthlyRevenue - monthlyCogs
  const expenses = [
    ...operatingExpenses(template.slug, mult, input.expenses),
    ...extras.filter((item) => item.period !== 'once').map((item, i) => ({ ...item, key: 'custom-' + i })),
  ].map(({ key, label, period, amount }) => ({
    key,
    label,
    period,
    amount,
    monthlyAmount: period === 'annual' ? Math.round(amount / 12) : amount,
  }))
  const opex = payroll + utilities + rent + expenses.reduce((sum, row) => sum + row.monthlyAmount, 0)
  const monthlyNet = grossProfit - opex

  const inventory = Math.round(directCosts * (template.inventoryDays / 30))
  const receivables = Math.round(monthlyRevenue * (15 / 30))
  const payables = Math.round(directCosts * (10 / 30))
  const cashBuffer = Math.round(opex * wcMonths)
  const workingCapital = Math.max(0, cashBuffer + inventory + receivables - payables)
  const totalInvestment = fixedCapital + workingCapital

  const annualRoi = totalInvestment > 0 ? (monthlyNet * 12) / totalInvestment : 0
  const paybackMonths = monthlyNet > 0 ? totalInvestment / monthlyNet : null
  // Remove floating-point residue when the two input percentages add up to 100.
  const grossMargin = Number((1 - costRatio - feeRate).toFixed(12))
  const breakevenRevenue = grossMargin > 0 ? Math.ceil(opex / grossMargin) : null

  let viability
  if (monthlyNet <= 0) viability = 'Not viable'
  else if (annualRoi >= template.minRoi && paybackMonths <= 36) viability = 'Viable'
  else if (annualRoi >= template.minRoi * 0.55 || paybackMonths <= 48) viability = 'Marginal'
  else viability = 'Weak'

  const contributionPerUnit = Number((pricePerUnit * grossMargin).toFixed(6))
  const breakevenUnits = contributionPerUnit > 0 ? Math.ceil(Number((opex / contributionPerUnit).toFixed(9))) : null

  const result = {
    facilitySize,
    employees,
    avgSalary,
    utilization,
    wcMonths,
    pricePerUnit,
    unitLabel: template.unitLabel,
    lines,
    byCategory,
    fixedCapital,
    workingCapital,
    workingCapitalDetail: { cashBuffer, inventory, receivables, payables },
    totalInvestment,
    monthly: {
      revenue: monthlyRevenue,
      cogs: monthlyCogs,
      directCosts,
      salesFees,
      expenses,
      grossProfit,
      payroll,
      utilities,
      rent,
      opex,
      net: monthlyNet,
    },
    annualRoi,
    paybackMonths,
    breakevenRevenue,
    viability,
    operating: {
      grossMargin,
      contributionPerUnit,
      breakevenUnits,
      fixedCapitalShare: totalInvestment > 0 ? fixedCapital / totalInvestment : 0,
      workingCapitalShare: totalInvestment > 0 ? workingCapital / totalInvestment : 0,
    },
  }

  result.sensitivity = buildOperatingSensitivity(result)
  result.insights = buildInsights(result)
  result.narrative = buildNarrative(template, result)
  result.levelProfile = getLevelProfile(facilitySize)
  return result
}

function buildOperatingSensitivity(result) {
  const rev = result.monthly.revenue
  const cogsRatio = rev > 0 ? result.monthly.cogs / rev : 0
  const opex = result.monthly.opex
  const totalInv = result.totalInvestment
  return [
    { name: 'Downside (−15% revenue)', factor: 0.85 },
    { name: 'Base case', factor: 1, isBase: true },
    { name: 'Upside (+15% revenue)', factor: 1.15 },
  ].map((scenario) => {
    if (scenario.isBase) {
      return {
        name: scenario.name,
        isBase: true,
        revenue: rev,
        net: result.monthly.net,
        annualRoi: result.annualRoi,
        paybackMonths: result.paybackMonths,
        viability: result.viability,
      }
    }
    const revenue = Math.round(rev * scenario.factor)
    const cogs = Math.round(revenue * cogsRatio)
    const net = revenue - cogs - opex
    const annualRoi = totalInv > 0 ? (net * 12) / totalInv : 0
    const paybackMonths = net > 0 && totalInv > 0 ? totalInv / net : null
    let viability = 'Weak'
    if (net <= 0) viability = 'Not viable'
    else if (annualRoi >= 0.25 && paybackMonths !== null && paybackMonths <= 36) viability = 'Viable'
    else if (annualRoi >= 0.14 || (paybackMonths !== null && paybackMonths <= 48)) viability = 'Marginal'
    return { name: scenario.name, isBase: false, revenue, net, annualRoi, paybackMonths, viability }
  })
}

function buildInsights(result) {
  const notes = []
  if (result.monthly.net <= 0) {
    notes.push(
      'Monthly surplus is zero or negative at this utilization. Payback does not start until price, volume, or operating cost changes.'
    )
  } else if (result.paybackMonths > 36) {
    notes.push(
      `Payback of ${result.paybackMonths.toFixed(1)} months sits beyond the 36-month window this study uses for a Viable rating.`
    )
  }
  if (result.utilization < 55) {
    notes.push(
      `Utilization is ${result.utilization}%. Raising the run-rate improves surplus without adding fixed capital.`
    )
  }
  if (result.operating.workingCapitalShare >= 0.4) {
    notes.push(
      `Working capital is ${Math.round(result.operating.workingCapitalShare * 100)}% of funds employed. Tighten receivables and inventory before adding machinery.`
    )
  }
  if (result.breakevenRevenue && result.monthly.revenue > 0 && result.monthly.revenue < result.breakevenRevenue) {
    notes.push('Current monthly revenue is below operating break-even. Gross profit does not cover recurring expenses.')
  } else if (
    result.breakevenRevenue &&
    result.monthly.revenue > 0 &&
    result.monthly.revenue < result.breakevenRevenue * 1.15
  ) {
    notes.push('Revenue only narrowly clears monthly break-even. A small volume dip returns the month to a loss.')
  }
  if (notes.length === 0) {
    notes.push(
      'The base case clears operating break-even inside the study window. Review the downside revenue case before committing capital.'
    )
  }
  return notes.slice(0, 3)
}

function buildNarrative(template, result) {
  const payback = result.paybackMonths
    ? `${result.paybackMonths.toFixed(1)} months`
    : 'not reached while monthly cash flow stays at or below zero'
  const roi = `${Math.round(result.annualRoi * 100)}%`
  return `${template.title} at ${result.facilitySize} scale requires ${formatPKR(result.totalInvestment)}, including ${formatPKR(result.fixedCapital)} of fixed capital and ${formatPKR(result.workingCapital)} of working capital. At ${result.utilization}% utilization the projection shows ${formatPKR(result.monthly.revenue)} monthly revenue and ${formatPKR(result.monthly.net)} monthly surplus, an indicative payback of ${payback}, and ${roi} annual return on funds employed. The study classifies this case as ${result.viability.toLowerCase()}.`
}

export function sanitizeQuantities(template, quantities = {}) {
  const clean = {}
  for (const item of template.lineItems) {
    if (quantities[item.key] === undefined) continue
    const qty = Math.round(Number(quantities[item.key]))
    if (Number.isFinite(qty) && qty >= 0 && qty <= 100000) clean[item.key] = qty
  }
  return clean
}

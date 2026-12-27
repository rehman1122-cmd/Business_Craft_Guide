function asMoney(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, n)
}

function monthLabel(monthsAhead) {
  const m = Number(monthsAhead)
  if (!Number.isFinite(m) || m < 0) return null
  if (m > 1200) return 'Beyond 100 years'
  const days = Math.round(m * 30.4375)
  const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  if (!Number.isFinite(target.getTime())) return null
  return target.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Karachi',
  })
}

/**
 * Break-even, target-profit volume, and margin of safety.
 * A non-positive contribution is reported as not viable instead of being
 * clamped to a fake PKR 1 margin.
 */
export function analyzeBreakEven({
  fixedCosts = 0,
  unitPrice = 0,
  variableCost = 0,
  plannedUnits = 0,
  targetProfit = 0,
} = {}) {
  const fixed = asMoney(fixedCosts)
  const price = asMoney(unitPrice)
  const variable = asMoney(variableCost)
  // Convert rupees to whole paisa before subtracting and rounding unit counts.
  const paisa = (n) => Math.round((n + Number.EPSILON) * 100)
  const unitMargin = paisa(price) - paisa(variable)
  const contribution = unitMargin / 100
  const viable = price > 0 && contribution > 0
  const planned = asMoney(plannedUnits)
  const profitTarget = asMoney(targetProfit)
  const breakEvenUnits = viable ? Math.ceil(paisa(fixed) / unitMargin) : null
  const breakEvenRevenue = viable ? Math.round(paisa(price) * breakEvenUnits) / 100 : null
  const unitsForTargetProfit = viable ? Math.ceil((paisa(fixed) + paisa(profitTarget)) / unitMargin) : null
  const plannedProfit = viable ? Math.round((planned * unitMargin - paisa(fixed)) / 100) : null
  const marginOfSafetyUnits = viable ? planned - breakEvenUnits : null
  const marginOfSafetyPct = viable && planned > 0 ? ((planned - breakEvenUnits) / planned) * 100 : null

  let diagnosis = 'Contribution covers fixed costs. Compare planned volume with break-even before locking a price.'
  if (!viable) {
    diagnosis =
      'Each unit fails to cover its own variable cost. Raise the selling price or cut variable cost before volume can create a break-even.'
  } else if (marginOfSafetyPct !== null && marginOfSafetyPct < 0) {
    diagnosis = 'Planned volume is still below break-even, so that month remains a loss.'
  } else if (marginOfSafetyPct !== null && marginOfSafetyPct < 20) {
    diagnosis = 'Margin of safety is under 20%. A modest dip in volume or price pushes the month into a loss.'
  }

  return {
    viable,
    contribution,
    contributionMarginPct: price > 0 ? (contribution / price) * 100 : 0,
    breakEvenUnits,
    breakEvenRevenue,
    unitsForTargetProfit,
    targetProfit: profitTarget,
    plannedUnits: planned,
    plannedProfit,
    marginOfSafetyUnits,
    marginOfSafetyPct,
    diagnosis,
  }
}

/**
 * Cash runway from net burn, plus a 20% revenue-drop stress case.
 */
export function analyzeRunway({ cashBalance = 0, monthlyRevenue = 0, monthlyExpenses = 0 } = {}) {
  const cash = asMoney(cashBalance)
  const revenue = asMoney(monthlyRevenue)
  const expenses = asMoney(monthlyExpenses)
  const net = expenses - revenue
  const profitable = net < 0
  const balanced = net === 0
  const netBurn = profitable ? 0 : net
  const runwayMonths = net <= 0 ? null : cash / netBurn
  const stressRevenue = revenue * 0.8
  const stressNet = expenses - stressRevenue
  const stressProfitable = stressNet <= 0
  const stressRunwayMonths = stressProfitable ? null : cash / stressNet

  const stressRunwayLabel = stressProfitable
    ? 'Still covered'
    : stressRunwayMonths > 1200
      ? '100+ years'
      : stressRunwayMonths.toFixed(1)

  let rating = 'critical'
  if (profitable || (runwayMonths !== null && runwayMonths >= 12)) rating = 'healthy'
  else if (runwayMonths !== null && runwayMonths >= 6) rating = 'caution'

  let diagnosis = 'Less than 6 months of cash remain. Cut burn or raise cash before the operating account hits zero.'
  if (balanced) {
    rating = 'caution'
    diagnosis = 'Income exactly covers expenses. There is no monthly surplus to absorb a fall in sales.'
  } else if (profitable && stressProfitable) {
    diagnosis = 'Inflows cover outflows, and they still cover a 20% revenue drop. Keep a cash reserve anyway.'
  } else if (profitable) {
    diagnosis = `The base month is cash-flow positive, but a 20% revenue drop leaves about ${stressRunwayLabel} months of cash.`
  } else if (rating === 'healthy') {
    diagnosis = stressProfitable
      ? 'Runway is at least 12 months, and a 20% revenue drop is still covered by inflows.'
      : `Runway is ${runwayMonths > 1200 ? '100+ years' : `${runwayMonths.toFixed(1)} months`}. A 20% revenue drop shortens that to ${stressRunwayLabel} months.`
  } else if (rating === 'caution') {
    diagnosis = `Runway is ${runwayMonths.toFixed(1)} months. Start a raise or a cost cut before it falls under 6 months.`
  }

  return {
    cash,
    grossBurn: expenses,
    netBurn,
    monthlySurplus: profitable ? revenue - expenses : 0,
    profitable,
    runwayMonths,
    runwayLabel: balanced
      ? 'Break-even'
      : profitable
        ? 'Cash-flow positive'
        : runwayMonths > 1200
          ? '100+ years'
          : runwayMonths.toFixed(1),
    stressRunwayMonths,
    stressRunwayLabel,
    cashOutDate: runwayMonths === null ? null : monthLabel(runwayMonths),
    rating,
    diagnosis,
  }
}

/**
 * CAC, LTV, LTV:CAC, and months to recover acquisition cost.
 */
export function analyzeUnitEconomics({
  marketingSpend = 0,
  customersAcquired = 0,
  avgOrderValue = 0,
  purchaseFrequency = 0,
  grossMarginPct = 0,
} = {}) {
  const spend = asMoney(marketingSpend)
  const customers = Math.max(0, Number(customersAcquired) || 0)
  const orderValue = asMoney(avgOrderValue)
  const frequency = Math.max(0, Number(purchaseFrequency) || 0)
  const marginPct = Math.min(100, asMoney(grossMarginPct))
  // Keep fractional costs for the ratio. Only round amounts for presentation.
  const cac = customers > 0 ? spend / customers : null
  const lifetimeRevenue = orderValue * frequency
  const ltv = lifetimeRevenue * (marginPct / 100)
  const ltvToCac = cac > 0 ? ltv / cac : null
  const monthlyGrossProfit = ltv / 12
  const paybackMonths = cac === 0 ? 0 : cac > 0 && monthlyGrossProfit > 0 ? cac / monthlyGrossProfit : null

  let rating = 'loss'
  if (cac === null) rating = 'unknown'
  else if (cac === 0) rating = 'no-spend'
  else if (ltvToCac >= 5) rating = 'scale'
  else if (ltvToCac >= 3) rating = 'healthy'
  else if (ltvToCac >= 1) rating = 'thin'

  let diagnosis =
    'Lifetime gross profit is below the cost of acquiring the customer. Reprice, improve conversion, or stop paid acquisition.'
  if (customers === 0) {
    diagnosis = 'Enter the number of customers acquired so CAC can be calculated.'
  } else if (cac === 0) {
    diagnosis = 'There is no acquisition cost to recover. LTV:CAC is undefined when CAC is zero.'
  } else if (rating === 'scale' || rating === 'healthy') {
    diagnosis =
      paybackMonths !== null && paybackMonths > 12
        ? `LTV:CAC is ${ltvToCac.toFixed(2)}x, but CAC payback is ${paybackMonths.toFixed(1)} months. Scale only if cash can wait that long.`
        : 'Gross profit covers acquisition with a workable payback. Paid acquisition can be scaled carefully.'
  } else if (rating === 'thin') {
    diagnosis = 'The margin buffer is narrow. A higher ad cost or faster churn makes each new customer unprofitable.'
  }

  return {
    cac,
    ltv,
    lifetimeRevenue: Math.round(lifetimeRevenue),
    ltvToCac,
    ltvToCacLabel: ltvToCac === null ? 'N/A' : ltvToCac.toFixed(2),
    paybackMonths,
    paybackLabel: paybackMonths === null ? 'N/A' : paybackMonths.toFixed(1),
    rating,
    diagnosis,
  }
}

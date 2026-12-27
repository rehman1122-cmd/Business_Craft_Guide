export const pkr = (value) => 'PKR ' + Math.round(value).toLocaleString('en-PK')
export const todayPK = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10)
export function monthlyReport(entries, month, today = todayPK()) {
  const records = entries.filter((e) => e.kind === 'money')
  const actual = records.filter((e) => e.date.startsWith(month) && e.date <= today)
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()
  const scheduled = records
    .filter((e) => e.monthly && e.date.slice(0, 7) < month)
    .map((e) => ({
      ...e,
      date: month + '-' + String(Math.min(last, Number(e.date.slice(-2)))).padStart(2, '0'),
      customers: 0,
    }))
    .filter(
      (e) =>
        (!e.until || e.date <= e.until) &&
        !actual.some((a) => a.name === e.name && a.flow === e.flow && a.category === e.category)
    )
  const sum = (rows, flow) => rows.filter((e) => e.flow === flow).reduce((s, e) => s + e.amount, 0)
  const income = sum(actual, 'Income'),
    expense = sum(actual, 'Expense')
  return {
    income,
    expense,
    net: income - expense,
    actual,
    scheduled,
    forecast: income - expense + sum(scheduled, 'Income') - sum(scheduled, 'Expense'),
  }
}
// Change demand first, then apply the unit input-cost shock to the changed volume.
// The extra collection delay ties up cash once, without changing accrual profit.
export function scenario(result, changes = {}, cash = result.workingCapitalDetail.cashBuffer) {
  const m = result.monthly
  const factor = (key) => 1 + (changes[key] || 0) / 100
  const revenue = Math.round(m.revenue * factor('demand'))
  const variable = (m.directCosts ?? m.cogs) * factor('materials') + (m.salesFees ?? 0)
  const cogs = Math.round(variable * factor('demand'))
  const overhead = (m.expenses ?? []).reduce((sum, row) => sum + row.monthlyAmount, 0)
  const fixed = Math.round(
    m.payroll * factor('salaries') + m.utilities * factor('utilities') + m.rent * factor('rent') + overhead
  )
  // Use the plan's actual margin. Rounded rupee costs can distort thin margins.
  const originalMargin = result.operating?.grossMargin ?? (m.revenue ? 1 - m.cogs / m.revenue : 0)
  const margin = originalMargin - (m.revenue ? (variable - m.cogs) / m.revenue : 0)
  const net = revenue - cogs - fixed
  const tied = Math.round((revenue * (changes.delay || 0)) / 30)
  const remaining = cash - tied
  const runway = remaining < 0 ? 0 : net < 0 ? remaining / -net : Infinity
  const shortfall = Math.max(0, -remaining - 3 * Math.min(0, net))
  const risk = shortfall > 0 || net < 0 ? 'High' : net === 0 || remaining < fixed ? 'Watch' : 'Lower'
  const action =
    remaining < 0
      ? 'Collect a deposit or shorten payment terms.'
      : margin <= 0
        ? 'Renegotiate materials or raise the unit price.'
        : net < 0
          ? 'Cut fixed costs or secure more orders.'
          : remaining < fixed
            ? 'Build a larger cash reserve.'
            : 'Confirm orders before scaling.'
  return {
    revenue,
    net,
    tied,
    shortfall,
    runway,
    risk,
    breakEven: margin > 0 ? Math.ceil(fixed / margin) : null,
    action,
  }
}
const profiles = {
  tutoring: ['Teaching', 'Laptop', 'Online', 12, 'Low', 'service', 'Graduate'],
  bakery: ['Cooking', 'Kitchen', 'Physical', 25, 'Medium', 'manufacturing', 'Any'],
  tailoring: ['Sewing', 'Workshop', 'Physical', 20, 'Low', 'service', 'Any'],
  freelance: ['Design', 'Laptop', 'Online', 20, 'Low', 'service', 'Any'],
  resale: ['Sales', 'Phone', 'Online', 15, 'Medium', 'ecommerce', 'Any'],
  garments: ['Sewing', 'Workshop', 'Physical', 40, 'Medium', 'manufacturing', 'Any'],
  food: ['Cooking', 'Kitchen', 'Physical', 40, 'Medium', 'manufacturing', 'Any'],
  retail: ['Sales', 'Shop', 'Physical', 45, 'Medium', 'service', 'Any'],
  dairy: ['Farming', 'Land', 'Physical', 50, 'High', 'agri', 'Any'],
  poultry: ['Farming', 'Land', 'Physical', 45, 'High', 'agri', 'Any'],
  software: ['Coding', 'Laptop', 'Online', 35, 'Medium', 'saas', 'Graduate'],
  auto: ['Repair', 'Workshop', 'Physical', 40, 'Medium', 'service', 'Any'],
  marble: ['Machinery', 'Workshop', 'Physical', 45, 'High', 'manufacturing', 'Any'],
}
export function rankVentures(templates, preferences, region) {
  const p = preferences
  return templates
    .filter((t) => profiles[t.slug])
    .map((t) => {
      const [skill, resource, mode, hours, risk, industry, education] = profiles[t.slug]
      const plan = t.levelBenchmarks.find((b) => b.level === 'micro')
      const gap = Math.max(0, plan.totalInvestment - p.budget)
      const local = region?.clusters?.some((c) => c.sector?.slug === t.slug || c.sectorSlug === t.slug)
      const checks = [
        [30, !gap, 'Within budget'],
        [15, p.skills.toLowerCase().includes(skill.toLowerCase()), skill + ' skills'],
        [10, p.resources.toLowerCase().includes(resource.toLowerCase()), resource],
        [10, p.hours >= hours, hours + ' hours/week'],
        [10, p.mode === 'Either' || p.mode === mode, mode],
        [10, ['Low', 'Medium', 'High'].indexOf(p.risk) >= ['Low', 'Medium', 'High'].indexOf(risk), risk + ' risk'],
        [10, plan.monthlyNet >= p.income, 'Income target'],
        [
          3,
          education === 'Any' || p.education === education,
          education === 'Any' ? 'No degree preference' : 'Graduate preferred',
        ],
        [2, local, 'Local cluster'],
      ]
      const score = checks.reduce((sum, [weight, ok]) => sum + (ok ? weight : 0), 0)
      return { ...t, plan, checks, industry, gap, score, skill, resource, risk, hours, mode }
    })
    .sort((a, b) => b.score - a.score || a.gap - b.gap || b.plan.monthlyNet - a.plan.monthlyNet)
}
export function demandReport(rows, price) {
  const prices = rows.map((r) => r.price).sort((a, b) => a - b),
    n = prices.length
  const positive = rows.filter((r) => ['Buy', 'Pre-order'].includes(r.intent))
  return {
    n,
    positive: positive.length,
    atPrice: positive.filter((r) => r.price >= price).length,
    orders: rows.filter((r) => r.intent === 'Pre-order').length,
    median: n ? (prices[Math.floor(n / 2)] + prices[Math.floor((n - 1) / 2)]) / 2 : 0,
  }
}

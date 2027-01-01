import { UiText, useI18n } from '../context/I18nContext'
import { useMemo } from 'react'
import { Download } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CATEGORY_LABELS, formatCompact, formatPKR } from '../lib/format'
import { useTheme } from '../context/ThemeContext'
import { Panel, Viability } from './ui'

const LIGHT_COLORS = ['#0c3b2e', '#1f6b4a', '#b08d4a', '#8c3d2f', '#3d5a4c', '#6e7f62']
const DARK_COLORS = ['#4ade80', '#86efac', '#fcd34d', '#f87171', '#6ee7b7', '#a3e635']

function computeScenarios(result) {
  const rev = Number(result?.monthly?.revenue) || 0
  if (rev <= 0) return []
  const cogs = Number(result.monthly.cogs) || 0
  const opex = Number(result.monthly.opex) || 0
  const cogsRatio = rev > 0 ? cogs / rev : 0
  const totalInv = Number(result.totalInvestment) || 0

  return [
    { label: 'Conservative (-15% Volume/Price)', factor: 0.85 },
    { label: 'Base Case (Current Inputs)', factor: 1.0, isBase: true },
    { label: 'Optimistic (+15% Volume/Price)', factor: 1.15 },
  ].map((sc) => {
    const sRev = Math.round(rev * sc.factor)
    const sCogs = Math.round(sRev * cogsRatio)
    const sNet = sRev - sCogs - opex
    const sRoi = totalInv > 0 ? (sNet * 12) / totalInv : 0
    const sPayback = sNet > 0 && totalInv > 0 ? totalInv / sNet : null
    const sViability = sc.isBase
      ? result.viability
      : sNet <= 0
        ? 'Not viable'
        : sRoi >= 0.25 && sPayback <= 36
          ? 'Viable'
          : sRoi >= 0.14 || sPayback <= 48
            ? 'Marginal'
            : 'Weak'
    return {
      ...sc,
      revenue: sRev,
      net: sc.isBase ? Number(result.monthly.net) : sNet,
      annualRoi: sc.isBase ? Number(result.annualRoi) : sRoi,
      paybackMonths: sc.isBase ? result.paybackMonths : sPayback,
      viability: sViability,
    }
  })
}

export function ResultView({ result, title = 'CapEx_Schedule' }) {
  const { lang, tr: translateStaticUi } = useI18n()
  const { dark } = useTheme()
  const COLORS = dark ? DARK_COLORS : LIGHT_COLORS

  const trajectoryData = useMemo(() => {
    if (!result) return []
    const totalInv = Number(result.totalInvestment) || 0
    const monthlyNet = Number(result.monthly?.net) || 0
    return Array.from({ length: 25 }, (_, month) => ({
      month: `M${month}`,
      cumulative: Math.round(-totalInv + monthlyNet * month),
    }))
  }, [result])

  const scenarios = useMemo(() => computeScenarios(result), [result])

  if (!result) return null

  const slices = [
    ...Object.entries(result.byCategory || {}).map(([key, amount]) => ({
      name: CATEGORY_LABELS[key] || key,
      amount,
    })),
    { name: 'Working capital', amount: result.workingCapital },
  ].filter((slice) => slice.amount > 0)

  const grossMarginPct =
    result.monthly.revenue > 0 ? ((result.monthly.grossProfit / result.monthly.revenue) * 100).toFixed(1) : '0.0'
  const netMarginPct =
    result.monthly.revenue > 0 ? ((result.monthly.net / result.monthly.revenue) * 100).toFixed(1) : '0.0'

  const rows = [
    ['Monthly revenue', result.monthly.revenue],
    ['Direct costs', result.monthly.directCosts ?? result.monthly.cogs],
    ...(result.monthly.salesFees ? [['Commissions & payment fees', result.monthly.salesFees]] : []),
    [`Gross profit (${grossMarginPct}% margin)`, result.monthly.grossProfit],
    ['Payroll', result.monthly.payroll],
    ['Utilities', result.monthly.utilities],
    ['Rent', result.monthly.rent],
    ...(result.monthly.expenses || []).map((item) => [
      item.label + (item.period === 'annual' ? ' (' + formatPKR(item.amount) + '/yr)' : ''),
      item.monthlyAmount,
    ]),
    ['Total operating expenses', result.monthly.opex],
    [`Monthly net surplus (${netMarginPct}% margin)`, result.monthly.net],
  ]

  function displayRow(label, index) {
    if (lang !== 'ur') return label
    const expenseCount = (result.monthly.expenses || []).length
    if (index >= rows.length - 2 - expenseCount && index < rows.length - 2) return label
    const gross = label.match(/^Gross profit \((.+)% margin\)$/)
    if (gross) return `مجموعی منافع (${gross[1]}٪ مارجن)`
    const net = label.match(/^Monthly net surplus \((.+)% margin\)$/)
    if (net) return `ماہانہ خالص بچت (${net[1]}٪ مارجن)`
    return translateStaticUi(label)
  }

  function displayInsight(note) {
    if (lang !== 'ur') return note
    let match = note.match(/^Payback of ([\d.]+) months sits beyond the 36-month window this study uses for a Viable rating\.$/)
    if (match) return `${match[1]} ماہ کی واپسی اس مطالعے میں قابلِ عمل درجہ بندی کی ۳۶ ماہ کی حد سے زیادہ ہے۔`
    match = note.match(/^Utilization is ([\d.]+)%\. Raising the run-rate improves surplus without adding fixed capital\.$/)
    if (match) return `صلاحیت کا استعمال ${match[1]}٪ ہے۔ رفتار بڑھانے سے مزید مستقل سرمایہ لگائے بغیر بچت بہتر ہو سکتی ہے۔`
    match = note.match(/^Working capital is ([\d.]+)% of funds employed\. Tighten receivables and inventory before adding machinery\.$/)
    if (match) return `ورکنگ کیپیٹل کل سرمائے کا ${match[1]}٪ ہے۔ مزید مشینری سے پہلے وصولیوں اور ذخیرے کا انتظام بہتر کریں۔`
    return translateStaticUi(note)
  }

  function handleExportCsv() {
    const headers = ['Item', 'Category', 'Quantity', 'Unit Cost (PKR)', 'Total Amount (PKR)']
    const csvRows = [
      headers.join(','),
      ...(result.lines || []).map((line) =>
        [
          `"${String(line.name || '').replace(/"/g, '""')}"`,
          `"${CATEGORY_LABELS[line.category] || line.category || ''}"`,
          line.qty,
          line.unitCost,
          line.amount,
        ].join(',')
      ),
      `"Fixed Capital Subtotal","","","",${result.fixedCapital}`,
      `"Working Capital Buffer (${result.wcMonths} mo)","","","",${result.workingCapital}`,
      `"Total Capital Investment","","","",${result.totalInvestment}`,
      '',
      'Income statement,Monthly (PKR)',
      ...rows.map(([label, amount]) => '"' + label.replaceAll('"', '""') + '",' + amount),
    ]
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${String(title).replace(/[^a-zA-Z0-9_-]/g, '_')}_CapEx.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  return (
    <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Panel className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/45"> <UiText text={"Total funds employed"} /> </div>
              <div className="mt-1 font-serif text-4xl text-pine dark:text-green-200">
                {formatPKR(result.totalInvestment)}
              </div>
            </div>
            <Viability value={result.viability} />
          </div>
          <div aria-hidden="true" className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart accessibilityLayer={false}>
                <Pie
                  rootTabIndex={-1}
                  data={slices}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {slices.map((slice, index) => (
                    <Cell key={slice.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatPKR(value)}
                  contentStyle={
                    dark ? { background: '#111b14', border: '1px solid rgba(255,255,255,0.1)', color: '#e8e0c8' } : {}
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-1.5 text-sm">
            {slices.map((slice, index) => {
              const share = result.totalInvestment > 0 ? Math.round((slice.amount / result.totalInvestment) * 100) : 0
              return (
                <li key={slice.name} className="flex justify-between gap-3 dark:text-sand/80">
                  <span className="flex items-center gap-2">
                    <i
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ background: COLORS[index % COLORS.length] }}
                    />
                    {translateStaticUi(slice.name)}
                  </span>
                  <span className="font-medium">
                    {formatPKR(slice.amount)} <span className="text-xs text-ink/45 dark:text-sand/45">({share}%)</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </Panel>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Panel className="p-4">
              <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/40">
                <UiText text="Payback" />
              </div>
              <div className="mt-1 font-serif text-2xl dark:text-sand">
                {result.paybackMonths ? `${result.paybackMonths.toFixed(1)} mo` : '—'}
              </div>
              <div className="mt-0.5 text-[11px] text-ink/50 dark:text-sand/40">
                {result.paybackMonths ? `${(result.paybackMonths / 12).toFixed(1)} yr recovery` : <UiText text={"Cashflow <= 0"} />}
              </div>
            </Panel>
            <Panel className="p-4">
              <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/40"><UiText text={"Annual return"} /></div>
              <div className="mt-1 font-serif text-2xl dark:text-sand">{Math.round(result.annualRoi * 100)}%</div>
              <div className="mt-0.5 text-[11px] text-ink/50 dark:text-sand/40"><UiText text={"Return on total capital"} /></div>
            </Panel>
            <Panel className="p-4">
              <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/40"><UiText text={"Breakeven sales"} /></div>
              <div className="mt-1 font-serif text-2xl dark:text-sand">
                {result.breakevenRevenue == null ? <UiText text={"Unreachable"} /> : formatCompact(result.breakevenRevenue)}
              </div>
              <div className="mt-0.5 text-[11px] text-ink/50 dark:text-sand/40">
                {result.breakevenRevenue == null ? <UiText text={"Raise price or lower variable costs"} /> : <UiText text={"Monthly revenue floor"} />}
              </div>
            </Panel>
          </div>

          <Panel className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"Monthly pro forma picture"} /></h2>
              <span className="rounded-full bg-pine/10 px-2.5 py-0.5 text-xs font-semibold text-pine dark:bg-moss/20 dark:text-moss">
                {result.utilization}<UiText text={"% Capacity ·"} /> {result.employees} <UiText text={"FTE"} /> </span>
            </div>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {rows.map(([label, value], index) => (
                  <tr key={index} className="border-b border-line last:border-0 dark:border-white/10">
                    <td className="py-2 text-ink/70 dark:text-sand/70">{displayRow(label, index)}</td>
                    <td
                      className={`py-2 text-right font-medium dark:text-sand ${label.startsWith('Monthly net') && value < 0 ? 'text-rust dark:text-red-400' : label.startsWith('Monthly net') ? 'text-pine font-bold dark:text-green-300' : ''}`}
                    >
                      {formatPKR(value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-sm leading-relaxed text-ink/75 dark:text-sand/70">{lang === 'ur' ? <>
              اس منصوبے کے لیے {formatPKR(result.totalInvestment)} درکار ہیں، جن میں {formatPKR(result.fixedCapital)} مستقل اور {formatPKR(result.workingCapital)} ورکنگ کیپیٹل شامل ہے۔
              صلاحیت کے {result.utilization}٪ استعمال پر ماہانہ آمدن {formatPKR(result.monthly.revenue)} اور خالص بچت {formatPKR(result.monthly.net)} ہے۔
              {' '}تخمینی سرمایہ واپسی {result.paybackMonths ? `${result.paybackMonths.toFixed(1)} ماہ` : 'ماہانہ نقدی صفر یا منفی رہنے تک ممکن نہیں'} اور سالانہ منافع {Math.round(result.annualRoi * 100)}٪ ہے۔
              {' '}اس تخمینے کی درجہ بندی: {translateStaticUi(result.viability)}۔
            </> : result.narrative}</p>
            {Array.isArray(result.insights) && result.insights.length > 0 ? (
              <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-ink/70 dark:text-sand/65">
                {result.insights.map((note) => (
                  <li key={note} className="rounded-xl bg-sand/70 px-3 py-2 dark:bg-white/5">
                    {displayInsight(note)}
                  </li>
                ))}
              </ul>
            ) : null}
            {result.operating?.breakevenUnits ? (
              <p className="mt-2 text-xs text-ink/55 dark:text-sand/50"> <UiText text={"Operating break-even is about"} /> {result.operating.breakevenUnits.toLocaleString()}{' '}
                {result.unitLabel || 'units'} <UiText text={"a month, at"} />{' '}
                {'PKR ' + result.operating.contributionPerUnit.toLocaleString('en-PK', { maximumFractionDigits: 6 })}{' '} <UiText text={"contribution each."} /> </p>
            ) : null}
          </Panel>
        </div>
      </div>

      {/* 24-Month Cumulative Cashflow & Payback Trajectory + Working Capital Detail */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Panel className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/40"> <UiText text={"Capital Recovery Horizon"} /> </div>
              <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"24-Month Cumulative Cash Position"} /></h2>
            </div>
            <span className="text-xs text-ink/55 dark:text-sand/50"> <UiText text={"Crosses PKR 0 at"} /> {result.paybackMonths ? `Month ${result.paybackMonths.toFixed(1)}` : 'N/A'}
            </span>
          </div>
          <div aria-hidden="true" className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trajectoryData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={dark ? 'rgba(255,255,255,0.08)' : '#e5e0d3'} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: dark ? '#b8b29e' : '#5e665f' }} interval={3} />
                <YAxis
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 10, fill: dark ? '#b8b29e' : '#5e665f' }}
                  width={78}
                />
                <Tooltip
                  formatter={(val) => [formatPKR(val), 'Net Cumulative Position']}
                  contentStyle={
                    dark ? { background: '#111b14', border: '1px solid rgba(255,255,255,0.1)', color: '#e8e0c8' } : {}
                  }
                />
                <ReferenceLine y={0} stroke={dark ? '#fcd34d' : '#b47b22'} strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke={dark ? '#4ade80' : '#0c3b2e'}
                  fill={dark ? 'rgba(74, 222, 128, 0.18)' : 'rgba(12, 59, 46, 0.14)'}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* Working Capital Breakdown */}
        <Panel className="p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/40"><UiText text={"Liquidity Buffer"} /></div>
            <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"Working Capital Structure"} /></h2>
            <p className="mt-1 text-xs text-ink/60 dark:text-sand/55"> <UiText text={"Sized for"} /> {result.wcMonths} <UiText text={"months of operating cash reserve plus trade cycle working capital."} /> </p>
            {result.workingCapitalDetail ? (
              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between border-b border-line pb-2 dark:border-white/10">
                  <span className="text-ink/70 dark:text-sand/70"><UiText text={"OpEx Cash Buffer ("} />{result.wcMonths} <UiText text={"mo)"} /></span>
                  <span className="font-medium dark:text-sand">
                    {formatPKR(result.workingCapitalDetail.cashBuffer)}
                  </span>
                </div>
                <div className="flex justify-between border-b border-line pb-2 dark:border-white/10">
                  <span className="text-ink/70 dark:text-sand/70"><UiText text={"Inventory Holding"} /></span>
                  <span className="font-medium dark:text-sand">{formatPKR(result.workingCapitalDetail.inventory)}</span>
                </div>
                <div className="flex justify-between border-b border-line pb-2 dark:border-white/10">
                  <span className="text-ink/70 dark:text-sand/70"><UiText text={"Trade Receivables (15d)"} /></span>
                  <span className="font-medium dark:text-sand">
                    {formatPKR(result.workingCapitalDetail.receivables)}
                  </span>
                </div>
                <div className="flex justify-between border-b border-line pb-2 dark:border-white/10">
                  <span className="text-ink/70 dark:text-sand/70"><UiText text={"Less: Trade Payables (10d)"} /></span>
                  <span className="font-medium text-pine dark:text-moss">
                    {formatPKR(-(result.workingCapitalDetail.payables || 0))}
                  </span>
                </div>
                <div className="flex justify-between pt-1 font-bold text-pine dark:text-green-200">
                  <span><UiText text={"Net Working Capital Required"} /></span>
                  <span>{formatPKR(result.workingCapital)}</span>
                </div>
              </div>
            ) : null}
          </div>
        </Panel>
      </div>

      {/* 3-Scenario Sensitivity & Downside Stress-Test Matrix */}
      {scenarios.length > 0 && (
        <Panel className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/40"> <UiText text={"Risk & Resilience"} /> </div>
              <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"Sensitivity & Downside Stress-Test (±15%)"} /></h2>
            </div>
            <span className="text-xs text-ink/55 dark:text-sand/50"> <UiText text={"Evaluates margin resilience against utilization or pricing shocks"} /> </span>
          </div>
          <div tabIndex={0} role="region" aria-label={translateStaticUi("Revenue sensitivity scenarios")} className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs uppercase tracking-[0.12em] text-ink/45 dark:text-sand/40">
                <tr>
                  <th className="py-2 font-medium"><UiText text={"Scenario Case"} /></th>
                  <th className="py-2 text-right font-medium">
                    <UiText text="Monthly Revenue" />
                  </th>
                  <th className="py-2 text-right font-medium"><UiText text={"Monthly Net Surplus"} /></th>
                  <th className="py-2 text-right font-medium"><UiText text={"Annual ROI"} /></th>
                  <th className="py-2 text-right font-medium">
                    <UiText text="Payback" />
                  </th>
                  <th className="py-2 text-right font-medium"><UiText text={"Verdict"} /></th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((sc) => (
                  <tr
                    key={sc.label}
                    className={`border-t border-line dark:border-white/10 ${sc.isBase ? 'bg-sand/60 font-semibold dark:bg-white/[0.04]' : ''}`}
                  >
                    <td className="py-2.5 dark:text-sand">{translateStaticUi(sc.label)}</td>
                    <td className="py-2.5 text-right dark:text-sand/80">{formatPKR(sc.revenue)}</td>
                    <td
                      className={`py-2.5 text-right font-medium ${sc.net < 0 ? 'text-rust dark:text-red-400' : 'text-pine dark:text-green-300'}`}
                    >
                      {formatPKR(sc.net)}
                    </td>
                    <td className="py-2.5 text-right dark:text-sand/80">{Math.round(sc.annualRoi * 100)}%</td>
                    <td className="py-2.5 text-right dark:text-sand/80">
                      {sc.paybackMonths ? `${sc.paybackMonths.toFixed(1)} mo` : '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      <Viability value={sc.viability} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Itemized Fixed Capital Schedule + CSV Export */}
      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"Fixed capital schedule"} /></h2>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-pine dark:border-white/15 dark:bg-white/10 dark:text-sand"
          >
            <Download size={13} /> <UiText text={"Export Schedule CSV"} /> </button>
        </div>
        <div tabIndex={0} role="region" aria-label={translateStaticUi("Fixed capital schedule")} className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-[0.12em] text-ink/45 dark:text-sand/40">
              <tr>
                <th className="py-2 font-medium"><UiText text={"Item"} /></th>
                <th className="py-2 font-medium">
                  <UiText text="Category" />
                </th>
                <th className="py-2 text-right font-medium"><UiText text={"Qty"} /></th>
                <th className="py-2 text-right font-medium"><UiText text={"Unit cost"} /></th>
                <th className="py-2 text-right font-medium"><UiText text={"Amount"} /></th>
              </tr>
            </thead>
            <tbody>
              {result.lines.map((line) => (
                <tr key={line.key} className="border-t border-line dark:border-white/10">
                  <td className="py-2 dark:text-sand">{line.name}</td>
                  <td className="py-2 text-ink/60 dark:text-sand/50">{translateStaticUi(CATEGORY_LABELS[line.category])}</td>
                  <td className="py-2 text-right dark:text-sand/70">{line.qty}</td>
                  <td className="py-2 text-right dark:text-sand/70">{formatPKR(line.unitCost)}</td>
                  <td className="py-2 text-right font-medium dark:text-sand/85">{formatPKR(line.amount)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-pine/30 font-bold text-pine dark:border-moss/40 dark:text-green-200">
                <td className="py-2.5" colSpan={4}> <UiText text={"Total Fixed Capital Outlay"} /> </td>
                <td className="py-2.5 text-right">{formatPKR(result.fixedCapital)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

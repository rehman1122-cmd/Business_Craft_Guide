import { useI18n } from '../../context/I18nContext'
import { useState } from 'react'

export function CapexSimulator() {
  const { tr } = useI18n()
  const [capital, setCapital] = useState(2000000)
  const [sector, setSector] = useState('tech')

  const profiles = {
    tech: { name: 'Technology & B2B SaaS', fixedPct: 0.35, margin: '80%', payback: 14 },
    food: { name: 'Food & Beverage / Cafe', fixedPct: 0.65, margin: '64%', payback: 16 },
    retail: { name: 'D2C Retail & Brand', fixedPct: 0.5, margin: '62%', payback: 11 },
    agri: { name: 'Agriculture & Polytunnels', fixedPct: 0.7, margin: '48%', payback: 18 },
    services: { name: 'Professional Services', fixedPct: 0.25, margin: '78%', payback: 7 },
  }

  const p = profiles[sector]
  const fixedCost = Math.round(capital * p.fixedPct)
  const workingCapital = capital - fixedCost
  const monthlyBurn = Math.round(workingCapital / 5.5)

  return (
    <div className="rounded-3xl border border-line bg-paper p-8 shadow-card dark:border-white/10 dark:bg-white/5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 pb-4 dark:border-white/10">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-pine dark:text-green-200">
            {tr('Interactive Feasibility Engine')}
          </span>
          <h3 className="font-serif text-2xl text-pine dark:text-sand">{tr('Live CapEx Simulator')}</h3>
        </div>
        <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-pine dark:bg-white/10 dark:text-sand">
          {tr('Illustrative Benchmark · Estimates Only')}
        </span>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
            {tr('Select Industry Sector')}
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(profiles).map(([key, val]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSector(key)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  sector === key
                    ? 'border-pine bg-pine text-sand dark:border-moss dark:bg-moss'
                    : 'border-line bg-white text-ink/75 hover:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand/75'
                }`}
              >
                {tr(val.name.split(' ')[0])}
              </button>
            ))}
          </div>

          <div className="mt-6">
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="capex-capital-range" className="uppercase tracking-wider text-ink/60 dark:text-sand/60">
                {tr('Total Capital Outlay')}
              </label>
              <span className="font-mono text-pine dark:text-green-200">
                {tr('PKR')} {(capital / 100000).toFixed(1)} {tr('Lakh')}
              </span>
            </div>
            <input
              id="capex-capital-range"
              type="range"
              min={500000}
              max={10000000}
              step={250000}
              value={capital}
              onChange={(e) => setCapital(Number(e.target.value))}
              className="mt-3 w-full accent-pine dark:accent-moss"
            />
            <div className="flex justify-between text-[10px] text-ink/40 dark:text-sand/40">
              <span>{tr('PKR 5 Lakh')}</span>
              <span>{tr('PKR 50 Lakh')}</span>
              <span>{tr('PKR 1 Crore')}</span>
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl bg-sand/60 p-5 text-xs dark:bg-white/5">
          <div className="flex items-center justify-between border-b border-line/60 pb-2 dark:border-white/10">
            <span className="text-ink/65 dark:text-sand/60">{tr('Fixed CapEx (Equipment & Setup)')}</span>
            <span className="font-mono font-bold text-pine dark:text-green-200">
              {tr('PKR')} {fixedCost.toLocaleString('en-PK')}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-line/60 pb-2 dark:border-white/10">
            <span className="text-ink/65 dark:text-sand/60">{tr('Working Capital Reserve (5–6 Mo Buffer)')}</span>
            <span className="font-mono font-bold text-pine dark:text-green-200">
              {tr('PKR')} {workingCapital.toLocaleString('en-PK')}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-line/60 pb-2 dark:border-white/10">
            <span className="text-ink/65 dark:text-sand/60">{tr('Estimated Monthly Operational Burn')}</span>
            <span className="font-mono font-bold text-ink/80 dark:text-sand/80">
              {tr('PKR')} {monthlyBurn.toLocaleString('en-PK')}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-line/60 pb-2 dark:border-white/10">
            <span className="text-ink/65 dark:text-sand/60">{tr('Illustrative Gross Margin Range')}</span>
            <span className="font-mono font-bold text-pine dark:text-green-300">{p.margin}</span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="font-semibold text-ink dark:text-sand">{tr('Illustrative Payback Target')}</span>
            <span className="rounded-full bg-pine/10 px-2.5 py-0.5 font-mono font-bold text-pine dark:bg-moss/20 dark:text-green-200">
              {p.payback} {tr('Months (Estimate)')}
            </span>
          </div>
          <p className="pt-1 text-[10px] text-ink/50 dark:text-sand/45">
            {tr('Illustrative sector ratios only — verify quotes and unit economics in the Feasibility Lab.')}
          </p>
        </div>
      </div>
    </div>
  )
}

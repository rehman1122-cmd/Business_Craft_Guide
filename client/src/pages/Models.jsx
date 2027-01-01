import { UiText, useI18n } from '../context/I18nContext'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpDown, Columns, Plus, X } from 'lucide-react'
import { api } from '../api'
import { Button, Notice, Panel, Viability } from '../components/ui'
import { Seo } from '../components/Seo'
import { useAuth } from '../context/AuthContext'
import { formatCompact, formatDate, formatPKR } from '../lib/format'

export function Models() {
  const { tr: translateStaticUi } = useI18n()
  const { token } = useAuth()
  const [models, setModels] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [viabilityFilter, setViabilityFilter] = useState('All')
  const [sortBy, setSortBy] = useState('newest')
  const [compareIds, setCompareIds] = useState([])

  useEffect(() => {
    api('/capex', { token })
      .then((data) => setModels(data.models))
      .catch((err) => setError(err.message))
  }, [token])

  function toggleCompare(id) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id)
      if (prev.length >= 3) return [...prev.slice(1), id]
      return [...prev, id]
    })
  }

  const visible = useMemo(() => {
    if (!models) return []
    const filtered = models.filter((model) => {
      const matchesQuery = `${model.title} ${model.sectorName} ${model.region?.name || ''}`
        .toLowerCase()
        .includes(query.toLowerCase())
      if (!matchesQuery) return false
      if (viabilityFilter === 'All') return true
      if (viabilityFilter === 'Viable') return model.result?.viability === 'Viable'
      if (viabilityFilter === 'Marginal') return model.result?.viability === 'Marginal'
      return model.result?.viability !== 'Viable' && model.result?.viability !== 'Marginal'
    })

    return [...filtered].sort((a, b) => {
      if (sortBy === 'roi') return (b.result?.annualRoi || 0) - (a.result?.annualRoi || 0)
      if (sortBy === 'payback') {
        const pa = a.result?.paybackMonths ?? 9999
        const pb = b.result?.paybackMonths ?? 9999
        return pa - pb
      }
      if (sortBy === 'outlay') return (a.result?.totalInvestment || 0) - (b.result?.totalInvestment || 0)
      return new Date(b.createdAt) - new Date(a.createdAt)
    })
  }, [models, query, viabilityFilter, sortBy])

  if (error) return <Notice>{error}</Notice>
  if (!models)
    return (
      <p className="text-sm text-ink/60 dark:text-sand/50">
        <UiText text="Loading saved models…" />
      </p>
    )

  const comparedModels = models.filter((m) => compareIds.includes(m.id))

  return (
    <div className="space-y-6">
      <Seo
        title="Saved CapEx Plans & Portfolio Comparator | Business Craft Guide"
        description="Portfolio of saved capital expenditure and unit economics feasibility models with side-by-side comparison."
        path="/app/models"
        noindex
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80"> <UiText text={"My Portfolio ("} />{models.length})
          </p>
          <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100">
            <UiText text="Saved Feasibility Plans" />
          </h1>
          <p className="mt-1 text-xs text-ink/60 dark:text-sand/55"> <UiText text={"Select up to 3 saved plans using “Compare” to evaluate capital outlay, ROI, and payback side-by-side."} /> </p>
        </div>
        <Link to="/app/lab">
          <Button>
            <Plus size={15} />
            <UiText text="New Feasibility Study" />
          </Button>
        </Link>
      </div>

      {/* Filter, Search & Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Viable', 'Marginal', 'Other'].map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setViabilityFilter(tier)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                viabilityFilter === tier
                  ? 'bg-pine text-sand dark:bg-moss'
                  : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs dark:border-white/15 dark:bg-white/8">
            <ArrowUpDown size={13} className="text-ink/50 dark:text-sand/50" />
            <select
              aria-label={translateStaticUi("Sort saved plans")}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent text-xs font-medium text-ink outline-none dark:text-sand"
            >
              <option value="newest"><UiText text={"Sort: Newest First"} /></option>
              <option value="roi"><UiText text={"Sort: Highest Annual ROI"} /></option>
              <option value="payback"><UiText text={"Sort: Fastest Payback"} /></option>
              <option value="outlay"><UiText text={"Sort: Lowest Capital Outlay"} /></option>
            </select>
          </div>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={translateStaticUi("Search plans, sector, region…")}
            className="w-full max-w-xs rounded-full border border-line bg-paper px-4 py-1.5 text-sm outline-none focus:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand dark:placeholder-sand/30 dark:focus:border-moss"
          />
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      {comparedModels.length >= 2 && (
        <Panel className="border-pine/35 p-5 dark:border-moss/40">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Columns size={17} className="text-pine dark:text-moss" />
              <h2 className="font-serif text-xl font-bold text-pine dark:text-green-100"> <UiText text={"Side-by-Side Feasibility Comparison ("} />{comparedModels.length} <UiText text={"Plans)"} /> </h2>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs text-ink/60 hover:text-ink dark:border-white/15 dark:text-sand/60"
            >
              <X size={12} />
              <UiText text="Clear comparison" />
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line text-left dark:border-white/10">
                  <th className="py-2 text-xs uppercase tracking-wider text-ink/50 dark:text-sand/45">
                    <UiText text="Metric" />
                  </th>
                  {comparedModels.map((m) => (
                    <th key={m.id} className="py-2 font-serif text-base text-pine dark:text-green-200">
                      <Link to={`/app/models/${m.id}`} className="hover:underline">
                        {m.title}
                      </Link>
                      <div className="font-sans text-[11px] font-normal text-ink/55 dark:text-sand/50">
                        {m.sectorName} · {m.facilitySize}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line dark:divide-white/10">
                {[
                  ['Total Capital Outlay', (m) => formatPKR(m.result?.totalInvestment)],
                  ['Fixed Asset CapEx', (m) => formatPKR(m.result?.fixedCapital)],
                  ['Working Capital Buffer', (m) => formatPKR(m.result?.workingCapital)],
                  ['Monthly Gross Revenue', (m) => formatPKR(m.result?.monthly?.revenue)],
                  ['Monthly Net Surplus', (m) => formatPKR(m.result?.monthly?.net)],
                  [
                    'Breakeven Revenue',
                    (m) => (m.result?.breakevenRevenue == null ? 'Unreachable' : formatPKR(m.result.breakevenRevenue)),
                  ],
                  [
                    'Indicative Payback',
                    (m) => (m.result?.paybackMonths ? `${m.result.paybackMonths.toFixed(1)} months` : 'Not Reached'),
                  ],
                  ['Projected Annual ROI', (m) => `${Math.round((m.result?.annualRoi || 0) * 100)}% p.a.`],
                  ['Region & Staffing', (m) => `${m.region?.name || 'National'} · ${m.result?.employees || 1} FTE`],
                ].map(([label, getter]) => (
                  <tr key={label}>
                    <td className="py-2 text-xs font-medium text-ink/65 dark:text-sand/65">{label}</td>
                    {comparedModels.map((m) => (
                      <td key={m.id} className="py-2 font-medium text-ink dark:text-sand">
                        {getter(m)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="py-2.5 text-xs font-medium text-ink/65 dark:text-sand/65">
                    <UiText text="Viability Verdict" />
                  </td>
                  {comparedModels.map((m) => (
                    <td key={m.id} className="py-2.5">
                      <Viability value={m.result?.viability} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Portfolio Cards */}
      <div className="grid gap-3">
        {visible.length === 0 ? (
          <Panel className="p-5 text-sm text-ink/60 dark:text-sand/50">
            <UiText text="No matching plans found. Run a study in the Feasibility Lab and save it." />
          </Panel>
        ) : null}
        {visible.map((model) => {
          const isCompared = compareIds.includes(model.id)
          return (
            <Panel
              key={model.id}
              className={`flex flex-wrap items-center justify-between gap-3 p-5 transition ${
                isCompared
                  ? 'border-pine bg-pine/[0.03] dark:border-moss dark:bg-moss/10'
                  : 'hover:border-pine/30 dark:hover:border-moss/30'
              }`}
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={`/app/models/${model.id}`}
                  className="font-serif text-lg font-bold text-ink hover:text-pine dark:text-sand dark:hover:text-moss"
                >
                  {model.title}
                </Link>
                <div className="mt-0.5 text-sm text-ink/55 dark:text-sand/50">
                  {model.sectorName} · <span className="capitalize">{model.facilitySize}</span> · {model.region?.name} ·{' '}
                  {formatDate(model.createdAt)}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-ink/60 dark:text-sand/55">
                  <span>
                    <UiText text="ROI:" />
                    <strong>{Math.round((model.result?.annualRoi || 0) * 100)}%</strong>
                  </span>
                  <span>
                    <UiText text="Payback:" />{' '}
                    <strong>{model.result?.paybackMonths ? `${model.result.paybackMonths.toFixed(1)} mo` : '—'}</strong>
                  </span>
                  <span>
                    <UiText text="Monthly Surplus:" />
                    <strong>{formatCompact(model.result?.monthly?.net || 0)}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => toggleCompare(model.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    isCompared
                      ? 'border-pine bg-pine text-sand dark:border-moss dark:bg-moss'
                      : 'border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
                  }`}
                >
                  {isCompared ? <UiText text={"Comparing ✓"} /> : <UiText text={"Compare"} />}
                </button>
                <Link to={`/app/models/${model.id}`} className="text-right">
                  <div className="font-serif text-2xl text-pine dark:text-green-200">
                    {formatCompact(model.result.totalInvestment)}
                  </div>
                  <Viability value={model.result.viability} />
                </Link>
              </div>
            </Panel>
          )
        })}
      </div>
    </div>
  )
}

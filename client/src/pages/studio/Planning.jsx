import { UiText } from '../../context/I18nContext'
import { ExpenseEditor } from '../../components/ExpenseEditor'
import { expenseInputs } from '../../lib/expenseInputs'
import { useAdvisorLanguage } from '../../lib/advisorLanguage'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Button, Field, inputClass } from '../../components/ui'
import { Card, Fields, Metric } from './Controls'
import { pkr, rankVentures, scenario } from './finance'

export function Discover({ templates, regions, user, summary, run, busy, setModelId }) {
  const { studioLanguage } = useAdvisorLanguage()
  const [prefs, setPrefs] = useState(null),
    [selected, setSelected] = useState(''),
    [saved, setSaved] = useState(''),
    [explanation, setExplanation] = useState('')
  const region = regions.find((r) => r.id === prefs?.regionId)
  const ranked = prefs ? rankVentures(templates, prefs, region) : []
  const t = ranked.find((r) => r.id === selected)
  const [budgets, setBudgets] = useState({})
  const operatingBudget = budgets[selected] ?? {}
  const [expanded, setExpanded] = useState(false)
  function find(e) {
    e.preventDefault()
    setPrefs(Object.fromEntries(new FormData(e.currentTarget)))
    setSelected('')
    setSaved('')
    setExplanation('')
  }
  function start(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const title = form.get('title')
    const unitCosts = Object.fromEntries(t.lineItems.map((item) => [item.key, Number(form.get('cost-' + item.key))]))
    const budget = Number(prefs.budget)
    run(async () => {
      const { model } = await api('/capex', {
        method: 'POST',
        body: {
          regionId: region.id,
          templateId: t.id,
          facilitySize: 'micro',
          title,
          unitCosts,
          ...expenseInputs(operatingBudget),
          materialPercent: Number(form.get('materials')),
          rent: Number(form.get('rent')),
          utilities: Number(form.get('utilities')),
          pricePerUnit: Number(form.get('price')),
        },
      })
      setModelId(model.id)
      setSaved(model.id)
      if (!summary.hasProfile) {
        try {
          await api('/roadmap/intake', {
            method: 'POST',
            body: {
              businessName: title,
              regionId: region.id,
              industry: t.industry,
              stage: 'idea',
              teamSize: 1,
              entityType: form.get('entity'),
              facilitySize: 'micro',
              budgetRange:
                budget < 500000 ? 'under500k' : budget < 2000000 ? '500k_2m' : budget < 5000000 ? '2m_5m' : 'above5m',
              primaryGoal: `Validate ${t.title} in ${region.name} with paying customers. Target ${pkr(prefs.income)} monthly.`,
            },
          })
        } catch (err) {
          return { notice: 'Financial model saved. Complete the roadmap separately. ' + err.message }
        }
      }
      return {
        notice: summary.hasProfile
          ? 'Model saved. Your existing roadmap was preserved.'
          : 'Financial model and roadmap created.',
      }
    })
  }
  return (
    <>
      <Card
        title="What can you start?"
        help="Compare micro businesses with your budget, time and skills. Estimates use 70% capacity and three months of operating costs."
      >
        <form onSubmit={find} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Fields
            fields={[
              ['budget', 'Budget in PKR', 'number', 300000],
              ['income', 'Monthly profit target in PKR', 'number', 40000],
              ['hours', 'Hours per week', 'number', 25, { min: 1, max: 168 }],
              ['education', 'Education', ['Other', 'Graduate']],
              ['skills', 'Skills', 'text', 'Teaching, design'],
              ['resources', 'Resources available', 'text', 'Laptop, phone'],
              ['risk', 'Risk tolerance', ['Low', 'Medium', 'High']],
              ['mode', 'Work format', ['Either', 'Online', 'Physical']],
            ]}
          />
          <Field label="City">
            <select name="regionId" required defaultValue={user.region?.id || regions[0]?.id} className={inputClass}>
              {regions.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <Button disabled={busy || !regions.length}><UiText text={"Find matches"} /></Button>
          </div>
        </form>
      </Card>
      {prefs && (
        <Card
          title={'Your matches in ' + region.name}
          help="The fit score is a planning heuristic. A local cluster adds two points. Missing cluster data does not imply low demand."
        >
          <div className="grid gap-3 xl:grid-cols-3">
            {ranked.slice(0, expanded ? ranked.length : 3).map((r) => (
              <article
                key={r.id}
                className="rounded-2xl border border-line p-4 space-y-3 flex flex-col dark:border-white/20"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-lg">{r.title}</h3>
                  <strong className="rounded-full px-3 py-1 bg-pine text-white">{r.score}/100</strong>
                </div>
                <p>
                  {r.risk} <UiText text={"risk ·"} /> {r.hours} <UiText text={"h/week ·"} /> {r.mode}
                  <br />
                  {r.skill} · {r.resource}
                </p>
                <p> <UiText text={"Start with"} /> <strong>{pkr(r.plan.totalInvestment)}</strong>
                  <br /> <UiText text={"Monthly cost"} /> {pkr(r.plan.monthlyRevenue - r.plan.monthlyNet)}
                  <br /> <UiText text={"Monthly profit"} /> {pkr(r.plan.monthlyNet)}
                  <br /> <UiText text={"Funding gap"} /> {pkr(r.gap)}
                </p>
                <details className="flex-1">
                  <summary className="cursor-pointer font-medium"><UiText text={"Why this score?"} /></summary>
                  {r.checks.map(([n, ok, label]) => (
                    <p key={label}>
                      {ok ? '✓' : '–'} {label} · {ok ? n : 0}/{n}
                    </p>
                  ))}
                </details>
                <Button
                  variant={selected === r.id ? 'primary' : 'secondary'}
                  onClick={() => {
                    setSelected(r.id)
                    setSaved('')
                    setExplanation('')
                  }}
                > <UiText text={"Review"} /> {r.title}
                </Button>
              </article>
            ))}
          </div>
          <Button variant="ghost" onClick={() => setExpanded(!expanded)}>
            {expanded ? <UiText text={"Show top three"} /> : <UiText text={"Compare all businesses"} />}
          </Button>
        </Card>
      )}
      {t && (
        <Card title={t.title + ' · launch budget'} help={t.summary}>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const result = await api('/advisor/chat', {
                  method: 'POST',
                  timeoutMs: 60000,
                  body: {
                    language: studioLanguage,
                    message: `Explain this fit score. Suggest a small paid pilot and reasons to walk away. Business ${t.title}, city ${region.name}, gap ${t.gap} PKR. Scoring data ${JSON.stringify(t.checks)}`,
                  },
                })
                if (result.provider === 'Business Craft Advisor') {
                  setExplanation(
                    'Live AI is unavailable. Review the weighted checks above. Pilot with three paying customers and verify the largest input cost before committing capital.'
                  )
                  return { notice: 'Local guidance' }
                }
                setExplanation(result.text)
              }, 'Advisor response received')
            }
          > <UiText text={"Explain fit with AI"} /> </Button>
          <p><UiText text={"Asking the advisor sends the score details and venture profile to the configured provider."} /></p>
          {explanation && (
            <p dir="auto" className="whitespace-pre-wrap">
              {explanation}
            </p>
          )}
          {saved ? (
            <p role="status"> <UiText text={"Model saved."} />{' '}
              <Link className="underline" to={'/app/models/' + saved}> <UiText text={"View model"} /> </Link>{' '}
              ·{' '}
              <Link className="underline" to="/app/roadmap"> <UiText text={"Open roadmap"} /> </Link>{' '}
              ·{' '}
              <Link className="underline" to="/app/studio/risk">
                <UiText text="Stress test" />
              </Link>
            </p>
          ) : (
            <form key={t.id} className="grid gap-3 sm:grid-cols-2" onSubmit={start}>
              <Fields
                fields={[
                  ['title', 'Venture name', 'text', t.title, { minLength: 3 }],
                  ...(!summary.hasProfile ? [['entity', 'Entity type', ['sole_prop', 'llc_smc', 'pvt_ltd']]] : []),
                  ...t.lineItems.map((i) => [
                    'cost-' + i.key,
                    i.name + ' · PKR per ' + i.unit,
                    'number',
                    i.unitCost,
                    { max: 1e8 },
                  ]),
                  [
                    'materials',
                    'Materials / direct costs (%)',
                    'number',
                    Number((t.cogsRatio * 100).toFixed(2)),
                    { max: 100, step: 0.01 },
                  ],
                  ['rent', 'Monthly rent (PKR)', 'number', Math.round(t.rentBase * 0.55), { max: 1e8 }],
                  ['utilities', 'Monthly utilities (PKR)', 'number', Math.round(t.utilityBase * 0.55), { max: 1e8 }],
                  ['price', 'Selling price per unit (PKR)', 'number', t.pricePerUnit, { min: 1, max: 1e8 }],
                ]}
              />
              <ExpenseEditor
                directCostNote={t.directCostNote}
                rows={t.expensePlans?.micro}
                value={operatingBudget}
                onChange={(value) => setBudgets((current) => ({ ...current, [selected]: value }))}
              />
              <p className="sm:col-span-2">
                {summary.hasProfile
                  ? <UiText text={"Saves a new model and keeps your existing roadmap."} />
                  : <UiText text={"Creates a financial model and an idea-stage roadmap for a solo founder."} />}{' '} <UiText text={"Replace illustrative prices with local quotes before committing money."} /> </p>
              <div>
                <Button disabled={busy}><UiText text={"Start this business"} /></Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </>
  )
}
const defaults = { demand: -10, materials: 10, utilities: 15, rent: 0, salaries: 0, delay: 15 }
export function Stress({ model }) {
  return model ? (
    <Simulator key={model.id} model={model} />
  ) : (
    <Card title="Stress test">
      <Link to="/app/studio/discover" className="underline"> <UiText text={"Create a financial model first →"} /> </Link>
    </Card>
  )
}
function Simulator({ model }) {
  const result = model.result
  const [inputs, setInputs] = useState({ ...defaults, cash: result.workingCapitalDetail.cashBuffer })
  const values = Object.fromEntries(
    Object.entries(inputs).map(([key, v]) => [
      key,
      Math.min(
        key === 'cash' ? 1e9 : key === 'delay' ? 180 : 300,
        Math.max(['delay', 'cash'].includes(key) ? 0 : -100, Number(v) || 0)
      ),
    ])
  )
  const rows = [
    ['Original', {}],
    ['Optimistic', { demand: 15, materials: -5 }],
    ['Realistic · edited', values],
    [
      'Worst case',
      {
        demand: Math.min(-40, values.demand),
        materials: Math.max(30, values.materials),
        utilities: Math.max(40, values.utilities),
        salaries: Math.max(10, values.salaries),
        rent: Math.max(20, values.rent),
        delay: Math.max(60, values.delay),
      },
    ],
  ].map(([label, changes]) => ({ label, ...scenario(result, changes, values.cash) }))
  const max = Math.max(...rows.map((r) => Math.abs(r.net)), 1)
  return (
    <>
      <Card
        title="How long can you keep trading?"
        help="Change monthly assumptions. Demand changes both sales and volume costs. Late collection ties up cash once. All four cases use the same starting cash."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Object.keys(inputs).map((key) => (
            <Field
              label={
                key === 'cash'
                  ? 'Cash available (PKR)'
                  : key === 'delay'
                    ? 'Extra collection days'
                    : key[0].toUpperCase() + key.slice(1) + ' change (%)'
              }
              key={key}
            >
              <input
                type="number"
                className={inputClass}
                value={inputs[key]}
                min={['delay', 'cash'].includes(key) ? 0 : -100}
                max={key === 'cash' ? 1e9 : key === 'delay' ? 180 : 300}
                onBlur={() => setInputs({ ...inputs, [key]: values[key] })}
                onChange={(e) => setInputs({ ...inputs, [key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        <details>
          <summary className="cursor-pointer"><UiText text={"Scenario assumptions"} /></summary>
          <p> <UiText text={"Optimistic assumes demand +15% and material prices −5%. Worst case uses at least a 40% sales drop, 30% material increase, 40% utility increase, 20% rent increase, 10% salary increase and 60 extra collection days. Inputs use −100% to +300% and up to 180 days."} /> </p>
        </details>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        {rows.map((r) => (
          <Card title={r.label} key={r.label}>
            <Metric label={'Monthly profit · ' + r.risk + ' risk'}>{pkr(r.net)}</Metric>
            <div className="flex h-3 rounded-full overflow-hidden bg-black/10 dark:bg-white/10" aria-hidden>
              <div className="w-1/2 flex justify-end border-r border-ink">
                {r.net < 0 && <span className="bg-rust" style={{ width: (100 * Math.abs(r.net)) / max + '%' }} />}
              </div>
              {r.net > 0 && <span className="bg-moss" style={{ width: (50 * r.net) / max + '%' }} />}
            </div>
            <p> <UiText text={"Monthly sales"} /> {pkr(r.revenue)}
              <br /> <UiText text={"Break-even sales"} /> {r.breakEven === null ? <UiText text={"unreachable"} /> : pkr(r.breakEven)}
              <br /> <UiText text={"Cash tied up"} /> {pkr(r.tied)}
              <br /> <UiText text={"Cash runway"} /> {Number.isFinite(r.runway) ? r.runway.toFixed(1) + ' months' : <UiText text={"no monthly burn"} />}
              <br /> <UiText text={"Three-month shortfall"} /> {pkr(r.shortfall)}
            </p>
            <p className="font-medium">{r.action}</p>
          </Card>
        ))}
      </div>
    </>
  )
}

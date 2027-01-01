import { UiText, useI18n } from '../context/I18nContext'
import { ExpenseEditor } from '../components/ExpenseEditor'
import { expenseInputs } from '../lib/expenseInputs'
import { AlertTriangle, Minus, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { ResultView } from '../components/ResultView'
import { BusinessModelSection } from '../components/BusinessModelSection'
import { BUSINESS_LEVEL_PROFILES } from '../data/businessModels'
import { Button, Field, Notice, Panel, inputClass } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { CATEGORY_LABELS, defaultQuantity } from '../lib/format'
import { Seo } from '../components/Seo'

const sizes = [
  ['micro', 'Micro', '0.55× · Lean Launch', 'Sole Prop / SMC · 2–7 FTE'],
  ['small', 'Small', '1.0× · Reference SME', 'SMC / Pvt. Ltd. · 4–15 FTE'],
  ['medium', 'Medium', '1.75× · Scaling Unit', 'Pvt. Ltd. · 8–28 FTE'],
  ['large', 'Large', '3.0× · Commercial', 'Audited Pvt. Ltd. · 12–50+ FTE'],
]

export function Modeler() {
  const { tr: translateStaticUi } = useI18n()
  const { token, user } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [templates, setTemplates] = useState([])
  const [regions, setRegions] = useState([])
  const [templateId, setTemplateId] = useState(params.get('template') || '')
  const [facilitySize, setFacilitySize] = useState(() => {
    const requested = params.get('size')
    return ['micro', 'small', 'medium', 'large'].includes(requested) ? requested : 'small'
  })
  const [regionId, setRegionId] = useState(user.region?.id || '')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [drafts, setDrafts] = useState({})
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const saveLockRef = useRef(false)

  const template = templates.find((item) => item.id === templateId)

  useEffect(() => {
    Promise.all([api('/templates'), api('/regions')])
      .then(([templateData, regionData]) => {
        setTemplates(templateData.templates)
        setRegions(regionData.regions)
        setTemplateId((current) => current || templateData.templates[0]?.id || '')
        setRegionId((current) => current || user.region?.id || regionData.regions[0]?.id || '')
      })
      .catch((err) => setError(err.message))
  }, [user.region?.id])

  // Keep unsaved edits local to each template and size while comparing options.
  const draftKey = templateId + ':' + facilitySize
  const defaults = useMemo(() => {
    const mult = { micro: 0.55, small: 1, medium: 1.75, large: 3 }[facilitySize]
    return {
      quantities: Object.fromEntries(
        (template?.lineItems ?? []).map((item) => [item.key, defaultQuantity(item, facilitySize)])
      ),
      budget: {},
      baseCosts: template
        ? {
            rent: Math.round(template.rentBase * mult),
            utilities: Math.round(template.utilityBase * mult),
            materialPercent: Number((template.cogsRatio * 100).toFixed(2)),
          }
        : {},
      employees: template ? Math.max(1, Math.round(template.employeesBase * mult)) : 1,
      avgSalary: template?.avgSalary ?? 0,
      pricePerUnit: template?.pricePerUnit ?? 0,
      utilization: 70,
      wcMonths: 3,
    }
  }, [template, facilitySize])
  const draft = drafts[draftKey] ?? defaults
  const { employees, avgSalary, utilization, wcMonths, pricePerUnit, budget, baseCosts, quantities } = draft
  function edit(field, value) {
    setDrafts((all) => {
      const current = all[draftKey] ?? defaults
      const next = typeof value === 'function' ? value(current[field]) : value
      return { ...all, [draftKey]: { ...current, [field]: next } }
    })
  }
  const missingNumber = [
    ...Object.values(baseCosts),
    ...Object.values(budget.expenses ?? {}),
    ...(budget.extraExpenses ?? []).map((row) => row.amount),
    budget.salesFeePercent ?? 0,
    employees,
    avgSalary,
    utilization,
    wcMonths,
    pricePerUnit,
  ].includes('')

  const previewBody = useMemo(() => {
    if (missingNumber) return null
    return {
      templateId,
      facilitySize,
      quantities,
      ...expenseInputs(budget),
      ...Object.fromEntries(Object.entries(baseCosts).map(([key, v]) => [key, Number(v)])),
      employees: Number(employees),
      avgSalary: Number(avgSalary),
      utilization: Number(utilization),
      wcMonths: Number(wcMonths),
      pricePerUnit: Number(pricePerUnit),
    }
  }, [
    missingNumber,
    templateId,
    facilitySize,
    budget,
    baseCosts,
    quantities,
    employees,
    avgSalary,
    utilization,
    wcMonths,
    pricePerUnit,
  ])

  const result = previewBody && preview?.body === previewBody ? preview.result : null
  useEffect(() => {
    let active = true
    if (!previewBody || !templateId || Object.keys(quantities).length === 0) return undefined
    const handle = setTimeout(() => {
      api('/capex/preview', { method: 'POST', token, body: previewBody })
        .then((data) => {
          if (!active) return
          setPreview({ body: previewBody, result: data.result })
          setError('')
        })
        .catch((err) => {
          if (active) setError(err.message)
        })
    }, 220)
    return () => {
      active = false
      clearTimeout(handle)
    }
  }, [previewBody, templateId, quantities, token])

  async function save() {
    if (saveLockRef.current || saving || !result || !previewBody) return
    if (title.trim().length < 3) {
      setError('Give the venture a name of at least 3 characters before saving.')
      return
    }
    saveLockRef.current = true
    setSaving(true)
    setError('')
    try {
      const data = await api('/capex', {
        method: 'POST',
        token,
        body: { ...previewBody, title: title.trim(), notes, regionId },
      })
      navigate(`/app/models/${data.model.id}`)
    } catch (err) {
      setError(err.message)
    } finally {
      saveLockRef.current = false
      setSaving(false)
    }
  }

  const grouped = template
    ? template.lineItems.reduce((map, item) => {
        map[item.category] = map[item.category] || []
        map[item.category].push(item)
        return map
      }, {})
    : {}

  return (
    <div className="space-y-6">
      <Seo
        title="CapEx & Financial Feasibility Lab | Business Craft Guide"
        description="Model startup capital, machinery investments, and working capital buffers with payback projections."
        path="/app/lab"
        noindex
      />
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink">
          <UiText text="Feasibility Lab" />
        </p>
        <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100">
          <UiText text="Feasibility Lab" />
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60">
          <UiText text="Select a sector template, adjust scale and inputs, and get instant financial projections. Save your plan to your Business Craft Guide portfolio." />
        </p>
      </div>

      {/* Financial Modeling & Feasibility Disclaimer */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:border-amber-500/20 dark:bg-amber-950/20 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="space-y-1">
            <strong><UiText text={"CapEx & Feasibility Estimation Disclaimer [REVIEW WITH A FINANCIAL ADVISOR]:"} /></strong>
            <p className="leading-relaxed"> <UiText text={"These initial CapEx breakdowns, working capital estimates, and projected payback periods are based on pre-compiled sector templates and user-adjusted parameters. They are designed for high-level preliminary planning and do not substitute for a bankable feasibility study or formal audited pro-forma statements."} /> </p>
          </div>
        </div>
      </div>
      {error ? <Notice>{error}</Notice> : null}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[360px_minmax(0,1fr)] [&>*]:min-w-0">
        <div className="space-y-4">
          <Panel className="space-y-4 p-5">
            <Field label="Sector Template">
              <select className={inputClass} value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
                {templates.map((item) => (
                  <option key={item.id} value={item.id}>
                    <UiText text={item.title} />
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Venture / Plan Name">
              <input
                className={inputClass}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={translateStaticUi("e.g. TechFlow SaaS, Phase 1")}
              />
            </Field>
            <Field label="Region">
              <select className={inputClass} value={regionId} onChange={(event) => setRegionId(event.target.value)}>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    <UiText text={region.name} /> · <UiText text={region.province} />
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-1 gap-2 min-[365px]:grid-cols-2">
              {sizes.map(([key, label, tag, org]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFacilitySize(key)}
                  aria-pressed={facilitySize === key}
                  className={`min-w-0 [overflow-wrap:anywhere] rounded-2xl border px-3 py-2.5 text-left transition ${facilitySize === key ? 'border-pine bg-pine text-sand dark:border-moss dark:bg-moss' : 'border-line bg-white hover:border-pine/50 dark:border-white/15 dark:bg-white/8 dark:text-sand/85'}`}
                >
                  <span className="block text-sm font-semibold">{label}</span>
                  <span
                    className={`mt-0.5 block font-mono text-[10px] ${facilitySize === key ? 'text-sand/85' : 'text-pine dark:text-moss'}`}
                  >
                    {tag}
                  </span>
                  <span
                    className={`mt-0.5 block text-[10px] ${facilitySize === key ? 'text-sand/75' : 'text-ink/55 dark:text-sand/50'}`}
                  >
                    {org}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink/65 dark:text-sand/60">
              {BUSINESS_LEVEL_PROFILES[facilitySize]?.summary}
            </p>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <Field label="Team Size">
                <input
                  className={inputClass}
                  type="number"
                  min="1"
                  value={employees}
                  onChange={(event) => edit('employees', event.target.value)}
                />
              </Field>
              <Field label="Avg. Salary">
                <input
                  className={inputClass}
                  type="number"
                  min="15000"
                  max="2000000"
                  value={avgSalary}
                  onChange={(event) => edit('avgSalary', event.target.value)}
                />
              </Field>
              <Field label="Capacity Utilisation %">
                <input
                  className={inputClass}
                  type="number"
                  min="10"
                  max="100"
                  value={utilization}
                  onChange={(event) => edit('utilization', event.target.value)}
                />
              </Field>
              <Field label="Working Capital Months">
                <input
                  className={inputClass}
                  type="number"
                  min="1"
                  max="12"
                  value={wcMonths}
                  onChange={(event) => edit('wcMonths', event.target.value)}
                />
              </Field>
            </div>
            <Field label={template ? `Price per ${template.unitLabel}` : 'Price'}>
              <input
                className={inputClass}
                type="number"
                min="1"
                max="100000000"
                step="0.01"
                value={pricePerUnit}
                onChange={(event) => edit('pricePerUnit', event.target.value)}
              />
            </Field>
            {Object.entries(baseCosts).map(([key, value]) => (
              <Field
                key={key}
                label={
                  {
                    rent: 'Monthly rent (PKR)',
                    utilities: 'Monthly utilities (PKR)',
                    materialPercent: 'Materials / direct costs (%)',
                  }[key]
                }
              >
                <input
                  type="number"
                  min="0"
                  max={key === 'materialPercent' ? 100 : 1e8}
                  step={key === 'materialPercent' ? 0.01 : 1}
                  className={inputClass}
                  value={value}
                  onChange={(e) => edit('baseCosts', { ...baseCosts, [key]: e.target.value })}
                />
              </Field>
            ))}
            <ExpenseEditor
              directCostNote={template?.directCostNote}
              rows={template?.expensePlans?.[facilitySize]}
              value={budget}
              onChange={(value) => edit('budget', value)}
            />
            <Field label="Notes">
              <textarea
                className={inputClass}
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </Field>
            {missingNumber && (
              <p className="text-sm text-rust dark:text-red-300" role="status">
                <UiText text="Fill all numeric fields. Enter 0 for expenses that do not apply." />
              </p>
            )}
            <Button className="w-full" onClick={save} disabled={saving || !result}>
              {saving ? <UiText text={"Saving…"} /> : <UiText text={"Save this plan"} />}
            </Button>
          </Panel>
          {Object.entries(grouped).map(([category, items]) => (
            <Panel key={category} className="p-5">
              <h2 className="font-serif text-xl dark:text-green-100">{translateStaticUi(CATEGORY_LABELS[category])}</h2>
              <ul className="mt-3 space-y-3">
                {items.map((item) => (
                  <li key={item.key} className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm dark:text-sand">{item.name}</div>
                      <div className="text-xs text-ink/45 dark:text-sand/40">{item.unit}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="rounded-full border border-line p-1 dark:border-white/15 dark:text-sand/70"
                        onClick={() =>
                          edit('quantities', (current) => ({
                            ...current,
                            [item.key]: Math.max(0, (current[item.key] || 0) - 1),
                          }))
                        }
                        aria-label={`Decrease ${item.name}`}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center text-sm dark:text-sand">{quantities[item.key] ?? 0}</span>
                      <button
                        type="button"
                        className="rounded-full border border-line p-1 dark:border-white/15 dark:text-sand/70"
                        onClick={() =>
                          edit('quantities', (current) => ({ ...current, [item.key]: (current[item.key] || 0) + 1 }))
                        }
                        aria-label={`Increase ${item.name}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </div>
        <div className="space-y-4">
          {result ? (
            <>
              <ResultView result={result} title={title || template?.title || 'Feasibility_Preview'} />
              <BusinessModelSection
                activeLevel={facilitySize}
                levelProfile={result.levelProfile}
                businessModel={template?.businessModel}
                levelBenchmarks={template?.levelBenchmarks}
                sectorTitle={template?.title}
                onSelectLevel={setFacilitySize}
              />
            </>
          ) : (
            <Panel className="p-8 text-sm text-ink/60">
              {missingNumber
                ? <UiText text={"Complete the empty fields to see your projection."} />
                : template
                  ? 'Updating projection…'
                  : 'Choose a sector template to calculate your projection.'}
            </Panel>
          )}
        </div>
      </div>
    </div>
  )
}

import { UiText } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layers } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../api'
import { BusinessModelSection } from '../components/BusinessModelSection'
import { Button, Modal, Notice, Panel, Viability } from '../components/ui'
import { BUSINESS_LEVEL_ORDER, BUSINESS_LEVEL_PROFILES } from '../data/businessModels'
import { formatPKR } from '../lib/format'
import { Seo } from '../components/Seo'

export function Studies() {
  const { user } = useAuth()
  const canModel = user.role !== 'member'
  const [templates, setTemplates] = useState(null)
  const [businessLevels, setBusinessLevels] = useState(BUSINESS_LEVEL_PROFILES)
  const [selectedLevel, setSelectedLevel] = useState('small')
  const [activeCanvasTemplate, setActiveCanvasTemplate] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/templates')
      .then((data) => {
        setTemplates(data.templates)
        if (data.businessLevels) setBusinessLevels(data.businessLevels)
      })
      .catch((err) => setError(err.message))
  }, [])

  if (error) return <Notice>{error}</Notice>
  if (!templates) return <p className="text-sm text-ink/60 dark:text-sand/50"><UiText text={"Loading sector studies…"} /></p>

  const activeLevelProfile = businessLevels[selectedLevel] || BUSINESS_LEVEL_PROFILES[selectedLevel]

  return (
    <div className="space-y-6">
      <Seo
        title="Sector Case Studies & Feasibility Blueprints | Business Craft Guide"
        description="Pre-calculated institutional templates, unit economic profiles, and CapEx roadmaps across primary SME sectors."
        path="/app/studies"
        noindex
      />
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80"> <UiText text={"Resource Library"} /> </p>
        <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100"><UiText text={"Sector studies & business models"} /></h1>
        <p className="mt-2 max-w-3xl text-sm text-ink/70 dark:text-sand/60"> <UiText text={"Switch between Micro, Small, Medium, and Large business levels below to inspect legal structures, team sizing, live CapEx benchmarks, and each sector’s 9-block Business Model Canvas."} /> </p>
      </div>

      {/* Business Level Selector & Governance Summary */}
      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-pine dark:text-moss">
            <Layers size={14} /> <UiText text={"Select Business Scale Level"} /> </div>
          <div className="flex flex-wrap gap-2">
            {BUSINESS_LEVEL_ORDER.map((lvlKey) => {
              const lvl = businessLevels[lvlKey] || BUSINESS_LEVEL_PROFILES[lvlKey]
              const isSelected = selectedLevel === lvlKey
              return (
                <button
                  key={lvlKey}
                  type="button"
                  onClick={() => setSelectedLevel(lvlKey)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-pine text-sand shadow-sm dark:bg-moss dark:text-white'
                      : 'border border-line bg-white text-ink/75 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/80'
                  }`}
                >
                  {lvl.shortLabel} ({lvl.scaleMultiplier}×)
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-3 rounded-2xl border border-line bg-sand/60 p-4 text-xs dark:border-white/10 dark:bg-white/[0.04] sm:grid-cols-3">
          <div>
            <div className="font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50">
              {activeLevelProfile.label}
            </div>
            <p className="mt-1 leading-relaxed text-ink dark:text-sand/85">{activeLevelProfile.summary}</p>
          </div>
          <div>
            <div className="font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50"> <UiText text={"Recommended Entity & Team"} /> </div>
            <p className="mt-1 text-ink dark:text-sand/90">{activeLevelProfile.recommendedLegalEntity}</p>
            <p className="mt-1 font-mono text-[11px] text-pine dark:text-moss">{activeLevelProfile.teamBand}</p>
          </div>
          <div>
            <div className="font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50"> <UiText text={"Governance & Capital Mix"} /> </div>
            <p className="mt-1 text-ink dark:text-sand/90">{activeLevelProfile.financingMix}</p>
            <p className="mt-1 text-[11px] text-ink/70 dark:text-sand/65">{activeLevelProfile.governanceAndControls}</p>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((template) => {
          const benchmark = template.levelBenchmarks?.find((b) => b.level === selectedLevel)
          const playbook = template.businessModel?.levelPlaybooks?.[selectedLevel]
          return (
            <Panel key={template.id} className="flex min-w-0 flex-col p-5 [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs uppercase tracking-[0.14em] text-ink/45 dark:text-sand/40">
                  {template.sector?.name}
                </div>
                {benchmark ? <Viability value={benchmark.viability} /> : null}
              </div>

              <h2 className="mt-2 font-serif text-2xl dark:text-sand"><UiText text={template.title} /></h2>
              {template.businessModel?.archetype ? (
                <div className="mt-1 text-xs font-medium text-pine dark:text-moss"> <UiText text={"Model:"} /> {template.businessModel.archetype}
                </div>
              ) : null}
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/70 dark:text-sand/60">{template.summary}</p>

              {playbook ? (
                <div className="mt-3 rounded-2xl border border-pine/20 bg-pine/[0.05] p-3 text-xs dark:border-moss/25 dark:bg-moss/10">
                  <div className="font-semibold text-pine dark:text-moss">{playbook.headline}</div>
                  <p className="mt-1 text-ink/75 dark:text-sand/75">{playbook.positioning}</p>
                  <p className="mt-1 text-[11px] text-ink/60 dark:text-sand/60">
                    <strong><UiText text={"Buyers:"} /></strong> {playbook.targetClients}
                  </p>
                </div>
              ) : null}

              <dl className="mt-4 grid grid-cols-2 gap-2 text-sm xl:grid-cols-4">
                <div className="rounded-2xl bg-sand px-3 py-2 dark:bg-white/10">
                  <dt className="text-[11px] text-ink/50 dark:text-sand/45"><UiText text={"Team ("} />{activeLevelProfile.shortLabel})</dt>
                  <dd className="font-mono text-xs font-semibold dark:text-sand">
                    {benchmark ? `${benchmark.employees} FTE` : `${template.employeesBase} FTE`}
                  </dd>
                </div>
                <div className="rounded-2xl bg-sand px-3 py-2 dark:bg-white/10">
                  <dt className="text-[11px] text-ink/50 dark:text-sand/45">
                    <UiText text="Total CapEx" />
                  </dt>
                  <dd className="font-mono text-xs font-semibold dark:text-sand">
                    {benchmark ? formatPKR(benchmark.totalInvestment) : formatPKR(template.pricePerUnit)}
                  </dd>
                </div>
                <div className="rounded-2xl bg-sand px-3 py-2 dark:bg-white/10">
                  <dt className="text-[11px] text-ink/50 dark:text-sand/45">
                    <UiText text="Monthly Net" />
                  </dt>
                  <dd className="font-mono text-xs font-semibold dark:text-sand">
                    {benchmark ? formatPKR(benchmark.monthlyNet) : '—'}
                  </dd>
                </div>
                <div className="rounded-2xl bg-sand px-3 py-2 dark:bg-white/10">
                  <dt className="text-[11px] text-ink/50 dark:text-sand/45">
                    <UiText text="Payback" />
                  </dt>
                  <dd className="font-mono text-xs font-semibold dark:text-sand">
                    {benchmark?.paybackMonths ? `${benchmark.paybackMonths} mo` : 'N/A'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/60 pt-3 dark:border-white/10">
                <Button variant="secondary" size="sm" onClick={() => setActiveCanvasTemplate(template)}> <UiText text={"View Business Model Canvas"} /> </Button>
                {canModel && (
                  <Link
                    to={`/app/lab?template=${template.id}&size=${selectedLevel}`}
                    className="ml-auto text-sm font-medium text-pine hover:underline dark:text-moss"
                  > <UiText text={"Model"} /> {activeLevelProfile.shortLabel} <UiText text={"in Lab →"} /> </Link>
                )}
              </div>
            </Panel>
          )
        })}
      </div>

      <Modal
        open={Boolean(activeCanvasTemplate)}
        onClose={() => setActiveCanvasTemplate(null)}
        eyebrow={activeCanvasTemplate?.sector?.name || 'Sector Business Model'}
        title={activeCanvasTemplate?.title || ''}
        subtitle={activeCanvasTemplate?.businessModel?.archetype}
        maxWidth="max-w-5xl"
      >
        {activeCanvasTemplate ? (
          <div className="mt-4 space-y-4">
            <BusinessModelSection
              activeLevel={selectedLevel}
              businessModel={activeCanvasTemplate.businessModel}
              levelBenchmarks={activeCanvasTemplate.levelBenchmarks}
              businessLevels={businessLevels}
              sectorTitle={activeCanvasTemplate.title}
              onSelectLevel={setSelectedLevel}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setActiveCanvasTemplate(null)}>
                <UiText text="Close" />
              </Button>
              {canModel && (
                <Link to={`/app/lab?template=${activeCanvasTemplate.id}&size=${selectedLevel}`}>
                  <Button><UiText text={"Open"} /> {activeLevelProfile.shortLabel} <UiText text={"Scale in Feasibility Lab →"} /></Button>
                </Link>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}

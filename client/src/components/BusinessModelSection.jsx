import { UiText, useI18n } from '../context/I18nContext'
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  Layers,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { Panel, Viability } from './ui'
import { formatPKR } from '../lib/format'
import { BUSINESS_LEVEL_ORDER, BUSINESS_LEVEL_PROFILES, getLevelProfile } from '../data/businessModels'

export function BusinessModelSection({
  activeLevel = 'small',
  levelProfile: providedLevelProfile = null,
  businessModel = null,
  levelBenchmarks = null,
  businessLevels = null,
  onSelectLevel = null,
  sectorTitle = '',
}) {
  const { tr: translateStaticUi } = useI18n()
  const levelsMap = businessLevels || BUSINESS_LEVEL_PROFILES
  const profile = providedLevelProfile || levelsMap[activeLevel] || getLevelProfile(activeLevel)
  const playbook = businessModel?.levelPlaybooks?.[profile.key] || null

  if (!profile && !businessModel) return null

  return (
    <div className="space-y-4">
      {/* 1. Active Business Level Executive Profile */}
      <Panel className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4 dark:border-white/10">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400">
              <Layers size={13} /> <UiText text={"Business Scale Governance & Structure"} /> </span>
            <h2 className="mt-1 font-serif text-2xl text-pine dark:text-green-100">
              {translateStaticUi(profile.label)} {sectorTitle ? `— ${sectorTitle}` : ''}
            </h2>
            <p className="mt-1 max-w-3xl text-sm text-ink/75 dark:text-sand/70">{translateStaticUi(profile.summary)}</p>
          </div>
          <span className="rounded-full bg-pine/10 px-3 py-1 text-xs font-semibold text-pine dark:bg-moss/20 dark:text-moss">
            {translateStaticUi(profile.tierTag)}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-sand/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50">
              <Building2 size={13} className="text-pine dark:text-moss" /> <UiText text={"Legal Entity Stage"} /> </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink dark:text-sand/90">
              {translateStaticUi(profile.recommendedLegalEntity)}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-sand/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50">
              <Users size={13} className="text-pine dark:text-moss" /> <UiText text={"Organization & Headcount"} /> </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink dark:text-sand/90">{translateStaticUi(profile.teamBand)}</p>
          </div>

          <div className="rounded-2xl border border-line bg-sand/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50">
              <Wallet size={13} className="text-pine dark:text-moss" /> <UiText text={"Financing & Capital Mix"} /> </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink dark:text-sand/90">{translateStaticUi(profile.financingMix)}</p>
          </div>

          <div className="rounded-2xl border border-line bg-sand/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50">
              <ShieldCheck size={13} className="text-pine dark:text-moss" /> <UiText text={"Financial Governance & Controls"} /> </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink dark:text-sand/90">{translateStaticUi(profile.governanceAndControls)}</p>
          </div>

          <div className="rounded-2xl border border-line bg-sand/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50">
              <Briefcase size={13} className="text-pine dark:text-moss" /> <UiText text={"Statutory & Tax Focus"} /> </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink dark:text-sand/90">{translateStaticUi(profile.complianceFocus)}</p>
          </div>

          <div className="rounded-2xl border border-line bg-sand/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/50">
              <TrendingUp size={13} className="text-pine dark:text-moss" /> <UiText text={"Benchmark KPI Targets"} /> </div>
            <div className="mt-1.5 space-y-1 text-xs text-ink dark:text-sand/90">
              <div> <UiText text={"Min. capacity utilization:"} /> <strong>{profile.kpiTargets?.minUtilizationPct}%</strong>
              </div>
              <div> <UiText text={"Working capital runway:"} />{' '}
                <strong>
                  {profile.kpiTargets?.recommendedWcMonths}
                  <UiText text="months" />
                </strong>
              </div>
              <div> <UiText text={"Target payback ceiling:"} />{' '}
                <strong>
                  ≤ {profile.kpiTargets?.targetPaybackMonths}
                  <UiText text="months" />
                </strong>
              </div>
            </div>
          </div>
        </div>

        {playbook ? (
          <div className="mt-4 rounded-2xl border border-pine/25 bg-pine/[0.06] p-4 dark:border-moss/30 dark:bg-moss/10">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-pine dark:text-moss"> <UiText text={"Sector-Specific"} /> {translateStaticUi(profile.shortLabel)} <UiText text={"Playbook —"} /> {translateStaticUi(playbook.headline)}
            </div>
            <div className="mt-2 grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-ink/70 dark:text-sand/70"><UiText text={"Market Positioning:"} /> </span>
                <span className="text-ink dark:text-sand/90">{translateStaticUi(playbook.positioning)}</span>
              </div>
              <div>
                <span className="font-semibold text-ink/70 dark:text-sand/70"><UiText text={"Primary Buyers:"} /> </span>
                <span className="text-ink dark:text-sand/90">{translateStaticUi(playbook.targetClients)}</span>
              </div>
              <div>
                <span className="font-semibold text-ink/70 dark:text-sand/70"><UiText text={"Operating Discipline:"} /> </span>
                <span className="text-ink dark:text-sand/90">{translateStaticUi(playbook.operationsFocus)}</span>
              </div>
              <div>
                <span className="font-semibold text-ink/70 dark:text-sand/70"><UiText text={"Growth Trigger Milestone:"} /> </span>
                <span className="text-ink dark:text-sand/90">{translateStaticUi(playbook.keyMilestone)}</span>
              </div>
            </div>
          </div>
        ) : null}
      </Panel>

      {/* 2. All 4 Business Scale Levels Comparison */}
      <Panel className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400"> <UiText text={"Scale Progression Matrix"} /> </span>
            <h3 className="mt-1 font-serif text-xl text-pine dark:text-green-100"> <UiText text={"Micro → Small → Medium → Large Business Levels"} /> </h3>
          </div>
          {onSelectLevel ? (
            <span className="text-xs text-ink/60 dark:text-sand/55"><UiText text={"Click any row or card to switch scale"} /></span>
          ) : null}
        </div>

        {Array.isArray(levelBenchmarks) && levelBenchmarks.length > 0 ? (
          <div role="region" aria-label={translateStaticUi("Compare business sizes")} tabIndex={0} className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink/55 dark:border-white/10 dark:text-sand/50">
                  <th className="py-2.5 pr-3"><UiText text={"Business Level"} /></th>
                  <th className="py-2.5 pr-3"><UiText text={"Team"} /></th>
                  <th className="py-2.5 pr-3">
                    <UiText text="Total CapEx" />
                  </th>
                  <th className="py-2.5 pr-3">
                    <UiText text="Monthly Revenue" />
                  </th>
                  <th className="py-2.5 pr-3">
                    <UiText text="Monthly Net" />
                  </th>
                  <th className="py-2.5 pr-3">
                    <UiText text="Payback" />
                  </th>
                  <th className="py-2.5"><UiText text={"Viability"} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 dark:divide-white/10">
                {levelBenchmarks.map((row) => {
                  const isActive = row.level === profile.key
                  return (
                    <tr
                      key={row.level}
                      onClick={() => onSelectLevel?.(row.level)}
                      className={`${onSelectLevel ? 'cursor-pointer hover:bg-sand/70 dark:hover:bg-white/[0.05]' : ''} ${
                        isActive ? 'bg-pine/[0.07] font-medium dark:bg-moss/15' : ''
                      }`}
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-pine dark:text-sand">
                          {row.fullLabel}{' '}
                          <span className="font-mono text-[10px] text-ink/55 dark:text-sand/50">
                            ({row.scaleMultiplier}×)
                          </span>
                        </div>
                        <div className="text-[11px] text-ink/60 dark:text-sand/50">
                          {levelsMap[row.level]?.recommendedLegalEntity?.split('(')[0]?.trim()}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono dark:text-sand/90">{row.employees} <UiText text={"FTE"} /></td>
                      <td className="py-2.5 pr-3 font-mono dark:text-sand/90">{formatPKR(row.totalInvestment)}</td>
                      <td className="py-2.5 pr-3 font-mono dark:text-sand/90">{formatPKR(row.monthlyRevenue)}</td>
                      <td className="py-2.5 pr-3 font-mono dark:text-sand/90">{formatPKR(row.monthlyNet)}</td>
                      <td className="py-2.5 pr-3 font-mono dark:text-sand/90">
                        {row.paybackMonths ? `${row.paybackMonths} mo` : 'N/A'}
                      </td>
                      <td className="py-2.5">
                        <Viability value={row.viability} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {BUSINESS_LEVEL_ORDER.map((lvlKey) => {
              const item = levelsMap[lvlKey]
              const isActive = lvlKey === profile.key
              return (
                <button
                  key={lvlKey}
                  type="button"
                  disabled={!onSelectLevel}
                  onClick={() => onSelectLevel?.(lvlKey)}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    isActive
                      ? 'border-pine bg-pine/10 dark:border-moss dark:bg-moss/15'
                      : 'border-line bg-sand/40 dark:border-white/10 dark:bg-white/[0.03]'
                  } ${onSelectLevel ? 'hover:border-pine/60' : 'cursor-default'}`}
                >
                  <div className="text-xs font-semibold text-pine dark:text-moss">{translateStaticUi(item.label)}</div>
                  <div className="mt-0.5 text-[11px] font-mono text-ink/60 dark:text-sand/50">{translateStaticUi(item.teamBand)}</div>
                  <p className="mt-2 text-[11px] leading-relaxed text-ink/75 dark:text-sand/70">
                    {translateStaticUi(item.recommendedLegalEntity)}
                  </p>
                </button>
              )
            })}
          </div>
        )}
      </Panel>

      {/* 3. Professional 9-Block Business Model Canvas */}
      {businessModel ? (
        <Panel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4 dark:border-white/10">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400">
                <Compass size={13} /> <UiText text={"Professional Business Model Canvas"} /> </span>
              <h3 className="mt-1 font-serif text-2xl text-pine dark:text-green-100">{translateStaticUi(businessModel.archetype)}</h3>
              <p className="mt-1 text-xs font-medium text-ink/65 dark:text-sand/60"> <UiText text={"Revenue Architecture:"} /> {translateStaticUi(businessModel.revenueModelType)}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-pine/20 bg-sand/70 p-4 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-pine dark:text-moss"> <UiText text={"Core Value Proposition"} /> </div>
            <p className="mt-1 text-sm leading-relaxed text-ink dark:text-sand/90">{translateStaticUi(businessModel.valueProposition)}</p>
          </div>

          {/* Revenue Streams Breakdown */}
          {Array.isArray(businessModel.revenueStreams) && businessModel.revenueStreams.length > 0 ? (
            <div className="mt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55"> <UiText text={"Monetization & Revenue Streams"} /> </h4>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {businessModel.revenueStreams.map((rs) => (
                  <div
                    key={rs.name}
                    className="rounded-2xl border border-line bg-white/70 p-3.5 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-pine dark:text-sand">{translateStaticUi(rs.name)}</span>
                      <span className="rounded-full bg-pine/10 px-2 py-0.5 font-mono text-[11px] font-bold text-pine dark:bg-moss/25 dark:text-moss">
                        {rs.sharePct}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink/70 dark:text-sand/65">
                      {translateStaticUi(rs.pricingModel)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Canvas Blocks Grid */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Target Customer Segments', businessModel.customerSegments],
              ['Distribution & Sales Channels', businessModel.channels],
              ['Key Value-Chain Activities', businessModel.keyActivities],
              ['Core Strategic Resources', businessModel.keyResources],
              ['Key Ecosystem Partners', businessModel.keyPartners],
              ['Primary Cost Drivers', businessModel.costDrivers],
            ].map(([heading, items]) =>
              Array.isArray(items) && items.length > 0 ? (
                <div
                  key={heading}
                  className="rounded-2xl border border-line bg-sand/50 p-3.5 dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55">
                    {translateStaticUi(heading)}
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-ink/85 dark:text-sand/80">
                    {items.map((item) => (
                      <li key={item} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pine dark:bg-moss" />
                        <span>{translateStaticUi(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null
            )}
          </div>

          {/* Regulatory & Licensing Checklist */}
          {Array.isArray(businessModel.regulatoryChecklist) && businessModel.regulatoryChecklist.length > 0 ? (
            <div className="mt-4 rounded-2xl border border-line bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55"> <UiText text={"Sector Compliance & Licensing Checklist"} /> </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {businessModel.regulatoryChecklist.map((item) => (
                  <div key={item} className="flex items-start gap-1.5 text-xs text-ink/85 dark:text-sand/80">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-moss" />
                    <span>{translateStaticUi(item)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Panel>
      ) : null}
    </div>
  )
}

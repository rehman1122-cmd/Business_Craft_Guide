import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  Calculator,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { api, downloadWithAuth } from '../api'
import { Button, Notice, Panel, Viability } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useI18n, UiText } from '../context/I18nContext'
import { formatCompact, formatDate } from '../lib/format'
import { ReadinessReview } from '../components/ReadinessReview'
import { Seo } from '../components/Seo'

export function Dashboard() {
  const { token, user } = useAuth()
  const { t } = useI18n()
  const [data, setData] = useState(null)
  const [summary, setSummary] = useState(null)
  const [regions, setRegions] = useState([])
  const [error, setError] = useState('')
  const [summaryError, setSummaryError] = useState(false)
  const [exportError, setExportError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [exportingPdf, setExportingPdf] = useState(false)
  const onboardingKey = `bcg_onboarding_dismissed_${user?.id || 'anon'}`
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      return localStorage.getItem(onboardingKey) !== 'true'
    } catch {
      return true
    }
  })

  function dismissOnboarding() {
    setShowOnboarding(false)
    try {
      localStorage.setItem(onboardingKey, 'true')
    } catch {
      // Ignore storage failures
    }
  }

  useEffect(() => {
    let active = true
    let revision = 0
    setError('')
    api('/dashboard', { token })
      .then((dash) => {
        if (active) setData(dash)
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
    api('/regions')
      .then((result) => {
        if (active) setRegions((result.regions || []).filter((region) => region.underserved))
      })
      .catch(() => {})
    const refresh = () => {
      if (document.hidden) return
      const request = ++revision
      api('/dashboard/venture-summary', { token })
        .then((result) => {
          if (active && revision === request) {
            setSummary(result)
            setSummaryError(false)
          }
        })
        .catch(() => {
          if (active && revision === request) setSummaryError(true)
        })
    }
    refresh()
    const timer = setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [token, attempt])

  async function handleExportBlueprint() {
    setExportError('')
    setExportingPdf(true)
    try {
      const baseName = (summary?.profile?.businessName || user?.organization || 'Venture').replace(
        /[^a-zA-Z0-9_-]/g,
        '_'
      )
      await downloadWithAuth('/roadmap/business-plan/export', `${baseName}_Dossier.pdf`, { token })
    } catch (err) {
      setExportError(err.message || 'Could not download your business plan.')
    } finally {
      setExportingPdf(false)
    }
  }

  if (error && !data)
    return (
      <div>
        <Notice>{error}</Notice>
        <Button onClick={() => setAttempt((n) => n + 1)}>
          <UiText text="Retry dashboard" />
        </Button>
      </div>
    )
  if (!data)
    return (
      <p className="text-sm text-ink/60 dark:text-sand/50">
        <UiText text="Loading your business overview…" />
      </p>
    )

  const readinessIndex = summary?.readinessIndex ?? 0
  const readinessTier = summary?.readinessTier || 'Foundation & Discovery'
  const roadmapProgress = summary?.roadmap?.overallProgress ?? 0
  const completedTasks = summary?.roadmap?.completedTasks ?? 0
  const totalTasks = summary?.roadmap?.totalTasks ?? 0

  const cards = [
    {
      label: 'Venture Readiness',
      value: summary ? `${readinessIndex}/100` : '—',
      sub: summary ? readinessTier : summaryError ? 'Unavailable' : 'Loading…',
    },
    {
      label: 'Roadmap Progress',
      value: summary ? `${roadmapProgress}%` : '—',
      sub: !summary
        ? 'Progress unavailable'
        : totalTasks > 0
          ? `${completedTasks} of ${totalTasks} milestones`
          : 'Configure intake profile',
    },
    {
      label: 'Saved CapEx Models',
      value: data.modelCount,
      sub: `${data.viableCount} rated Viable`,
    },
    {
      label: 'Ecosystem Outreach',
      value: data.outreach.smeCount.toLocaleString('en-PK'),
      sub: `${data.outreach.events} regional clinics`,
    },
  ]

  const onboardingSteps = [
    {
      step: '1',
      label: 'Complete venture intake profile',
      to: '/app/roadmap',
      done: Boolean(summary?.hasProfile),
    },
    {
      step: '2',
      label: 'Complete first validation sprint card',
      to: '/app/roadmap',
      done: completedTasks > 0,
    },
    {
      step: '3',
      label: 'Model startup CapEx & payback in PKR',
      to: '/app/lab',
      done: data.modelCount > 0,
    },
    {
      step: '4',
      label: 'Track statutory compliance or grants',
      to: '/app/compliance',
      done:
        (summary?.compliance?.grantApplicationsCount || 0) > 0 ||
        (summary?.roadmap?.stageProgress?.find((stage) => stage.stageNumber === 2)?.completed || 0) > 0,
    },
  ]

  const modules = [
    {
      title: 'Dynamic Roadmap',
      desc: '4-stage dependency graph with gated sprints and autosaved answers.',
      to: '/app/roadmap',
      icon: Target,
      badge: summary ? `${roadmapProgress}% Complete` : 'Open roadmap',
    },
    {
      title: 'Feasibility Lab',
      desc: 'Machinery CapEx, working capital buffers, sensitivity & payback.',
      to: '/app/lab',
      icon: Calculator,
      badge: 'Financial Lab',
    },
    {
      title: 'Toolkits & Calculators',
      desc: 'Break-even, burn runway, unit economics, and legal starter kits.',
      to: '/app/toolkits',
      icon: Wrench,
      badge: 'Calculators',
    },
    {
      title: 'AI Business Advisor',
      desc: 'Context-aware venture planning, unit economics, and SECP/FBR guidance.',
      to: '/app/advisor',
      icon: Bot,
      badge: 'Deep Thinking',
    },
  ]

  return (
    <div className="space-y-6">
      <Seo
        title="Founder Workspace Dashboard | Business Craft Guide"
        description="See your readiness score, next steps and filing dates. Download your business plan as a PDF."
        path="/app"
        noindex
      />

      {/* Executive Command Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80">
            {user.role === 'consultant'
              ? <UiText text={"Consultant panel"} />
              : ['mentor', 'admin'].includes(user.role)
                ? 'Business health'
                : 'Founder panel'}
          </p>
          <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100">
            {t('dashboardGreetingPrefix')} {user.name.split(' ')[0]}.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60">
            {summary?.profile
              ? `${summary.profile.businessName} · ${summary.profile.industry} · ${summary.profile.entityType}`
              : t('dashboardSubtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={handleExportBlueprint} disabled={exportingPdf}>
            <Download size={15} className={exportingPdf ? 'animate-bounce' : ''} />
            {exportingPdf ? <UiText text={"Compiling PDF…"} /> : <UiText text={"Download business plan PDF"} />}
          </Button>
          <Link
            to="/app/roadmap"
            className="rounded-full bg-pine px-4 py-2.5 text-sm font-medium text-sand transition hover:bg-moss dark:bg-moss dark:hover:bg-pine"
          >
            {t('viewRoadmapBtn')}
          </Link>
          <Link
            to="/app/lab"
            className="rounded-full border border-line bg-paper px-4 py-2.5 text-sm font-medium text-ink transition hover:border-pine dark:border-white/15 dark:bg-white/10 dark:text-sand"
          >
            {t('feasibilityLabBtn')}
          </Link>
        </div>
      </div>

      {exportError && (
        <p role="alert" className="text-sm text-red-800 dark:text-red-200">
          {exportError}
        </p>
      )}
      {(error || summaryError) && (
        <div role="alert" className="rounded-xl border border-line p-4 text-sm">
          {error ||
            (summary ? 'Refresh failed. Showing the last saved review.' : 'Readiness data is temporarily unavailable.')}
          <Button size="sm" variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
            <UiText text="Retry dashboard" />
          </Button>
        </div>
      )}
      {showOnboarding && summary && (
        <Panel className="border-pine/30 bg-pine/[0.03] p-5 dark:border-moss/30 dark:bg-moss/[0.06]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-bold text-pine dark:text-green-100">
                  {t('gettingStartedTitle')}
                </h2>
                <span className="rounded-full bg-pine/10 px-2.5 py-0.5 text-[11px] font-semibold text-pine dark:bg-moss/20 dark:text-moss">
                  {onboardingSteps.filter((s) => s.done).length}
                  <UiText text="of" />
                  {onboardingSteps.length}
                  <UiText text="complete" />
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ink/65 dark:text-sand/60">{t('gettingStartedSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={dismissOnboarding}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] text-ink/60 hover:text-ink dark:border-white/15 dark:bg-white/10 dark:text-sand/65"
            >
              <X size={12} /> {t('dismissTour')}
            </button>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {onboardingSteps.map((item) => (
              <Link
                key={item.step}
                to={item.to}
                className="flex items-center gap-2.5 rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-xs transition hover:border-pine dark:border-white/10 dark:bg-white/5 dark:hover:border-moss"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${item.done ? 'bg-moss text-sand' : 'bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss'}`}
                >
                  {item.done ? <CheckCircle2 size={13} /> : item.step}
                </span>
                <span
                  className={`font-medium ${item.done ? 'text-moss dark:text-green-300 line-through' : 'text-ink dark:text-sand'}`}
                >
                  <UiText text={item.label} />
                </span>
              </Link>
            ))}
          </div>
        </Panel>
      )}

      {summary?.scoreBreakdown?.length ? (
        <Panel className="p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-brass-ink dark:text-yellow-400/80">
                <UiText text="How the score is built" />
              </div>
              <h2 className="font-serif text-2xl text-pine dark:text-sand">
                <UiText text="Business health" />
              </h2>
              <p className="mt-1 text-sm">
                <UiText text="Based on your records. Scheduled payments are excluded. This score is a planning aid." />
              </p>
              <Link className="underline text-sm" to="/app/studio">
                <UiText text="Open Venture Studio →" />
              </Link>
            </div>
            <div className="text-sm text-ink/60 dark:text-sand/55"><UiText text={summary.readinessTier} /></div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {summary.scoreBreakdown.map((part) => (
              <div key={part.key}>
                <div className="flex items-center justify-between text-xs text-ink/70 dark:text-sand/70">
                  <span><UiText text={part.label} /></span>
                  <span className="font-semibold">
                    {part.score}/{part.max}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-pine dark:bg-moss"
                    style={{ width: `${part.max ? Math.round((part.score / part.max) * 100) : 0}%` }}
                  />
                </div>
                {part.score < part.max && <p className="mt-2 text-xs"><UiText text={part.hint} /></p>}
              </div>
            ))}
          </div>
          {summary.checks && <ReadinessReview summary={summary} />}
          {summary.actions?.length ? (
            <ul className="mt-4 space-y-2">
              {summary.actions.map((action) => (
                <li key={action.label}>
                  <Link
                    to={action.to}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-line px-3 py-2 text-xs text-ink hover:border-pine dark:border-white/10 dark:text-sand dark:hover:border-moss"
                  >
                    <span><UiText text={action.label} /></span>
                    <ArrowRight size={13} className="shrink-0 text-pine dark:text-moss" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>
      ) : null}

      {/* Executive KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Panel key={card.label} className="p-5">
            <div className="text-xs uppercase tracking-[0.14em] text-ink/50 dark:text-sand/40"><UiText text={card.label} /></div>
            <div className="mt-2 font-serif text-3xl text-pine dark:text-green-200">{card.value}</div>
            <div className="mt-1 text-xs text-ink/60 dark:text-sand/50">{card.sub}</div>
          </Panel>
        ))}
      </div>

      {/* Live Execution Tracker & Next Priority Action */}
      {summary && (
        <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <Panel className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brass-ink dark:text-yellow-400/80">
                  <UiText text="4-Stage Execution Pipeline" />
                </div>
                <h2 className="font-serif text-2xl text-pine dark:text-sand">
                  <UiText text="Stage Gate Progress" />
                </h2>
              </div>
              <Link to="/app/roadmap" className="text-xs font-medium text-pine hover:underline dark:text-moss">
                <UiText text="Open Roadmap Engine →" />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(summary.roadmap?.stageProgress || []).map((st) => (
                <div
                  key={st.stageNumber}
                  className="rounded-2xl border border-line bg-sand/40 p-3.5 dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink dark:text-sand">
                      S0{st.stageNumber} · <UiText text={st.title} />
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink/60 dark:text-sand/60">
                      {st.locked ? <Lock size={11} /> : null}
                      {st.completed}/{st.total} ({st.progress}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all ${st.progress >= 80 ? 'bg-moss' : 'bg-pine dark:bg-green-400'}`}
                      style={{ width: `${st.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {summary.roadmap?.nextTask ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pine/25 bg-pine/[0.04] p-4 dark:border-moss/30 dark:bg-moss/10">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-pine dark:text-moss">
                    <Sparkles size={13} /> <UiText text={"Next Priority Active Milestone (Stage"} /> {summary.roadmap.nextTask.stageNumber})
                  </div>
                  <div className="font-serif text-lg font-bold text-ink dark:text-sand">
                    {summary.roadmap.nextTask.title}
                  </div>
                  <p className="max-w-xl text-xs text-ink/65 dark:text-sand/60 line-clamp-1">
                    {summary.roadmap.nextTask.description}
                  </p>
                </div>
                <Link
                  to="/app/roadmap"
                  className="inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-2 text-xs font-semibold text-sand transition hover:bg-moss dark:bg-moss"
                >
                  <UiText text="Complete Sprint" />
                  <ArrowRight size={13} />
                </Link>
              </div>
            ) : null}
          </Panel>

          {/* Statutory Compliance & Grants Snapshot */}
          <Panel className="p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brass-ink dark:text-yellow-400/80">
                  <UiText text="Regulatory Radar" />
                </div>
                <Link to="/app/compliance" className="text-xs font-medium text-pine hover:underline dark:text-moss">
                  <UiText text="Full Radar →" />
                </Link>
              </div>
              <h2 className="mt-0.5 font-serif text-2xl text-pine dark:text-sand">
                <UiText text="Statutory Deadlines" />
              </h2>

              <div className="mt-3 space-y-2.5">
                {(summary.compliance?.upcomingDeadlines || []).length === 0 ? (
                  <div className="rounded-2xl border border-line bg-sand/40 p-3.5 text-xs text-ink/60 dark:border-white/10 dark:bg-white/[0.03] dark:text-sand/60">
                    <UiText text="No immediate verified filing alerts due. Open the Compliance Radar to browse SME grants and SECP/FBR checklists." />
                  </div>
                ) : (
                  summary.compliance.upcomingDeadlines.map((dl) => (
                    <div
                      key={dl.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-sand/40 px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-ink dark:text-sand">{dl.title}</div>
                        <div className="text-[11px] text-ink/55 dark:text-sand/50">
                          {dl.agency} · {dl.dueDate}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          dl.daysLeft <= 14
                            ? 'bg-rust/20 text-rust dark:text-red-300'
                            : 'bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss'
                        }`}
                      >
                        <Clock size={10} className="mr-1 inline" />
                        {dl.daysLeft < 0 ? `${Math.abs(dl.daysLeft)}d late` : `${dl.daysLeft}d`}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/5">
              <span className="flex items-center gap-1.5 text-ink/70 dark:text-sand/70">
                <ShieldAlert size={14} className="text-pine dark:text-moss" />
                <UiText text="Grant applications" />
                <strong>{summary.compliance?.grantApplicationsCount || 0}</strong>
              </span>
              <Link to="/app/compliance" className="font-semibold text-pine hover:underline dark:text-moss">
                <UiText text="Explore Grants →" />
              </Link>
            </div>
          </Panel>
        </div>
      )}

      {/* Core OS Workspaces */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-2xl text-pine dark:text-green-100">{t('operatingModules')}</h2>
          <Link
            to="/app/mentors"
            className="inline-flex items-center gap-1 text-xs font-medium text-pine hover:underline dark:text-moss"
          >
            <Users size={13} />
            <UiText text="Browse Vetted Advisors →" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map(({ title, desc, to, icon: Icon, badge }) => (
            <Link key={title} to={to} className="group">
              <Panel className="flex h-full flex-col justify-between p-5 transition group-hover:border-pine/50 dark:group-hover:border-moss/50">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss">
                      <Icon size={18} />
                    </div>
                    <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brass-ink dark:bg-white/8 dark:text-yellow-400/80">
                      {badge}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-lg font-bold text-ink group-hover:text-pine dark:text-sand dark:group-hover:text-moss">
                    {title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink/65 dark:text-sand/55">{desc}</p>
                </div>
                <div className="mt-4 flex items-center border-t border-line/60 pt-3 text-xs font-medium text-pine dark:border-white/10 dark:text-moss">
                  <UiText text="Launch module" />
                  <ArrowRight size={13} className="ml-1 transition group-hover:translate-x-1" />
                </div>
              </Panel>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Plans & Underserved Regions */}
      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Panel className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl dark:text-sand">
              <UiText text="Recent Feasibility Plans" />
            </h2>
            <Link to="/app/models" className="text-xs text-pine hover:underline dark:text-moss"> <UiText text={"Compare & view all ("} />{data.modelCount}) →
            </Link>
          </div>
          <div className="mt-4 divide-y divide-line dark:divide-white/10">
            {data.recent.length === 0 ? (
              <p className="text-sm text-ink/60 dark:text-sand/50">
                <UiText text="No plans yet. Head to the Feasibility Lab to run your first model." />
              </p>
            ) : null}
            {data.recent.map((model) => (
              <Link
                key={model.id}
                to={`/app/models/${model.id}`}
                className="flex items-center justify-between gap-3 py-3 transition hover:opacity-85"
              >
                <div>
                  <div className="font-medium dark:text-sand">{model.title}</div>
                  <div className="text-xs text-ink/55 dark:text-sand/45">
                    {model.sectorName} · {model.facilitySize} · {model.region} · {formatDate(model.createdAt)}
                    {model.annualRoi != null ? ` · ROI ${Math.round(model.annualRoi * 100)}%` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium dark:text-sand">{formatCompact(model.totalInvestment)}</span>
                  <Viability value={model.viability} />
                </div>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl dark:text-sand">
              <UiText text="Underserved Focus" />
            </h2>
            <TrendingUp size={16} className="text-pine dark:text-moss" />
          </div>
          <p className="mt-1 text-xs text-ink/60 dark:text-sand/50">
            <UiText text="Priority districts tracked by Business Craft Guide outreach clinics." />
          </p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {regions.slice(0, 7).map((region) => (
              <li key={region.id} className="flex items-center justify-between">
                <div>
                  <span className="font-medium dark:text-sand"><UiText text={region.name} /></span>
                  <span className="text-ink/50 dark:text-sand/40"> · <UiText text={region.province} /></span>
                </div>
                <span className="text-xs text-ink/60 dark:text-sand/50">
                  <UiText text="Readiness" />
                  {region.smeReadiness}/100
                </span>
              </li>
            ))}
          </ul>
          <Link to="/app/regions" className="mt-4 inline-block text-xs text-pine hover:underline dark:text-moss">
            <UiText text="Explore all 17 regional clusters →" />
          </Link>
        </Panel>
      </div>
    </div>
  )
}

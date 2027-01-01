import { UiText, useI18n } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import { Bell, Calendar, CheckCircle2, Coins, Download, FileCheck, Inbox, Search, ShieldAlert, X } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Panel, inputClass } from '../components/ui'
import { buildIcsEvent, downloadIcsFile } from '../lib/format'
import { Seo } from '../components/Seo'

export function ComplianceRadar() {
  const { tr: translateStaticUi } = useI18n()
  const { user, token } = useAuth()
  const [activeTab, setActiveTab] = useState('radar')
  const [deadlines, setDeadlines] = useState([])
  const [grants, setGrants] = useState([])
  const [myApplications, setMyApplications] = useState([])
  const [recentNotifications, setRecentNotifications] = useState([])
  const [selectedGrant, setSelectedGrant] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [agencyFilter, setAgencyFilter] = useState('All')
  const [radarSearch, setRadarSearch] = useState('')
  const [activeChecklist, setActiveChecklist] = useState(null)

  // Admin-run compliance scan status
  const [isScanningWorker, setIsScanningWorker] = useState(false)
  const [workerScanReport, setWorkerScanReport] = useState(null)

  // Grant application details are saved as drafts; the sponsor site handles submission.
  const [appPitch, setAppPitch] = useState('')
  const [appFundsUse, setAppFundsUse] = useState('')
  const [appNtn, setAppNtn] = useState('')
  const [isSubmittingApp, setIsSubmittingApp] = useState(false)

  // Load backend compliance data
  useEffect(() => {
    async function loadData() {
      try {
        const [dRes, gRes] = await Promise.all([
          api('/compliance/deadlines').catch(() => null),
          api('/compliance/grants').catch(() => null),
        ])
        setDeadlines(dRes?.deadlines || [])
        setGrants(gRes?.grants || [])
      } catch {
        setDeadlines([])
        setGrants([])
      }
    }
    loadData()
  }, [])

  // Load user applications and notifications
  useEffect(() => {
    if (token) {
      api('/compliance/grants/my-applications', { token })
        .then((res) => setMyApplications(res.applications || []))
        .catch(() => {})

      api('/compliance/notifications?includeSeen=true', { token })
        .then((res) => setRecentNotifications(res.notifications || []))
        .catch(() => {})
    }
  }, [token, activeTab])

  // Trigger real backend compliance worker
  async function handleTriggerWorkerScan() {
    setIsScanningWorker(true)
    setWorkerScanReport(null)
    try {
      if (token) {
        const res = await api('/compliance/worker/run', { method: 'POST', token })
        setWorkerScanReport(res.scanResults)
      } else throw new Error('Sign in as an administrator to run the compliance scan.')
    } catch (err) {
      alert(err.message || 'Worker execution failed')
    } finally {
      setIsScanningWorker(false)
    }
  }

  // Submit real grant application
  async function handleSubmitGrantApplication(e) {
    e.preventDefault()
    if (!selectedGrant || !appPitch.trim()) return

    setIsSubmittingApp(true)
    try {
      if (token) {
        const res = await api('/compliance/grants/apply', {
          method: 'POST',
          body: {
            grantId: selectedGrant.id,
            grantTitle: selectedGrant.title,
            sponsor: selectedGrant.sponsor,
            requestedAmount: selectedGrant.amount,
            businessName: user?.name ? `${user.name}'s Enterprise` : 'Venture Enterprise',
            pitchSummary: appPitch,
            useOfFunds: appFundsUse,
            ntnNumber: appNtn,
          },
          token,
        })
        if (res.application) {
          setMyApplications((prev) => [res.application, ...prev.filter((item) => item._id !== res.application._id)])
        }
      } else {
        throw new Error('Sign in to save a grant application draft.')
      }

      setSelectedGrant(null)
      setAppPitch('')
      setAppFundsUse('')
      setAppNtn('')
      setActiveTab('applications')
    } catch (err) {
      alert(err.message || 'Failed to submit grant application')
    } finally {
      setIsSubmittingApp(false)
    }
  }

  async function handleMarkGrantSubmitted(application) {
    const submissionReference = window.prompt(
      'After completing the sponsor’s official process, enter its confirmation/reference number:'
    )
    if (!submissionReference?.trim()) return
    try {
      const result = await api(`/compliance/grants/my-applications/${application._id}/mark-submitted`, {
        method: 'POST',
        token,
        body: { submissionReference: submissionReference.trim() },
      })
      setMyApplications((current) => current.map((item) => (item._id === application._id ? result.application : item)))
    } catch (err) {
      alert(err.message || 'Could not record sponsor submission.')
    }
  }

  function handleDownloadDeadlineIcs(item) {
    const daysOffset = Number.isFinite(Number(item.daysLeft)) ? Number(item.daysLeft) : 7
    const targetDate = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000)
    targetDate.setUTCHours(4, 0, 0, 0) // 09:00 PKT
    const ics = buildIcsEvent({
      uid: `bcg-deadline-${item._id || item.id || Date.now()}@businesscraftguide.com`,
      title: `[${item.agency}] ${item.title}`,
      description: `${item.desc || ''}\nStatutory Due Schedule: ${item.dueDate}\nSource: ${item.sourceUrl || 'Official Portal'}`,
      startUtc: targetDate.toISOString(),
      durationMins: 60,
      location: item.sourceUrl || item.agency || 'Official Portal',
    })
    const safeName = String(item.title || 'Statutory_Filing').replace(/[^a-zA-Z0-9_-]/g, '_')
    downloadIcsFile(`${safeName}_Reminder.ics`, ics)
  }

  function handleExportApplicationsCsv() {
    const headers = ['Reference', 'Grant Title', 'Sponsor', 'Requested Amount', 'Status', 'External Ref', 'Created At']
    const rows = [
      headers.join(','),
      ...myApplications.map((app) =>
        [
          `"${app.referenceNumber || ''}"`,
          `"${String(app.grantTitle || '').replace(/"/g, '""')}"`,
          `"${String(app.sponsor || '').replace(/"/g, '""')}"`,
          `"${String(app.requestedAmount || '').replace(/"/g, '""')}"`,
          `"${app.status || 'DRAFT'}"`,
          `"${String(app.submissionReference || '').replace(/"/g, '""')}"`,
          `"${app.createdAt ? new Date(app.createdAt).toISOString().slice(0, 10) : ''}"`,
        ].join(',')
      ),
    ]
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'Grant_Applications_Pipeline.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  const agencies = ['All', ...Array.from(new Set(deadlines.map((d) => d.agency).filter(Boolean)))]
  const filteredDeadlines = deadlines.filter((d) => {
    if (agencyFilter !== 'All' && d.agency !== agencyFilter) return false
    if (radarSearch.trim()) {
      const q = radarSearch.trim().toLowerCase()
      if (!`${d.title} ${d.agency} ${d.desc || ''} ${d.applicability || ''}`.toLowerCase().includes(q)) return false
    }
    return true
  })

  const filteredGrants = grants.filter((g) => selectedCategory === 'All' || g.category.includes(selectedCategory))

  const appliedGrantIds = myApplications.map((a) => a.grantId)

  return (
    <div className="space-y-6">
      <Seo
        title="SME Compliance & Regulatory Radar | Business Craft Guide"
        description="Track SECP corporate filings, FBR income tax and withholding schedules, and source-linked SME grant programs."
        path="/app/compliance"
        noindex
      />
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80"> <UiText text={"Regulatory Intelligence"} /> </p>
          <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100"><UiText text={"Compliance & Grant Radar"} /></h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60"> <UiText text={"Compliance deadlines and verified funding opportunities with source links. Application details are saved here as drafts; final submissions go through each sponsor’s official process."} /> </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('radar')}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === 'radar'
                ? 'bg-pine text-sand dark:bg-moss'
                : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
            }`}
          >
            <ShieldAlert size={16} /> <UiText text={"Tax & Regulatory Radar"} /> </button>
          <button
            onClick={() => setActiveTab('grants')}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === 'grants'
                ? 'bg-pine text-sand dark:bg-moss'
                : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
            }`}
          >
            <Coins size={16} /> <UiText text={"Grants & Subsidies ("} />{grants.length})
          </button>
          <button
            onClick={() => setActiveTab('applications')}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === 'applications'
                ? 'bg-pine text-sand dark:bg-moss'
                : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
            }`}
          >
            <Inbox size={16} /> <UiText text={"My Applications ("} />{myApplications.length})
          </button>
        </div>
      </div>

      {/* Regulatory & Legal Disclaimer */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:border-amber-500/20 dark:bg-amber-950/20 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="space-y-1">
            {/* TODO(legal): needs lawyer review before production launch */}
            <strong><UiText text={"Regulatory & Statutory Counsel Disclaimer:"} /></strong>
            <p className="leading-relaxed"> <UiText text={"Information presented in this compliance radar—including SECP corporate statutory dates, FBR tax calendar alerts, and grant qualification criteria—is for educational, informational, and operational scheduling purposes only. It does not constitute formal legal, corporate, or tax advice. Official statutory filings, withholding computations, and legal representations must be reviewed by a licensed corporate advocate or practicing chartered accountant."} /> </p>
          </div>
        </div>
      </div>

      {activeTab === 'radar' && (
        <div className="space-y-6">
          {/* Statutory Reminder Worker Action Card */}
          <div className="rounded-2xl border border-brass/30 bg-brass/10 p-4 text-sm text-brass-ink dark:border-yellow-900/50 dark:bg-yellow-950/20 dark:text-yellow-300 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Bell size={20} className="shrink-0 mt-0.5 text-brass-ink dark:text-yellow-400" />
              <div>
                <span className="font-semibold"><UiText text={"Reminder service:"} /></span> <UiText text={"The hourly worker sends reminders for source-reviewed rules updated within the last 180 days, when email delivery is configured. Seeded, unreviewed rules stay inactive."} /> </div>
            </div>
            {user?.role === 'admin' ? (
              <Button size="sm" onClick={handleTriggerWorkerScan} disabled={isScanningWorker}>
                {isScanningWorker ? <UiText text={"Scanning Deadlines..."} /> : <UiText text={"Run Worker Scan Now"} />}
              </Button>
            ) : null}
          </div>

          {/* Real Scan Output Report */}
          {workerScanReport && (
            <div className="rounded-2xl border border-pine/30 bg-pine/5 p-4 text-xs dark:border-moss/30 dark:bg-moss/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-pine dark:text-moss"> <UiText text={"Compliance Worker Scan Executed ("} />{new Date(workerScanReport.scannedAt).toLocaleTimeString()})
                </span>
                <button
                  onClick={() => setWorkerScanReport(null)}
                  className="text-ink/40 hover:text-ink dark:hover:text-sand"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-1">
                <div className="rounded bg-paper p-2 dark:bg-white/10">
                  <span className="text-[10px] text-ink/50 dark:text-sand/50"><UiText text={"Deadlines Audited:"} /></span>
                  <div className="font-bold text-ink dark:text-sand">{workerScanReport.deadlinesChecked}</div>
                </div>
                <div className="rounded bg-paper p-2 dark:bg-white/10">
                  <span className="text-[10px] text-ink/50 dark:text-sand/50"><UiText text={"Alerts Dispatched:"} /></span>
                  <div className="font-bold text-moss">{workerScanReport.notificationsDispatched}</div>
                </div>
                <div className="rounded bg-paper p-2 dark:bg-white/10">
                  <span className="text-[10px] text-ink/50 dark:text-sand/50"><UiText text={"Duplicates Suppressed:"} /></span>
                  <div className="font-bold text-ink dark:text-sand">{workerScanReport.duplicatesSuppressed}</div>
                </div>
              </div>

              {(workerScanReport.dispatchedAlerts || []).length > 0 && (
                <div className="space-y-1 pt-1 border-t border-line/60 dark:border-white/10">
                  <span className="font-medium text-ink/70 dark:text-sand/70"><UiText text={"Dispatched Statutory Notices:"} /></span>
                  <ul className="list-disc list-inside space-y-0.5 text-ink/80 dark:text-sand/80">
                    {workerScanReport.dispatchedAlerts.map((a, i) => (
                      <li key={i}>
                        {a.deadlineTitle} — {a.milestoneDay}<UiText text={"-day alert to"} /> {a.recipient} ({a.daysLeft} <UiText text={"days remaining)"} /> </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Authority Filter & Search Bar */}
          {deadlines.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {agencies.map((ag) => (
                  <button
                    key={ag}
                    type="button"
                    onClick={() => setAgencyFilter(ag)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      agencyFilter === ag
                        ? 'bg-pine text-sand dark:bg-moss'
                        : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
                    }`}
                  >
                    {ag}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40 dark:text-sand/40"
                />
                <input
                  value={radarSearch}
                  onChange={(e) => setRadarSearch(e.target.value)}
                  placeholder={translateStaticUi("Search obligations…")}
                  className="w-52 rounded-full border border-line bg-paper py-1.5 pl-8 pr-3 text-xs outline-none focus:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand"
                />
              </div>
            </div>
          )}

          {/* Timeline of Compliance Deadlines */}
          <div className="space-y-4">
            {filteredDeadlines.length === 0 ? (
              <Panel className="p-5 text-sm text-ink/60 dark:text-sand/60">
                {deadlines.length === 0
                  ? <UiText text={"No current source-reviewed deadlines are available. An administrator must add and review official rules before they appear here."} />
                  : <UiText text={"No deadlines match your selected authority or search query."} />}
              </Panel>
            ) : null}
            {filteredDeadlines.map((item) => (
              <Panel key={item._id || item.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.daysLeft <= 14
                            ? 'bg-rust/20 text-rust dark:text-red-300'
                            : item.daysLeft <= 30
                              ? 'bg-brass/20 text-brass-ink dark:text-yellow-300'
                              : 'bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss'
                        }`}
                      >
                        {item.daysLeft < 0
                          ? `Overdue by ${Math.abs(item.daysLeft)} days`
                          : item.daysLeft === 0
                            ? 'Due today'
                            : `${item.daysLeft <= 14 ? 'Critical: ' : ''}Due in ${item.daysLeft} days`}
                      </span>
                      <span className="text-xs text-ink/50 dark:text-sand/40">• {item.agency}</span>
                    </div>
                    <h2 className="mt-2 font-serif text-xl dark:text-sand">{item.title}</h2>
                    <p className="mt-1 text-xs text-ink/65 dark:text-sand/55 leading-relaxed">{item.desc}</p>
                    {item.sourceUrl ? (
                      <a
                        className="mt-2 inline-block text-xs text-pine underline dark:text-moss"
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      > <UiText text={"Official source · reviewed"} />{' '}
                        {item.reviewedAt ? new Date(item.reviewedAt).toLocaleDateString() : <UiText text={"date not provided"} />}
                      </a>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <div className="text-xs uppercase tracking-wider text-ink/50 dark:text-sand/40"> <UiText text={"Filing Deadline"} /> </div>
                    <div className="mt-0.5 font-medium text-pine dark:text-moss text-sm">{item.dueDate}</div>
                  </div>
                </div>

                {/* Statutory Penalty & Reminder Intervals */}
                <div className="mt-4 grid gap-2 sm:grid-cols-2 rounded-xl bg-sand/70 p-3 text-xs dark:bg-white/5">
                  <div>
                    <span className="font-semibold text-ink/80 dark:text-sand/80"> <UiText text={"Statutory Non-Compliance Penalty:"} /> </span>
                    <p className="text-rust dark:text-red-300 text-[11px] mt-0.5">
                      {item.penaltyInfo || 'Statutory fines apply upon expiration.'}
                    </p>
                  </div>
                  <div>
                    <span className="font-semibold text-ink/80 dark:text-sand/80"><UiText text={"Automated Reminder Radar:"} /></span>
                    <div className="flex gap-1.5 mt-1">
                      {[30, 14, 3].map((days) => (
                        <span
                          key={days}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-medium ${
                            item.daysLeft <= days
                              ? 'bg-rust/20 text-rust dark:text-red-300 font-bold'
                              : 'bg-paper text-ink/60 dark:bg-white/10 dark:text-sand/60'
                          }`}
                        >
                          {days}<UiText text={"d Alert"} /> {item.daysLeft <= days ? <UiText text={"(Triggered)"} /> : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-line/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/60 dark:text-sand/50">
                  <div>
                    <strong><UiText text={"Applies to:"} /></strong> {item.applicability}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleDownloadDeadlineIcs(item)}
                      className="text-pine font-medium hover:underline dark:text-moss flex items-center gap-1"
                    >
                      <Calendar size={13} /> <UiText text={"Add to Calendar (.ics)"} /> </button>
                    <button
                      onClick={() => setActiveChecklist(item)}
                      className="text-pine font-medium underline dark:text-moss hover:opacity-80 flex items-center gap-1"
                    >
                      <FileCheck size={14} /> <UiText text={"View Statutory Filing Checklist"} /> </button>
                  </div>
                </div>
              </Panel>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Grants Directory */}
      {activeTab === 'grants' && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <Panel className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Coins size={18} className="text-brass dark:text-yellow-400" />
              <h2 className="font-serif text-lg dark:text-sand"><UiText text={"Non-Dilutive Small Business Grants"} /></h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Technology', 'Women-Led', 'Manufacturing', 'AgriTech'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    selectedCategory === cat
                      ? 'bg-pine text-sand dark:bg-moss'
                      : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </Panel>

          {/* Grants Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {filteredGrants.map((grant) => {
              const isApplied = appliedGrantIds.includes(grant.id)
              return (
                <Panel key={grant.id} className="p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${grant.acceptingApplications ? 'bg-moss/20 text-moss' : 'bg-brass/20 text-brass-ink dark:text-yellow-300'}`}
                      >
                        {grant.status}
                      </span>
                      <span className="text-xs text-ink/50 dark:text-sand/40">{grant.deadline}</span>
                    </div>
                    <h3 className="mt-3 font-serif text-2xl dark:text-sand">{grant.title}</h3>
                    <div className="mt-1 text-xs font-medium text-pine dark:text-moss">{grant.sponsor}</div>
                    {grant.sourceUrl ? (
                      <a
                        className="mt-1 inline-block text-xs text-pine underline dark:text-moss"
                        href={grant.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      > <UiText text={"Official source · reviewed"} /> {grant.lastReviewedAt || 'date not provided'}
                      </a>
                    ) : null}
                    <div className="mt-3 font-serif text-xl text-brass-ink dark:text-yellow-300">{grant.amount}</div>
                    <div className="mt-3 rounded-xl bg-sand p-3 text-xs text-ink/70 dark:bg-white/5 dark:text-sand/70">
                      <strong><UiText text={"Eligibility:"} /></strong> {grant.eligibility}
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-line/60 dark:border-white/10 flex items-center justify-between">
                    <span className="text-xs text-ink/50 dark:text-sand/40"><UiText text={"Category:"} /> {grant.category}</span>
                    {isApplied ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-moss">
                        <CheckCircle2 size={14} /> <UiText text={"Draft Saved"} /> </span>
                    ) : (
                      <Button disabled={!grant.acceptingApplications} onClick={() => setSelectedGrant(grant)}>
                        {grant.acceptingApplications ? <UiText text={"Prepare Application"} /> : <UiText text={"Source review required"} />}
                      </Button>
                    )}
                  </div>
                </Panel>
              )
            })}
          </div>
        </div>
      )}

      {/* Tab 3: My Grant Applications & Notifications */}
      {activeTab === 'applications' && (
        <div className="space-y-6">
          <Panel className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-xl font-bold dark:text-sand"><UiText text={"My Grant Application Drafts"} /></h3>
                <p className="text-xs text-ink/60 dark:text-sand/60 mt-1"> <UiText text={"Draft details are stored here. Check the sponsor source page for official submission and status updates."} /> </p>
              </div>
              {myApplications.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportApplicationsCsv}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-pine dark:border-white/15 dark:bg-white/10 dark:text-sand"
                >
                  <Download size={13} /> <UiText text={"Export Pipeline CSV"} /> </button>
              )}
            </div>

            <div className="mt-4 divide-y divide-line/60 dark:divide-white/10">
              {myApplications.length === 0 ? (
                <p className="py-8 text-center text-xs text-ink/50 dark:text-sand/50"> <UiText text={"No drafts saved yet. Browse verified opportunities to review eligibility and prepare a draft."} /> </p>
              ) : (
                myApplications.map((app) => (
                  <div key={app._id} className="py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-pine dark:text-sand text-sm">{app.grantTitle}</div>
                      <div className="text-[11px] text-ink/60 dark:text-sand/60"> <UiText text={"Ref:"} /> <span className="font-mono font-bold">{app.referenceNumber}</span> <UiText text={"• Requested:"} />{' '}
                        {app.requestedAmount}
                      </div>
                      <div className="text-[10px] text-ink/50 dark:text-sand/50"> <UiText text={"Draft saved:"} /> {new Date(app.createdAt).toLocaleDateString()}
                      </div>
                      {app.submissionReference ? (
                        <div className="text-[10px] text-ink/50 dark:text-sand/50"> <UiText text={"Sponsor reference:"} /> {app.submissionReference}
                        </div>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {app.officialSubmissionUrl ? (
                        <a
                          className="text-xs text-pine underline dark:text-moss"
                          href={app.officialSubmissionUrl}
                          target="_blank"
                          rel="noreferrer"
                        > <UiText text={"Open sponsor process"} /> </a>
                      ) : null}
                      {app.status === 'DRAFT' ? (
                        <Button size="sm" onClick={() => handleMarkGrantSubmitted(app)}> <UiText text={"Record external submission"} /> </Button>
                      ) : null}
                      <span className="rounded-full bg-pine/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-pine dark:bg-moss/20 dark:text-moss">
                        {app.status || 'DRAFT'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>

          {/* Recent In-App Statutory Notifications */}
          <Panel className="p-6">
            <h3 className="font-serif text-xl font-bold dark:text-sand"><UiText text={"Automated Notification Log"} /></h3>
            <div className="mt-4 divide-y divide-line/60 dark:divide-white/10">
              {recentNotifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-ink/50 dark:text-sand/50"> <UiText text={"No automated alerts triggered yet. Click \"Run Worker Scan Now\" on the radar tab to simulate statutory checks."} /> </p>
              ) : (
                recentNotifications.map((n) => (
                  <div key={n._id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-ink dark:text-sand">{n.subject}</div>
                      <p className="text-[11px] text-ink/65 dark:text-sand/60 line-clamp-1">{n.message}</p>
                    </div>
                    <div className="text-right text-[10px] text-ink/40 dark:text-sand/40">
                      <div>{n.status}</div>
                      <div>{new Date(n.sentAt || n.createdAt).toLocaleTimeString()}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}

      {/* Statutory Checklist Drawer Modal */}
      {activeChecklist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <Panel className="max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-line pb-3 dark:border-white/10">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-pine dark:text-moss"> <UiText text={"Filing Checklist"} /> </span>
                <h3 className="mt-1 font-serif text-xl font-bold dark:text-sand">{activeChecklist.title}</h3>
              </div>
              <button
                onClick={() => setActiveChecklist(null)}
                className="rounded-full p-1 text-ink/40 hover:bg-sand dark:hover:bg-white/10 dark:hover:text-sand"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-ink/80 dark:text-sand/80">
              <p className="text-ink/65 dark:text-sand/60"> <UiText text={"Statutory preparation items required prior to submission to"} /> {activeChecklist.agency}:
              </p>
              <div className="space-y-2">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-line text-pine focus:ring-pine"
                    defaultChecked
                  />
                  <span><UiText text={"Reconcile bank statements against sales invoices & vendor bills."} /></span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-line text-pine focus:ring-pine"
                    defaultChecked
                  />
                  <span><UiText text={"Verify electronic NTN registration numbers of active business partners."} /></span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" className="mt-0.5 rounded border-line text-pine focus:ring-pine" />
                  <span><UiText text={"Upload certified tax schedule to the digital regulatory portal."} /></span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" className="mt-0.5 rounded border-line text-pine focus:ring-pine" />
                  <span><UiText text={"Archive stamped CPR / e-Challan receipt in corporate records."} /></span>
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-line/60 pt-3 dark:border-white/10">
              <Button onClick={() => setActiveChecklist(null)}><UiText text={"Done"} /></Button>
            </div>
          </Panel>
        </div>
      )}

      {/* Live Grant Application Modal */}
      {selectedGrant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <Panel className="max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-line pb-3 dark:border-white/10">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-moss"> <UiText text={"Grant Application Portal"} /> </span>
                <h3 className="mt-1 font-serif text-2xl font-bold dark:text-sand">{selectedGrant.title}</h3>
                <p className="text-xs text-ink/50 dark:text-sand/40"><UiText text={"Sponsored by"} /> {selectedGrant.sponsor}</p>
              </div>
              <button
                onClick={() => setSelectedGrant(null)}
                className="rounded-full p-1 text-ink/40 hover:bg-sand dark:hover:bg-white/10 dark:hover:text-sand"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitGrantApplication} className="mt-4 space-y-4">
              <div className="rounded-xl bg-sand p-3 text-xs dark:bg-white/8 space-y-1">
                <div className="font-semibold text-pine dark:text-moss"><UiText text={"Grant Allocation:"} /></div>
                <div className="font-serif text-lg text-ink dark:text-sand">{selectedGrant.amount}</div>
                <div className="text-[11px] text-ink/60 dark:text-sand/60"> <UiText text={"Eligibility:"} /> {selectedGrant.eligibility}
                </div>
              </div>

              <Field label="National Tax Number (NTN) or Registration Number">
                <input
                  type="text"
                  placeholder="e.g. 7829104-5"
                  value={appNtn}
                  onChange={(e) => setAppNtn(e.target.value)}
                  className={inputClass}
                />
              </Field>

              <Field
                label="Executive Pitch &amp; Problem Statement"
                hint="Describe what market bottleneck your venture addresses"
              >
                <textarea
                  rows={2}
                  placeholder={translateStaticUi("e.g. Developing localized SaaS accounting tools for 12,000 SME distributors...")}
                  value={appPitch}
                  onChange={(e) => setAppPitch(e.target.value)}
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Planned Use of Funds" hint="How will this capital expenditure be allocated?">
                <textarea
                  rows={2}
                  placeholder={translateStaticUi("e.g. 45% Engineering & MVP build, 35% Pilot distribution, 20% Regulatory audits...")}
                  value={appFundsUse}
                  onChange={(e) => setAppFundsUse(e.target.value)}
                  required
                  className={inputClass}
                />
              </Field>

              <div className="mt-6 flex justify-end gap-2 pt-2 border-t border-line dark:border-white/10">
                <Button variant="ghost" type="button" onClick={() => setSelectedGrant(null)}>
                  <UiText text="Cancel" />
                </Button>
                <Button type="submit" disabled={isSubmittingApp}>
                  {isSubmittingApp ? <UiText text={"Saving Draft..."} /> : <UiText text={"Save Application Draft"} />}
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      )}
    </div>
  )
}

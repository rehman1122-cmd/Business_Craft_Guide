import { UiText, useI18n } from '../context/I18nContext'
import { ReportEditor } from '../components/ReportEditor'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  FileCheck,
  FileText,
  Lock,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { api, downloadWithAuth } from '../api'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Notice, Panel, inputClass } from '../components/ui'
import { formatDomainLabel, humanizeQuestionKey } from '../lib/format'
import { Seo } from '../components/Seo'

const DEFAULT_INTAKE_DATA = {
  businessName: '',
  industry: 'saas',
  stage: 'idea',
  entityType: 'pvt_ltd',
  budgetRange: '500k_2m',
  country: 'Pakistan',
  teamSize: 1,
  primaryGoal: 'Validate customer problem and launch MVP',
}

export function Roadmap() {
  const { tr: translateStaticUi } = useI18n()
  const { token } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusNotice, setStatusNotice] = useState('')

  // Selected task for Sprint Card micro-form
  const [activeTask, setActiveTask] = useState(null)
  const [sprintForm, setSprintForm] = useState({})
  const [savingTask, setSavingTask] = useState(false)

  // Intake quiz & edit profile modal state
  const [showIntakeModal, setShowIntakeModal] = useState(false)
  const [profileModalMode, setProfileModalMode] = useState('intake') // 'intake' | 'edit'
  const [intakeData, setIntakeData] = useState(DEFAULT_INTAKE_DATA)
  const [submittingIntake, setSubmittingIntake] = useState(false)
  const intakeLockRef = useRef(false)
  const taskLockRef = useRef(false)

  // Delete venture profile confirmation modal state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingProfile, setDeletingProfile] = useState(false)

  // Compiled Business Plan modal state
  const [editingPlan, setEditingPlan] = useState(false)
  const [showPlanModal, setShowPlanModal] = useState(false)
  const [businessPlan, setBusinessPlan] = useState(null)
  const [loadingPlan, setLoadingPlan] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)

  // Filter state
  const [filterStage, setFilterStage] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [draftRecovered, setDraftRecovered] = useState(false)

  function profileToFormData(profile) {
    if (!profile) return { ...DEFAULT_INTAKE_DATA }
    return {
      businessName: profile.businessName || '',
      industry: profile.industry || 'saas',
      stage: profile.stage || 'idea',
      entityType: profile.entityType || 'pvt_ltd',
      budgetRange: profile.budgetRange || '500k_2m',
      country: profile.country || 'Pakistan',
      teamSize: profile.teamSize || 1,
      primaryGoal: profile.primaryGoal ?? '',
    }
  }

  function openProfileModal(mode = 'intake') {
    setError('')
    setStatusNotice('')
    setProfileModalMode(mode)
    setIntakeData(profileToFormData(data?.profile))
    setShowIntakeModal(true)
  }

  async function loadRoadmap({ autoOpenIntake = true } = {}) {
    setLoading(true)
    setError('')
    try {
      const res = await api('/roadmap', { token })
      setData(res)
      if (!res.profile) {
        setIntakeData({ ...DEFAULT_INTAKE_DATA })
        if (autoOpenIntake) {
          setProfileModalMode('intake')
          setShowIntakeModal(true)
        }
      } else {
        setIntakeData(profileToFormData(res.profile))
      }
    } catch (err) {
      setError(err.message || 'Failed to load roadmap')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRoadmap()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount; the loader reads the current token itself
  }, [])

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        if (showDeleteConfirm && !deletingProfile) setShowDeleteConfirm(false)
        if (showIntakeModal) setShowIntakeModal(false)
        if (activeTask) setActiveTask(null)
        if (showPlanModal) setShowPlanModal(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showDeleteConfirm, deletingProfile, showIntakeModal, activeTask, showPlanModal])

  async function handleIntakeSubmit(e) {
    e.preventDefault()
    if (intakeLockRef.current || submittingIntake) return
    if (intakeData.businessName.trim().length < 2) {
      alert('Please enter a business name (at least 2 characters)')
      return
    }
    intakeLockRef.current = true
    setSubmittingIntake(true)
    setError('')
    setStatusNotice('')
    try {
      if (profileModalMode === 'edit') {
        await api('/roadmap/profile', {
          method: 'PUT',
          body: intakeData,
          token,
        })
        setShowIntakeModal(false)
        await loadRoadmap({ autoOpenIntake: false })
        setStatusNotice('Venture profile updated. Existing roadmap progress and sprint answers were preserved.')
      } else {
        await api('/roadmap/intake', {
          method: 'POST',
          body: intakeData,
          token,
        })
        setShowIntakeModal(false)
        await loadRoadmap({ autoOpenIntake: false })
        setStatusNotice('Customized roadmap generated from your venture profile.')
      }
    } catch (err) {
      if (profileModalMode === 'intake' && err.status === 409 && err.data?.requiresConfirmation) {
        const proceed = window.confirm(
          `${err.data.message || 'Re-submitting intake will reset your completed roadmap progress.'}\n\nProceed and regenerate roadmap?`
        )
        if (proceed) {
          try {
            await api('/roadmap/intake', {
              method: 'POST',
              body: { ...intakeData, confirmReset: true },
              token,
            })
            setShowIntakeModal(false)
            await loadRoadmap({ autoOpenIntake: false })
            setStatusNotice('Venture roadmap regenerated from your updated intake parameters.')
            return
          } catch (retryErr) {
            alert(retryErr.message || 'Failed to regenerate roadmap')
          }
        }
      } else {
        alert(
          err.message ||
            (profileModalMode === 'edit' ? 'Failed to update venture profile' : 'Failed to initialize intake')
        )
      }
    } finally {
      intakeLockRef.current = false
      setSubmittingIntake(false)
    }
  }

  async function handleDeleteProfile() {
    setDeletingProfile(true)
    setError('')
    setStatusNotice('')
    try {
      await api('/roadmap/profile', {
        method: 'DELETE',
        token,
      })
      for (const stage of data?.stages || []) {
        for (const task of stage.tasks || []) {
          try {
            localStorage.removeItem(getDraftKey(task.id))
          } catch {
            // Ignore localStorage quota/privacy errors
          }
        }
      }
      setShowDeleteConfirm(false)
      setActiveTask(null)
      setBusinessPlan(null)
      await loadRoadmap({ autoOpenIntake: false })
      setStatusNotice('Venture profile deleted and roadmap progress cleared. Configure a new venture profile anytime.')
    } catch (err) {
      setError(err.message || 'Failed to delete venture profile')
      setShowDeleteConfirm(false)
    } finally {
      setDeletingProfile(false)
    }
  }

  function getDraftKey(taskId) {
    return `bcg_sprint_draft_${taskId}`
  }

  function openSprintCard(task) {
    if (task.status === 'LOCKED') return
    setActiveTask(task)
    let savedLocalDraft = null
    try {
      const raw = localStorage.getItem(getDraftKey(task.id))
      if (raw) savedLocalDraft = JSON.parse(raw)
    } catch {
      savedLocalDraft = null
    }

    const initialAnswers = {}
    let restoredFromLocal = false
    if (task.sprintQuestions) {
      task.sprintQuestions.forEach((q) => {
        const serverVal = task.sprintAnswers?.[q.id] || ''
        const draftVal = savedLocalDraft?.[q.id]
        if (typeof draftVal === 'string' && draftVal !== serverVal) {
          initialAnswers[q.id] = draftVal
          restoredFromLocal = true
        } else {
          initialAnswers[q.id] = serverVal
        }
      })
    }
    setDraftRecovered(restoredFromLocal)
    setSprintForm(initialAnswers)
  }

  function updateSprintField(qId, val) {
    setSprintForm((prev) => {
      const next = { ...prev, [qId]: val }
      if (activeTask) {
        try {
          localStorage.setItem(getDraftKey(activeTask.id), JSON.stringify(next))
        } catch {
          // Ignore quota errors
        }
      }
      return next
    })
  }

  async function saveSprintDraftOnly() {
    if (!activeTask || taskLockRef.current || savingTask) return
    taskLockRef.current = true
    setSavingTask(true)
    try {
      await api(`/roadmap/tasks/${activeTask.id}`, {
        method: 'PUT',
        body: {
          sprintAnswers: sprintForm,
          status: activeTask.done ? 'COMPLETED' : 'ACTIVE',
        },
        token,
      })
      try {
        localStorage.removeItem(getDraftKey(activeTask.id))
      } catch {
        // Ignore
      }
      setActiveTask(null)
      await loadRoadmap()
    } catch (err) {
      alert(err.message || 'Failed to save draft')
    } finally {
      taskLockRef.current = false
      setSavingTask(false)
    }
  }

  async function saveSprintCard(e) {
    e.preventDefault()
    if (!activeTask || taskLockRef.current || savingTask) return
    taskLockRef.current = true
    setSavingTask(true)
    try {
      await api(`/roadmap/tasks/${activeTask.id}`, {
        method: 'PUT',
        body: {
          sprintAnswers: sprintForm,
          status: 'COMPLETED',
        },
        token,
      })
      try {
        localStorage.removeItem(getDraftKey(activeTask.id))
      } catch {
        // Ignore
      }
      setActiveTask(null)
      await loadRoadmap()
    } catch (err) {
      alert(err.message || 'Failed to save sprint answers')
    } finally {
      taskLockRef.current = false
      setSavingTask(false)
    }
  }

  async function toggleTaskStatus(taskId, currentStatus, stageLocked) {
    if (stageLocked) return
    const newStatus = currentStatus === 'COMPLETED' ? 'ACTIVE' : 'COMPLETED'
    try {
      await api(`/roadmap/tasks/${taskId}`, {
        method: 'PUT',
        body: { status: newStatus },
        token,
      })
      await loadRoadmap()
    } catch (err) {
      alert(err.message || 'Failed to update task')
    }
  }

  async function openCompiledPlan() {
    setEditingPlan(false)
    setBusinessPlan(null)
    setLoadingPlan(true)
    setShowPlanModal(true)
    try {
      const res = await api('/roadmap/business-plan', { token })
      setBusinessPlan(res)
    } catch (err) {
      setShowPlanModal(false)
      alert(err.message || 'Could not load your plan.')
    } finally {
      setLoadingPlan(false)
    }
  }

  async function handleDownloadPdf() {
    setDownloadingPdf(true)
    setError('')
    try {
      const ventureName = data?.profile?.businessName || businessPlan?.businessName || 'Business-Plan'
      const cleanName = ventureName.replace(/[^a-zA-Z0-9_-]/g, '_')
      const filename = `${cleanName}_Blueprint.pdf`
      await downloadWithAuth('/roadmap/business-plan/export', filename, { token })
    } catch (err) {
      setError(err.message || 'Failed to download PDF business plan')
    } finally {
      setDownloadingPdf(false)
    }
  }

  function planLines() {
    if (!businessPlan) return
    const lines = [
      `# ${businessPlan.businessName || 'Venture'} — Strategic Business Plan`,
      '',
      `- **Industry:** ${formatDomainLabel('industry', businessPlan.industry)}`,
      `- **Stage:** ${formatDomainLabel('stage', businessPlan.stage)}`,
      `- **Legal Entity:** ${formatDomainLabel('entity', businessPlan.entityType)}`,
      `- **Capital Tier:** ${formatDomainLabel('budget', businessPlan.budgetRange)}`,
      `- **Compiled:** ${new Date().toLocaleDateString('en-PK')}`,
      '',
      '## Executive Summary',
      businessPlan.executiveSummary || '',
      '',
    ]
    for (const stg of businessPlan.stages || []) {
      lines.push(`## Stage ${stg.stageNumber}: ${stg.title}`, '')
      if (!stg.tasks?.length) {
        lines.push('_No completed sprint cards recorded yet._', '')
      } else {
        for (const t of stg.tasks) {
          lines.push(`### ${t.taskTitle}`)
          for (const [qKey, ans] of Object.entries(t.answers || {})) {
            const label = t.questionLabels?.[qKey] || humanizeQuestionKey(qKey)
            lines.push(`- **${label}**`, `  ${ans}`)
          }
          lines.push('')
        }
      }
    }
    return lines
  }

  function handleDownloadMarkdown() {
    if (!businessPlan) return
    const lines = planLines()
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${(businessPlan.businessName || 'Venture').replace(/[^a-zA-Z0-9_-]/g, '_')}_Plan.md`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  const stages = data?.stages || []
  const filteredStages = stages
    .filter((st) => filterStage === 'all' || st.id === Number(filterStage))
    .map((st) => {
      const q = searchQuery.trim().toLowerCase()
      const tasks = st.tasks.filter((task) => {
        if (statusFilter === 'pending' && task.done) return false
        if (statusFilter === 'completed' && !task.done) return false
        if (statusFilter === 'mandatory' && !task.isMandatory) return false
        if (q && !`${translateStaticUi(task.title)} ${translateStaticUi(task.desc)} ${task.tooltip || ''}`.toLowerCase().includes(q)) return false
        return true
      })
      return { ...st, visibleTasks: tasks }
    })

  return (
    <div className="space-y-6">
      <Seo
        title="Founder Execution Roadmap | Business Craft Guide"
        description="Interactive 4-stage roadmap with gated milestone sequencing, autosaved sprint answers, and business plan export."
        path="/app/roadmap"
        noindex
      />
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80"> <UiText text={"Business planning"} /> </p>
          <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100"><UiText text={"Your business roadmap"} /></h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60"> <UiText text={"Your answers shape these four stages. Complete 80% of the required tasks in each stage to unlock the next one."} /> </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => openProfileModal('intake')}>
            <SlidersHorizontal size={14} /> {data?.profile ? <UiText text={"Re-run Intake Quiz"} /> : <UiText text={"Configure Intake Quiz"} />}
          </Button>
          <Button onClick={openCompiledPlan}>
            <FileText size={14} /> <UiText text={"Review business plan"} /> </Button>
          <Button
            variant="secondary"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            title="Download server-generated PDF business plan"
          >
            <Download size={14} className={downloadingPdf ? 'animate-bounce' : ''} />
            {downloadingPdf ? <UiText text={"Downloading…"} /> : <UiText text={"Download PDF"} />}
          </Button>
        </div>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {statusNotice && <Notice tone="success">{statusNotice}</Notice>}

      {/* Profile & Stage Gating Overview Banner */}
      {data?.profile ? (
        <Panel className="p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-pine dark:text-moss">
                  <span>
                    <UiText text="Venture Profile" />
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span className="text-ink/50 dark:text-sand/50"><UiText text={"Customized Dependency Graph"} /></span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => openProfileModal('edit')}
                    aria-label="Edit venture profile"
                  >
                    <Edit3 size={13} /> <UiText text={"Edit Profile"} /> </Button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    aria-label={translateStaticUi("Delete venture profile")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rust/30 bg-rust/10 px-3 py-1.5 text-xs font-medium text-rust transition hover:bg-rust/15 focus:outline-none focus:ring-2 focus:ring-rust/40 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20"
                  >
                    <Trash2 size={13} /> <UiText text={"Delete Profile"} /> </button>
                </div>
              </div>
              <h2 className="mt-1 font-serif text-2xl text-ink dark:text-sand">{data.profile.businessName}</h2>
              {data.profile.primaryGoal && (
                <p className="mt-1 text-xs text-ink/60 dark:text-sand/60"> <UiText text={"90-Day Objective:"} /> {data.profile.primaryGoal}
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-ink/70 dark:text-sand/70">
                <span className="rounded-full border border-line bg-sand px-3 py-1 font-medium dark:border-white/10 dark:bg-white/5"> <UiText text={"Industry:"} /> {formatDomainLabel('industry', data.profile.industry)}
                </span>
                <span className="rounded-full border border-line bg-sand px-3 py-1 font-medium dark:border-white/10 dark:bg-white/5"> <UiText text={"Stage:"} /> {formatDomainLabel('stage', data.profile.stage)}
                </span>
                <span className="rounded-full border border-line bg-sand px-3 py-1 font-medium dark:border-white/10 dark:bg-white/5"> <UiText text={"Entity:"} /> {formatDomainLabel('entity', data.profile.entityType)}
                </span>
                <span className="rounded-full border border-line bg-sand px-3 py-1 font-medium dark:border-white/10 dark:bg-white/5"> <UiText text={"Budget:"} /> {formatDomainLabel('budget', data.profile.budgetRange)}
                </span>
                <span className="rounded-full border border-line bg-sand px-3 py-1 font-medium dark:border-white/10 dark:bg-white/5"> <UiText text={"Team:"} /> {data.profile.teamSize || 1} · {data.profile.country || 'Pakistan'}
                </span>
              </div>
            </div>

            {/* Overall Progress Meter */}
            <div className="w-full max-w-xs space-y-2 rounded-2xl bg-sand/70 p-4 dark:bg-white/5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink dark:text-sand"><UiText text={"Overall Velocity"} /></span>
                <span className="font-mono font-bold text-pine dark:text-moss">{data.overallProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-line dark:bg-white/10">
                <div
                  className="h-full bg-pine transition-all duration-500 dark:bg-moss"
                  style={{ width: `${data.overallProgress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-ink/50 dark:text-sand/50">
                <span>
                  {data.completedTasks}
                  <UiText text="of" />
                  {data.totalTasks} <UiText text={"Tasks Validated"} /> </span>
                <span><UiText text={"4 Stage Gates"} /></span>
              </div>
            </div>
          </div>
        </Panel>
      ) : (
        !loading && (
          <Panel className="flex flex-wrap items-center justify-between gap-4 border-dashed p-5">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink/55 dark:text-sand/55">
                <UiText text="Venture Profile" />
              </span>
              <h2 className="mt-1 font-serif text-xl text-ink dark:text-sand"><UiText text={"No Active Venture Profile"} /></h2>
              <p className="mt-1 text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Complete the intake wizard to save your venture metadata and customize your dependency graph."} /> </p>
            </div>
            <Button type="button" onClick={() => openProfileModal('intake')}>
              <SlidersHorizontal size={14} /> <UiText text={"Create Venture Profile"} /> </Button>
          </Panel>
        )
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 dark:border-white/10">
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setFilterStage('all')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              filterStage === 'all'
                ? 'bg-pine text-sand dark:bg-moss dark:text-white'
                : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
            }`}
          > <UiText text={"All 4 Stages"} /> </button>
          {stages.map((st) => (
            <button
              key={st.id}
              onClick={() => setFilterStage(String(st.id))}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                filterStage === String(st.id)
                  ? 'bg-pine text-sand dark:bg-moss dark:text-white'
                  : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
              }`}
            >
              <UiText text="Stage" />
              {st.id} ({st.progress}%)
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            ['all', 'All'],
            ['pending', 'Pending'],
            ['completed', 'Completed'],
            ['mandatory', 'Mandatory'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                statusFilter === key
                  ? 'bg-brass/25 text-brass-ink dark:bg-yellow-500/20 dark:text-yellow-200'
                  : 'border border-line bg-paper text-ink/60 hover:border-pine dark:border-white/15 dark:bg-white/5 dark:text-sand/60'
              }`}
            >
              {label}
            </button>
          ))}
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40 dark:text-sand/40"
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={translateStaticUi("Search milestones…")}
              className="w-44 rounded-full border border-line bg-paper py-1.5 pl-8 pr-3 text-xs outline-none focus:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand"
            />
          </div>
        </div>
      </div>

      {/* Stage Gates & Tasks */}
      {loading ? (
        <div className="py-12 text-center text-sm text-ink/60 dark:text-sand/60"><UiText text={"Loading customized roadmap..."} /></div>
      ) : (
        <div className="space-y-6">
          {filteredStages.map((st) => (
            <Panel
              key={st.id}
              className={`overflow-hidden transition-all ${
                st.locked ? 'border-dashed border-ink/30 dark:border-sand/30' : 'border-line dark:border-white/10'
              }`}
            >
              {/* Stage Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 bg-sand/40 p-5 dark:border-white/10 dark:bg-white/[0.02]">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-2xl font-mono text-sm font-bold ${
                      st.locked
                        ? 'bg-ink/10 text-ink/40 dark:bg-white/10 dark:text-sand/40'
                        : st.progress >= 80
                          ? 'bg-moss/20 text-moss dark:bg-moss/30 dark:text-green-200'
                          : 'bg-pine text-sand dark:bg-moss'
                    }`}
                  >
                    {st.locked ? <Lock size={15} /> : `0${st.id}`}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif text-xl font-bold text-ink dark:text-sand">{translateStaticUi(st.title)}</h3>
                      {st.locked && (
                        <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink/60 dark:bg-white/10 dark:text-sand/60"> <UiText text={"Locked (Requires 80% Stage"} /> {st.id - 1})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink/60 dark:text-sand/60">{translateStaticUi(st.desc)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-mono text-xs font-bold text-pine dark:text-moss">
                      {st.mandatoryProgress !== undefined ? st.mandatoryProgress : st.progress}<UiText text={"% Mandatory"} /> </div>
                    <div className="text-[10px] text-ink/50 dark:text-sand/50">
                      {st.mandatoryCompleted !== undefined
                        ? `${st.mandatoryCompleted}/${st.mandatoryTotal} Mandatory`
                        : ''}{' '}
                      ({st.tasks.filter((t) => t.done).length} / {st.tasks.length} <UiText text={"Total)"} /> </div>
                  </div>
                </div>
              </div>

              {/* Tasks List */}
              <div className="divide-y divide-line/60 p-2 dark:divide-white/10">
                {(st.visibleTasks || st.tasks).length === 0 ? (
                  <div className="p-5 text-center text-xs text-ink/50 dark:text-sand/50"> <UiText text={"No milestones match your active filter in this stage."} /> </div>
                ) : null}
                {(st.visibleTasks || st.tasks).map((task) => (
                  <div
                    key={task.id}
                    className={`flex flex-col gap-3 p-4 transition md:flex-row md:items-center md:justify-between ${
                      st.locked
                        ? 'cursor-not-allowed bg-black/[0.02] dark:bg-white/[0.01]'
                        : 'hover:bg-sand/30 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={st.locked}
                        aria-label={translateStaticUi(task.title)}
                        aria-pressed={Boolean(task.done)}
                        onClick={() => toggleTaskStatus(task.id, task.status, st.locked)}
                        className={`mt-0.5 shrink-0 transition ${st.locked ? 'opacity-30' : 'hover:scale-110'}`}
                      >
                        {task.done ? (
                          <CheckCircle2 size={20} className="text-pine dark:text-moss" />
                        ) : (
                          <Circle size={20} className="text-ink/30 dark:text-sand/30" />
                        )}
                      </button>

                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-medium text-sm ${
                              task.done ? 'line-through text-ink/40 dark:text-sand/40' : 'text-ink dark:text-sand'
                            }`}
                          >
                            {translateStaticUi(task.title)}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                              task.isMandatory
                                ? 'bg-rust/15 text-rust dark:bg-red-950/40 dark:text-red-300'
                                : 'bg-sand text-ink/60 dark:bg-white/10 dark:text-sand/60'
                            }`}
                          >
                            {task.isMandatory ? <UiText text={"Mandatory"} /> : <UiText text={"Optional"} />}
                          </span>
                          {task.sprintAnswers && Object.keys(task.sprintAnswers).length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-pine/10 px-2 py-0.5 text-[10px] font-semibold text-pine dark:bg-moss/20 dark:text-moss">
                              <FileCheck size={11} /> <UiText text={"Sprint Card Saved"} /> </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-ink/70 dark:text-sand/65">{translateStaticUi(task.desc)}</p>
                        {task.tooltip && (
                          <p className="mt-1 text-[11px] italic text-pine/80 dark:text-moss/80"> <UiText text={"Pro Tip:"} /> {translateStaticUi(task.tooltip)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Sprint Card Button */}
                    <div className="shrink-0 pl-8 md:pl-0">
                      <Button
                        size="sm"
                        variant={task.done ? 'secondary' : 'primary'}
                        disabled={st.locked}
                        onClick={() => openSprintCard(task)}
                      >
                        <FileText size={13} />
                        <span>{task.done ? <UiText text={"Edit Sprint Card"} /> : <UiText text={"Open Sprint Card"} />}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          ))}

          {filteredStages.length === 0 && (
            <Panel className="p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss">
                <SlidersHorizontal size={26} />
              </div>
              <h3 className="mt-4 font-serif text-xl font-bold text-ink dark:text-sand"><UiText text={"No Roadmap Configured Yet"} /></h3>
              <p className="mx-auto mt-2 max-w-md text-xs text-ink/65 dark:text-sand/65"> <UiText text={"Complete the intake quiz to generate your customized dependency graph, mandatory task milestones, and business plan builder."} /> </p>
              <div className="mt-5 flex justify-center gap-3">
                <Button onClick={() => setShowIntakeModal(true)}>
                  <SlidersHorizontal size={14} /> <UiText text={"Open Intake Wizard"} /> </Button>
                <Link to="/app">
                  <Button variant="secondary"><UiText text={"Back to Dashboard"} /></Button>
                </Link>
              </div>
            </Panel>
          )}
        </div>
      )}

      {/* ─── MODAL 1: SPRINT CARD MICRO-FORM (Business Plan Builder) ─── */}
      {activeTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={translateStaticUi(activeTask.title)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-paper p-6 shadow-2xl dark:border-white/10 dark:bg-[#111e16]">
            <div className="flex items-start justify-between border-b border-line pb-4 dark:border-white/10">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-pine dark:text-moss"> <UiText text={"Modular Sprint Card Micro-Form"} /> </span>
                <h3 className="mt-1 font-serif text-xl font-bold text-ink dark:text-sand">{translateStaticUi(activeTask.title)}</h3>
                <p className="mt-1 text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Your answers will appear in your business plan."} /> </p>
              </div>
              <button
                onClick={() => setActiveTask(null)}
                className="rounded-full p-1.5 text-ink/40 hover:bg-black/5 dark:text-sand/40 dark:hover:bg-white/5"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveSprintCard} className="mt-5 space-y-4">
              {draftRecovered && (
                <div className="rounded-xl border border-moss/30 bg-moss/10 px-3 py-2 text-xs text-moss"> <UiText text={"Restored your unsaved local draft for this sprint card."} /> </div>
              )}
              {activeTask.sprintQuestions?.map((q, idx) => (
                <Field key={q.id} label={`${idx + 1}. ${translateStaticUi(q.question)}`}>
                  <textarea
                    rows={3}
                    maxLength={10000}
                    value={sprintForm[q.id] || ''}
                    onChange={(e) => updateSprintField(q.id, e.target.value)}
                    placeholder={translateStaticUi(q.placeholder)}
                    required
                    className={inputClass}
                  />
                </Field>
              ))}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4 dark:border-white/10">
                <span className="text-[11px] text-ink/45 dark:text-sand/45"><UiText text={"Drafts autosave locally as you type"} /></span>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="secondary" onClick={() => setActiveTask(null)}>
                    <UiText text="Cancel" />
                  </Button>
                  <Button type="button" variant="secondary" disabled={savingTask} onClick={saveSprintDraftOnly}>
                    <Save size={13} /> <UiText text={"Save Draft"} /> </Button>
                  <Button type="submit" disabled={savingTask}>
                    {savingTask ? <UiText text={"Saving & Compiling..."} /> : <UiText text={"Save & Mark Task Complete"} />}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL 2: ONBOARDING INTAKE QUIZ WIZARD ─── */}
      {showIntakeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={profileModalMode === 'edit' ? 'Edit Venture Profile' : 'Configure Your Custom Roadmap'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIntakeModal(false)
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-paper p-6 shadow-2xl dark:border-white/10 dark:bg-[#111e16]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-line pb-4 dark:border-white/10">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-pine dark:text-moss">
                  {profileModalMode === 'edit' ? <UiText text={"Venture Profile Settings"} /> : <UiText text={"Intake Engine"} />}
                </span>
                <h3 className="mt-1 font-serif text-2xl font-bold text-ink dark:text-sand">
                  {profileModalMode === 'edit' ? <UiText text={"Edit Venture Profile"} /> : <UiText text={"Configure Your Custom Roadmap"} />}
                </h3>
                <p className="mt-1 text-xs text-ink/60 dark:text-sand/60">
                  {profileModalMode === 'edit'
                    ? <UiText text={"Update your venture parameters without resetting your completed roadmap tasks or sprint answers."} />
                    : <UiText text={"Select your business parameters to generate a targeted, rule-based four-stage roadmap."} />}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIntakeModal(false)}
                aria-label={translateStaticUi("Exit intake configuration")}
                className="rounded-full p-2 text-ink/40 transition hover:bg-black/5 hover:text-ink dark:text-sand/40 dark:hover:bg-white/10 dark:hover:text-sand"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleIntakeSubmit} className="mt-5 space-y-4">
              <Field label="Venture / Business Name">
                <input
                  value={intakeData.businessName}
                  onChange={(e) => setIntakeData((prev) => ({ ...prev, businessName: e.target.value }))}
                  placeholder={translateStaticUi("e.g. Acme Cloud Logistics")}
                  minLength={2}
                  maxLength={120}
                  required
                  className={inputClass}
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Country">
                  <input
                    className={inputClass}
                    maxLength={60}
                    value={intakeData.country}
                    onChange={(e) => setIntakeData((prev) => ({ ...prev, country: e.target.value }))}
                    required
                  />
                </Field>
                <Field label="Current Team Size">
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="500"
                    step="1"
                    value={intakeData.teamSize}
                    onChange={(e) => setIntakeData((prev) => ({ ...prev, teamSize: Number(e.target.value) }))}
                    required
                  />
                </Field>
                <Field label="Industry Sector">
                  <select
                    value={intakeData.industry}
                    onChange={(e) => setIntakeData((prev) => ({ ...prev, industry: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="saas"><UiText text={"Technology & B2B SaaS"} /></option>
                    <option value="ecommerce"><UiText text={"E-Commerce & Retail D2C"} /></option>
                    <option value="service"><UiText text={"Professional & Local Services"} /></option>
                    <option value="manufacturing"><UiText text={"Light Manufacturing & Garments"} /></option>
                    <option value="agri"><UiText text={"Agriculture & AgriTech"} /></option>
                    <option value="health"><UiText text={"Healthcare & Clinic"} /></option>
                    <option value="other"><UiText text={"Other / General Venture"} /></option>
                  </select>
                </Field>

                <Field label="Current Business Stage">
                  <select
                    value={intakeData.stage}
                    onChange={(e) => setIntakeData((prev) => ({ ...prev, stage: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="idea"><UiText text={"Idea Stage (Validating)"} /></option>
                    <option value="mvp"><UiText text={"MVP Built (Testing Beta)"} /></option>
                    <option value="revenue"><UiText text={"Revenue Generating (Scaling)"} /></option>
                  </select>
                </Field>

                <Field label="Legal Structure">
                  <select
                    value={intakeData.entityType}
                    onChange={(e) => setIntakeData((prev) => ({ ...prev, entityType: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="pvt_ltd"><UiText text={"SECP Private Limited (Pvt Ltd)"} /></option>
                    <option value="llc_smc"><UiText text={"Single Member Company (SMC)"} /></option>
                    <option value="sole_prop"><UiText text={"Sole Proprietorship"} /></option>
                  </select>
                </Field>

                <Field label="Initial Budget Tier">
                  <select
                    value={intakeData.budgetRange}
                    onChange={(e) => setIntakeData((prev) => ({ ...prev, budgetRange: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="under500k"><UiText text={"Under PKR 500,000"} /></option>
                    <option value="500k_2m"><UiText text={"PKR 500,000 – 2,000,000"} /></option>
                    <option value="2m_5m"><UiText text={"PKR 2,000,000 – 5,000,000"} /></option>
                    <option value="above5m"><UiText text={"PKR 5,000,000+"} /></option>
                  </select>
                </Field>
              </div>

              <Field label="Primary Objective for Next 90 Days">
                <input
                  value={intakeData.primaryGoal}
                  onChange={(e) => setIntakeData((prev) => ({ ...prev, primaryGoal: e.target.value }))}
                  placeholder={translateStaticUi("e.g. Reach 50 paying customers and achieve breakeven")}
                  className={inputClass}
                />
              </Field>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-line/70 pt-4 dark:border-white/10">
                <Button type="button" variant="secondary" onClick={() => setShowIntakeModal(false)}>
                  <UiText text="Cancel" />
                </Button>
                <Button type="submit" disabled={submittingIntake}>
                  {submittingIntake
                    ? profileModalMode === 'edit'
                      ? 'Saving Changes...'
                      : 'Generating Graph...'
                    : profileModalMode === 'edit'
                      ? 'Save Profile Changes'
                      : 'Generate Customized Roadmap'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL 3: COMPILED BUSINESS PLAN VIEWER & EXPORT ─── */}
      {showPlanModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={translateStaticUi("Compiled business plan")}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="flex h-[90vh] w-full max-w-4xl flex-col rounded-3xl border border-line bg-paper p-6 shadow-2xl dark:border-white/10 dark:bg-[#111e16]">
            <div className="flex flex-wrap gap-3 items-center justify-between border-b border-line pb-4 dark:border-white/10">
              <div className="min-w-0 break-words">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-pine dark:text-moss"> <UiText text={"Roadmap"} /> </span>
                <h3 className="mt-1 font-serif text-2xl font-bold text-ink dark:text-sand">
                  {businessPlan?.businessName || 'Venture'} <UiText text={"· Business plan"} /> </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!editingPlan && (
                  <>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={downloadingPdf}
                      className="inline-flex items-center gap-1.5 rounded-full bg-pine px-3.5 py-1.5 text-xs font-semibold text-sand transition hover:bg-moss disabled:opacity-50 dark:bg-moss"
                    >
                      <Download size={14} className={downloadingPdf ? 'animate-bounce' : ''} />
                      {downloadingPdf ? <UiText text={"Downloading…"} /> : <UiText text={"Download original PDF"} />}
                    </button>
                    <Button size="sm" variant="secondary" onClick={handleDownloadMarkdown} title="Export as Markdown">
                      <FileText size={14} /> <UiText text={"Export .MD"} /> </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!businessPlan}
                  onClick={() => setEditingPlan((v) => !v)}
                >
                  {editingPlan ? <UiText text={"View original"} /> : <UiText text={"Edit & print PDF"} />}
                </Button>
                <button
                  aria-label={translateStaticUi("Close business plan")}
                  onClick={() => setShowPlanModal(false)}
                  className="rounded-full p-1.5 text-ink/40 hover:bg-black/5 dark:text-sand/40"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6 text-sm text-ink/80 dark:text-sand/80">
              {loadingPlan ? (
                <div className="py-16 text-center"><UiText text={"Putting your answers into a plan…"} /></div>
              ) : (
                <>
                  {businessPlan && (
                    <div hidden={!editingPlan}>
                      <ReportEditor
                        title={(businessPlan.businessName || 'Venture') + ' · Business plan'}
                        body={planLines().slice(2).join('\n')}
                      />
                    </div>
                  )}
                  {!editingPlan && (
                    <div className="space-y-6">
                      {/* Meta strip */}
                      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-sand/60 p-4 dark:bg-white/5 sm:grid-cols-4">
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-ink/50 dark:text-sand/50"> <UiText text={"Industry"} /> </div>
                          <div className="font-semibold text-pine dark:text-moss">{businessPlan?.industry}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-ink/50 dark:text-sand/50">
                            <UiText text="Stage" />
                          </div>
                          <div className="font-semibold text-pine dark:text-moss">{businessPlan?.stage}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-ink/50 dark:text-sand/50">
                            <UiText text="Structure" />
                          </div>
                          <div className="font-semibold text-pine dark:text-moss">{businessPlan?.entityType}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-ink/50 dark:text-sand/50"> <UiText text={"Capital Tier"} /> </div>
                          <div className="font-semibold text-pine dark:text-moss">{businessPlan?.budgetRange}</div>
                        </div>
                      </div>

                      {/* Sections */}
                      {Object.entries(businessPlan?.sections || {}).map(([key, section]) => (
                        <div
                          key={key}
                          className="rounded-2xl border border-line p-5 dark:border-white/10 dark:bg-white/[0.02]"
                        >
                          <h4 className="font-serif text-lg font-bold text-pine dark:text-green-200">
                            {section.title}
                          </h4>
                          {section.data ? (
                            <div className="mt-3 space-y-2">
                              <div className="text-xs font-semibold text-ink/60 dark:text-sand/60"> <UiText text={"Source Task:"} /> {section.data.taskTitle} ({section.data.stage})
                              </div>
                              <div className="grid gap-2 pt-1">
                                {Object.entries(section.data.answers).map(([qKey, ans]) => (
                                  <div key={qKey} className="rounded-xl bg-sand/40 p-3 text-xs dark:bg-white/5">
                                    <div className="font-medium text-ink/70 dark:text-sand/70">
                                      {section.data.questionLabels?.[qKey] || humanizeQuestionKey(qKey)}
                                    </div>
                                    <div className="mt-1 font-serif text-sm font-semibold text-ink dark:text-sand">
                                      {ans}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 text-xs italic text-ink/50 dark:text-sand/50"> <UiText text={"Answer the questions for this stage to add details here."} /> </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL 4: DELETE VENTURE PROFILE CONFIRMATION ─── */}
      {showDeleteConfirm && data?.profile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingProfile) setShowDeleteConfirm(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-venture-title"
            className="w-full max-w-md rounded-3xl border border-line bg-paper p-6 shadow-2xl dark:border-white/10 dark:bg-[#111e16]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rust/15 text-rust dark:bg-red-500/15 dark:text-red-300">
                <AlertTriangle size={20} />
              </div>
              <div className="flex-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-rust dark:text-red-300"> <UiText text={"Permanent Action"} /> </span>
                <h3 id="delete-venture-title" className="mt-0.5 font-serif text-xl font-bold text-ink dark:text-sand"> <UiText text={"Delete Venture Profile?"} /> </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink/70 dark:text-sand/70"> <UiText text={"This will permanently remove"} />{' '}
                  <span className="font-semibold text-ink dark:text-sand">{data.profile.businessName}</span> <UiText text={"and clear your customized roadmap tasks and completed sprint answers ("} />{data.completedTasks} <UiText text={"validated)."} /> </p>
              </div>
              <button
                type="button"
                disabled={deletingProfile}
                onClick={() => setShowDeleteConfirm(false)}
                aria-label={translateStaticUi("Close confirmation")}
                className="rounded-full p-1.5 text-ink/40 transition hover:bg-black/5 hover:text-ink disabled:opacity-40 dark:text-sand/40 dark:hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-line/70 pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="secondary"
                disabled={deletingProfile}
                onClick={() => setShowDeleteConfirm(false)}
              >
                <UiText text="Cancel" />
              </Button>
              <Button type="button" variant="danger" disabled={deletingProfile} onClick={handleDeleteProfile}>
                <Trash2 size={14} /> {deletingProfile ? <UiText text={"Deleting..."} /> : <UiText text={"Delete Venture Profile"} />}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

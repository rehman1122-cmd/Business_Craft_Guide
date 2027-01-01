import { UiText, useI18n } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import { api, downloadWithAuth } from '../api'
import { Button, Field, Notice, Panel, inputClass } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { ROLE_LABELS, formatPKR } from '../lib/format'
import { Seo } from '../components/Seo'
import {
  Users,
  Award,
  ListTodo,
  Shield,
  BarChart3,
  CreditCard,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Search,
  ExternalLink,
  AlertCircle,
  HelpCircle,
  Clock,
  CheckCircle,
  RefreshCw,
  Video,
  FileText,
  ShieldCheck,
  AlertTriangle,
  EyeOff,
  Building2,
  Download,
  Send,
} from 'lucide-react'

function inspectComplianceDeadline(deadline) {
  const issues = []
  const hasHttps = Boolean(
    deadline.sourceUrl &&
    typeof deadline.sourceUrl === 'string' &&
    deadline.sourceUrl.trim().toLowerCase().startsWith('https://')
  )
  if (!hasHttps) {
    issues.push('Missing or invalid HTTPS official source URL')
  }

  const hasDueDate = Boolean(
    deadline.dueDate && typeof deadline.dueDate === 'string' && deadline.dueDate.trim().length > 0
  )
  if (!hasDueDate) {
    issues.push('Missing statutory due date')
  }

  const reviewCutoff = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)
  const isReviewedRecently = Boolean(deadline.reviewedAt && new Date(deadline.reviewedAt) >= reviewCutoff)
  if (!deadline.reviewedAt) {
    issues.push('Unreviewed by platform admin')
  } else if (!isReviewedRecently) {
    issues.push('Review expired (older than 180 days)')
  }

  if (!deadline.active) {
    issues.push('Rule is paused (inactive status)')
  }

  const isVisible = Boolean(deadline.active && hasHttps && isReviewedRecently && hasDueDate)
  return {
    isVisible,
    issues,
  }
}

const STAGE_CONFIG = [
  { id: 1, name: 'Validation', desc: 'Customer pain validation and willingness-to-pay verification' },
  { id: 2, name: 'Legal & Tax', desc: 'SECP incorporation, FBR Active NTN, and corporate governance' },
  { id: 3, name: 'Financial Setup', desc: 'CapEx modeling, working capital buffer, and unit economics' },
  { id: 4, name: 'Go-To-Market', desc: 'Founder-led outbound customer acquisition and data room readiness' },
]

export function Admin() {
  const { tr: translateStaticUi } = useI18n()
  const { token, user: currentUser } = useAuth()
  const [roleFilter, setRoleFilter] = useState('all')
  const [refreshingUsers, setRefreshingUsers] = useState(false)
  const [activeTab, setActiveTab] = useState('accounts')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Data states
  const [users, setUsers] = useState(null)
  const [mentors, setMentors] = useState([])
  const [masterTasks, setMasterTasks] = useState([])
  const [deadlines, setDeadlines] = useState([])
  const [paymentBookings, setPaymentBookings] = useState([])
  const [outcomes, setOutcomes] = useState(null)
  const [seededAt, setSeededAt] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])
  const [integrationStatus, setIntegrationStatus] = useState(null)
  const [tickets, setTickets] = useState([])
  const [openTicketsCount, setOpenTicketsCount] = useState(0)
  const [outreachEvents, setOutreachEvents] = useState([])
  const [regions, setRegions] = useState([])

  // Filter states
  const [userQuery, setUserQuery] = useState('')
  const [mentorFilter, setMentorFilter] = useState('pending') // 'pending' | 'rereview' | 'verified' | 'rejected' | 'all'
  const [mentorSearch, setMentorSearch] = useState('')
  const [taskStageFilter, setTaskStageFilter] = useState('all') // 'all' | '1' | '2' | '3' | '4'
  const [taskSearch, setTaskSearch] = useState('')

  // Audit Log Filter State
  const [auditActionFilter, setAuditActionFilter] = useState('')
  const [auditActorFilter, setAuditActorFilter] = useState('')
  const [auditTargetFilter, setAuditTargetFilter] = useState('')
  const [auditStartDate, setAuditStartDate] = useState('')
  const [auditEndDate, setAuditEndDate] = useState('')
  const [isFilteringAudit, setIsFilteringAudit] = useState(false)

  // Mentor Rejection Modal State
  const [rejectingMentorModal, setRejectingMentorModal] = useState(null) // { mentorId, mentorName, reason: '', isSubmitting: false, error: '' }

  // Finance Modals State
  const [payoutModalBooking, setPayoutModalBooking] = useState(null) // { booking, reference: '', isSubmitting: false, error: '' }
  const [refundModalBooking, setRefundModalBooking] = useState(null) // { booking, reference: '', isSubmitting: false, error: '' }
  const [isExportingPayouts, setIsExportingPayouts] = useState(false)

  // Support Tickets State
  const [ticketStatusFilter, setTicketStatusFilter] = useState('ALL')
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState('ALL')
  const [ticketSearch, setTicketSearch] = useState('')
  const [activeTicketModal, setActiveTicketModal] = useState(null) // { ticket, replyMessage: '', adminNotes: '', status: '', isSubmitting: false, error: '' }

  // Outreach Events State
  const [outreachRegionFilter, setOutreachRegionFilter] = useState('ALL')
  const [outreachSearch, setOutreachSearch] = useState('')
  const [editingOutreachModal, setEditingOutreachModal] = useState(null) // { id: null|string, title, regionId, venue, attendeeCap, serviceType, smeCount, womenLedCount, date, notes, isSubmitting: false, error: '' }
  const [deletingOutreachEvent, setDeletingOutreachEvent] = useState(null)

  // Forms states
  const [deadlineForm, setDeadlineForm] = useState({
    title: '',
    agency: '',
    dueDate: '',
    desc: '',
    sourceUrl: '',
    applicability: 'All businesses',
  })
  const [deadlineRecurrence, setDeadlineRecurrence] = useState('monthly') // 'one-time' | 'monthly' | 'yearly'
  const [deadlineOneTimeDate, setDeadlineOneTimeDate] = useState('')
  const [deadlineMonthlyDay, setDeadlineMonthlyDay] = useState(15)
  const [deadlineYearlyMonth, setDeadlineYearlyMonth] = useState('September')
  const [deadlineYearlyDay, setDeadlineYearlyDay] = useState(30)

  // Master Task Modal / Editor state
  const [editingTask, setEditingTask] = useState(null) // null = closed, {} = new, task = edit
  const [taskFormData, setTaskFormData] = useState({
    taskId: '',
    stageNumber: 1,
    stageName: 'Validation',
    title: '',
    description: '',
    tooltip: '',
    isMandatory: true,
    order: 0,
    sprintQuestions: [{ question: '', placeholder: '' }],
  })
  const [savingTask, setSavingTask] = useState(false)

  // Load all initial admin data
  useEffect(() => {
    setLoading(true)
    setError('')
    Promise.all([
      api('/users', { token }),
      api('/dashboard', { token }),
      api('/compliance/deadlines/admin', { token }),
      api('/mentors/workspace/admin/bookings', { token }),
      api('/dashboard/outcomes', { token }),
      api('/mentors/admin/all', { token }).catch(() => ({ mentors: [] })),
      api('/roadmap/admin/master-tasks', { token }).catch(() => ({ tasks: [] })),
      api('/users/admin/audit-logs', { token }).catch(() => ({ auditLogs: [] })),
      api('/dashboard/integrations/status', { token }).catch(() => null),
      api('/support/tickets', { token }).catch(() => ({ tickets: [], openCount: 0 })),
      api('/outreach/events', { token }).catch(() => ({ events: [] })),
      api('/regions', { token }).catch(() => ({ regions: [] })),
    ])
      .then(
        ([
          userData,
          dash,
          compliance,
          paymentData,
          outcomeData,
          mentorData,
          taskData,
          auditData,
          integrationData,
          supportData,
          outreachData,
          regionsData,
        ]) => {
          setUsers(userData.users || [])
          setSeededAt(dash.seededAt)
          setDeadlines(compliance.deadlines || [])
          setPaymentBookings(paymentData.bookings || [])
          setOutcomes(outcomeData)
          setMentors(mentorData.mentors || [])
          setMasterTasks(taskData.tasks || [])
          setAuditLogs(auditData.auditLogs || [])
          setIntegrationStatus(integrationData)
          setTickets(supportData.tickets || [])
          setOpenTicketsCount(supportData.openCount || 0)
          setOutreachEvents(outreachData.events || [])
          setRegions(regionsData.regions || [])
          setLoading(false)
        }
      )
      .catch((err) => {
        setError(err.message || 'Failed to load administration dataset.')
        setLoading(false)
      })
  }, [token])

  // Clear success messages after timeout
  useEffect(() => {
    if (!successMsg) return
    const timer = setTimeout(() => setSuccessMsg(''), 6000)
    return () => clearTimeout(timer)
  }, [successMsg])

  // ──────────────────────────── User Accounts Handlers ────────────────────────────
  async function refreshUsers() {
    setRefreshingUsers(true)
    setError('')
    try {
      const data = await api('/users', { token })
      setUsers(data.users)
    } catch (err) {
      setError(err.message)
    } finally {
      setRefreshingUsers(false)
    }
  }
  async function changeRole(id, role) {
    if (role === 'admin' && !window.confirm('Grant full administrator access to this account?')) return
    setError('')
    setSuccessMsg('')
    try {
      const data = await api(`/users/${id}/role`, { method: 'PATCH', token, body: { role } })
      setUsers((current) => current.map((person) => (person.id === id ? data.user : person)))
      setSuccessMsg(`User role updated to ${ROLE_LABELS[role] || role}.`)
    } catch (err) {
      setError(err.message)
    }
  }

  // ──────────────────────────── Mentor Approval Handlers ────────────────────────────
  async function approveMentor(mentorId) {
    setError('')
    setSuccessMsg('')
    try {
      const res = await api(`/mentors/${mentorId}/approve`, { method: 'PATCH', token })
      setMentors((prev) => prev.map((m) => (m._id === mentorId ? { ...m, isVerified: true, status: 'VERIFIED' } : m)))
      // Update role in users list if user matches
      if (res.mentor?.user) {
        const userId = typeof res.mentor.user === 'object' ? res.mentor.user._id : res.mentor.user
        setUsers((current) =>
          current.map((u) => (u.id === userId ? { ...u, role: res.mentor.user.role || u.role } : u))
        )
      }
      setSuccessMsg('Mentor profile approved and verified. Advisor is now published in directory.')
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleConfirmRejectMentor(e) {
    e.preventDefault()
    if (!rejectingMentorModal) return
    const { mentorId, reason } = rejectingMentorModal
    if (!reason || reason.trim().length < 5) {
      setRejectingMentorModal((prev) => ({
        ...prev,
        error: 'Please provide a descriptive reason for rejection (min 5 chars).',
      }))
      return
    }

    setRejectingMentorModal((prev) => ({ ...prev, isSubmitting: true, error: '' }))
    try {
      const result = await api(`/mentors/${mentorId}/reject`, {
        method: 'PATCH',
        body: { reason: reason.trim() },
        token,
      })
      setMentors((prev) =>
        prev.map((m) =>
          m._id === mentorId ? { ...m, isVerified: false, status: 'REJECTED', rejectionReason: reason.trim() } : m
        )
      )
      const account = result.mentor?.user
      if (account?._id) setUsers((list) => list.map((u) => (u.id === account._id ? { ...u, role: account.role } : u)))
      setSuccessMsg('Mentor application rejected.')
      setRejectingMentorModal(null)
    } catch (err) {
      setRejectingMentorModal((prev) => ({
        ...prev,
        isSubmitting: false,
        error: err.message || 'Failed to reject mentor',
      }))
    }
  }

  // ──────────────────────────── Audit Log Query Handlers ────────────────────────────
  async function fetchAuditLogs(filters = {}) {
    setIsFilteringAudit(true)
    setError('')
    try {
      const action = filters.action !== undefined ? filters.action : auditActionFilter
      const actor = filters.actor !== undefined ? filters.actor : auditActorFilter
      const target = filters.target !== undefined ? filters.target : auditTargetFilter
      const start = filters.startDate !== undefined ? filters.startDate : auditStartDate
      const end = filters.endDate !== undefined ? filters.endDate : auditEndDate

      const params = new URLSearchParams()
      if (action) params.set('action', action)
      if (actor) params.set('actor', actor)
      if (target) params.set('target', target)
      if (start) params.set('startDate', start)
      if (end) params.set('endDate', end)
      params.set('limit', '100')

      const res = await api(`/users/admin/audit-logs?${params.toString()}`, { token })
      setAuditLogs(res.auditLogs || [])
    } catch (err) {
      setError(err.message || 'Failed to query audit trail.')
    } finally {
      setIsFilteringAudit(false)
    }
  }

  function handleResetAuditFilters() {
    setAuditActionFilter('')
    setAuditActorFilter('')
    setAuditTargetFilter('')
    setAuditStartDate('')
    setAuditEndDate('')
    fetchAuditLogs({ action: '', actor: '', target: '', startDate: '', endDate: '' })
  }

  // ──────────────────────────── Support Ticket Handlers ────────────────────────────
  async function handleSaveTicketReply(e) {
    e.preventDefault()
    if (!activeTicketModal) return
    const { ticket, replyMessage, adminNotes, status } = activeTicketModal

    setActiveTicketModal((prev) => ({ ...prev, isSubmitting: true, error: '' }))
    try {
      const res = await api(`/support/tickets/${ticket.id}`, {
        method: 'PATCH',
        body: {
          replyMessage: replyMessage?.trim() || undefined,
          adminNotes: adminNotes?.trim() || undefined,
          status: status || undefined,
        },
        token,
      })
      const updatedTickets = await api('/support/tickets', { token })
      setTickets(updatedTickets.tickets || [])
      setOpenTicketsCount(updatedTickets.openCount || 0)
      setSuccessMsg(res.message || 'Support ticket updated.')
      setActiveTicketModal(null)
    } catch (err) {
      setActiveTicketModal((prev) => ({
        ...prev,
        isSubmitting: false,
        error: err.message || 'Failed to update ticket',
      }))
    }
  }

  // ──────────────────────────── Outreach Event Handlers ────────────────────────────
  async function handleSaveOutreachEvent(e) {
    e.preventDefault()
    if (!editingOutreachModal) return
    const { id, title, regionId, venue, attendeeCap, serviceType, smeCount, womenLedCount, date, notes } =
      editingOutreachModal

    setEditingOutreachModal((prev) => ({ ...prev, isSubmitting: true, error: '' }))
    try {
      const body = {
        title,
        regionId,
        venue,
        attendeeCap: Number(attendeeCap) || 50,
        serviceType,
        smeCount: Number(smeCount) || 1,
        womenLedCount: Number(womenLedCount) || 0,
        date,
        notes,
      }
      if (id) {
        await api(`/outreach/events/${id}`, { method: 'PUT', body, token })
      } else {
        await api('/outreach/events', { method: 'POST', body, token })
      }
      const refreshed = await api('/outreach/events', { token })
      setOutreachEvents(refreshed.events || [])
      setSuccessMsg(id ? 'Outreach event updated successfully.' : 'New outreach event scheduled successfully.')
      setEditingOutreachModal(null)
    } catch (err) {
      setEditingOutreachModal((prev) => ({
        ...prev,
        isSubmitting: false,
        error: err.message || 'Failed to save event',
      }))
    }
  }

  async function handleDeleteOutreachEvent(id) {
    try {
      await api(`/outreach/events/${id}`, { method: 'DELETE', token })
      setOutreachEvents((prev) => prev.filter((ev) => ev.id !== id))
      setSuccessMsg('Outreach event deleted from platform registry.')
      setDeletingOutreachEvent(null)
    } catch (err) {
      setError(err.message || 'Failed to delete event')
    }
  }

  // ──────────────────────────── Finance Payout & Refund Handlers ────────────────────────────
  async function handleConfirmPayout(e) {
    e.preventDefault()
    if (!payoutModalBooking) return
    const { booking, reference } = payoutModalBooking
    if (!reference || !reference.trim()) {
      setPayoutModalBooking((prev) => ({ ...prev, error: 'Transfer reference is required' }))
      return
    }
    setPayoutModalBooking((prev) => ({ ...prev, isSubmitting: true, error: '' }))
    try {
      await api(`/mentors/workspace/consultations/${booking._id}/payout`, {
        method: 'POST',
        body: { reference: reference.trim() },
        token,
      })
      const refreshed = await api('/mentors/workspace/admin/bookings', { token })
      setPaymentBookings(refreshed.bookings || [])
      setSuccessMsg('Mentor payout record saved successfully.')
      setPayoutModalBooking(null)
    } catch (err) {
      setPayoutModalBooking((prev) => ({
        ...prev,
        isSubmitting: false,
        error: err.message || 'Payout settlement failed',
      }))
    }
  }

  async function handleConfirmRefund(e) {
    e.preventDefault()
    if (!refundModalBooking) return
    const { booking, reference } = refundModalBooking
    if (!reference || !reference.trim()) {
      setRefundModalBooking((prev) => ({ ...prev, error: 'Merchant refund reference is required' }))
      return
    }
    setRefundModalBooking((prev) => ({ ...prev, isSubmitting: true, error: '' }))
    try {
      await api(`/mentors/workspace/consultations/${booking._id}/refund`, {
        method: 'POST',
        body: { action: 'REFUNDED', refundReference: reference.trim() },
        token,
      })
      const refreshed = await api('/mentors/workspace/admin/bookings', { token })
      setPaymentBookings(refreshed.bookings || [])
      setSuccessMsg('Session refund recorded and client status updated.')
      setRefundModalBooking(null)
    } catch (err) {
      setRefundModalBooking((prev) => ({
        ...prev,
        isSubmitting: false,
        error: err.message || 'Refund record failed',
      }))
    }
  }

  async function handleExportPayoutLedger() {
    setIsExportingPayouts(true)
    try {
      await downloadWithAuth('/mentors/workspace/admin/payouts/export', 'mentor-payouts-ledger.json', { token })
    } catch (err) {
      setError(err.message || 'Failed to export payout ledger.')
    } finally {
      setIsExportingPayouts(false)
    }
  }

  // ──────────────────────────── Master Task Editor Handlers ────────────────────────────
  function openNewTaskModal() {
    setTaskFormData({
      taskId: '',
      stageNumber: 1,
      stageName: 'Validation',
      title: '',
      description: '',
      tooltip: '',
      isMandatory: true,
      order: masterTasks.filter((t) => t.stageNumber === 1).length,
      sprintQuestions: [{ question: '', placeholder: '' }],
    })
    setEditingTask('new')
  }

  function openEditTaskModal(task) {
    setTaskFormData({
      taskId: task.taskId,
      stageNumber: task.stageNumber,
      stageName: task.stageName || STAGE_CONFIG.find((s) => s.id === task.stageNumber)?.name || 'Validation',
      title: task.title,
      description: task.description,
      tooltip: task.tooltip || '',
      isMandatory: task.isMandatory !== false,
      order: task.order ?? 0,
      sprintQuestions:
        task.sprintQuestions && task.sprintQuestions.length > 0
          ? task.sprintQuestions.map((q) => ({ question: q.question, placeholder: q.placeholder || '' }))
          : [{ question: '', placeholder: '' }],
    })
    setEditingTask(task)
  }

  function closeTaskModal() {
    setEditingTask(null)
  }

  function handleStageChange(newStage) {
    const stageNum = Number(newStage)
    const stageInfo = STAGE_CONFIG.find((s) => s.id === stageNum)
    setTaskFormData((prev) => ({
      ...prev,
      stageNumber: stageNum,
      stageName: stageInfo ? stageInfo.name : prev.stageName,
    }))
  }

  function addQuestionRow() {
    setTaskFormData((prev) => ({
      ...prev,
      sprintQuestions: [...prev.sprintQuestions, { question: '', placeholder: '' }],
    }))
  }

  function updateQuestionRow(index, field, value) {
    setTaskFormData((prev) => {
      const updated = [...prev.sprintQuestions]
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, sprintQuestions: updated }
    })
  }

  function removeQuestionRow(index) {
    setTaskFormData((prev) => {
      const updated = prev.sprintQuestions.filter((_, i) => i !== index)
      return {
        ...prev,
        sprintQuestions: updated.length > 0 ? updated : [{ question: '', placeholder: '' }],
      }
    })
  }

  async function saveMasterTask(e) {
    e.preventDefault()
    setSavingTask(true)
    setError('')
    setSuccessMsg('')

    try {
      const payload = {
        ...(editingTask === 'new' && taskFormData.taskId?.trim() ? { taskId: taskFormData.taskId.trim() } : {}),
        stageNumber: Number(taskFormData.stageNumber),
        stageName: taskFormData.stageName,
        title: taskFormData.title.trim(),
        description: taskFormData.description.trim(),
        tooltip: taskFormData.tooltip.trim(),
        isMandatory: taskFormData.isMandatory,
        order: Number(taskFormData.order) || 0,
        sprintQuestions: taskFormData.sprintQuestions.filter((q) => q.question && q.question.trim()),
      }

      if (editingTask === 'new') {
        const res = await api('/roadmap/admin/master-tasks', {
          method: 'POST',
          token,
          body: payload,
        })
        setMasterTasks((prev) => [...prev, res.task])
        setSuccessMsg(`Master task "${res.task.title}" created successfully in Stage ${res.task.stageNumber}.`)
      } else {
        const res = await api(`/roadmap/admin/master-tasks/${editingTask._id}`, {
          method: 'PUT',
          token,
          body: payload,
        })
        setMasterTasks((prev) => prev.map((t) => (t._id === editingTask._id ? res.task : t)))
        setSuccessMsg(`Master task "${res.task.title}" updated successfully.`)
      }
      closeTaskModal()
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingTask(false)
    }
  }

  async function toggleTaskMandatory(task) {
    setError('')
    setSuccessMsg('')
    try {
      const newStatus = !task.isMandatory
      const res = await api(`/roadmap/admin/master-tasks/${task._id}`, {
        method: 'PUT',
        token,
        body: { isMandatory: newStatus },
      })
      setMasterTasks((prev) => prev.map((t) => (t._id === task._id ? res.task : t)))
      setSuccessMsg(`Task "${task.title}" is now ${newStatus ? 'Mandatory (80% gate check)' : 'Optional Sprint Card'}.`)
    } catch (err) {
      setError(err.message)
    }
  }

  async function deleteMasterTask(task) {
    if (!window.confirm(`Are you sure you want to delete master task "${task.title}"? This cannot be undone.`)) return
    setError('')
    setSuccessMsg('')
    try {
      await api(`/roadmap/admin/master-tasks/${task._id}`, {
        method: 'DELETE',
        token,
      })
      setMasterTasks((prev) => prev.filter((t) => t._id !== task._id))
      setSuccessMsg(`Master task "${task.title}" deleted.`)
    } catch (err) {
      setError(err.message)
    }
  }

  function getOrdinalSuffix(n) {
    const s = ['th', 'st', 'nd', 'rd']
    const v = n % 100
    return n + (s[(v - 20) % 10] || s[v] || s[0])
  }

  function getCalculatedDeadlineDueDate() {
    if (deadlineRecurrence === 'one-time') {
      return deadlineOneTimeDate || ''
    }
    if (deadlineRecurrence === 'monthly') {
      return `${getOrdinalSuffix(Number(deadlineMonthlyDay) || 1)} of each month`
    }
    if (deadlineRecurrence === 'yearly') {
      return `${Number(deadlineYearlyDay) || 1} ${deadlineYearlyMonth}`
    }
    return ''
  }

  function getDeadlineLivePreview() {
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ]
    const now = new Date()
    if (deadlineRecurrence === 'one-time') {
      if (!deadlineOneTimeDate) return 'Select a date'
      const target = new Date(deadlineOneTimeDate + 'T00:00:00')
      const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      return `next due: ${deadlineOneTimeDate} (${diff} days ${diff >= 0 ? 'remaining' : 'overdue'})`
    }
    if (deadlineRecurrence === 'monthly') {
      const day = Math.min(31, Math.max(1, Number(deadlineMonthlyDay) || 1))
      const y = now.getFullYear()
      const m = now.getMonth()
      // Walk forward month by month until finding a month that actually contains `day` (e.g. skip Feb/Apr for day 31)
      let target = null
      for (let offset = 0; offset < 12; offset++) {
        const candMonth = (m + offset) % 12
        const candYear = y + Math.floor((m + offset) / 12)
        const daysInMonth = new Date(candYear, candMonth + 1, 0).getDate()
        if (day <= daysInMonth && (offset > 0 || now.getDate() <= day)) {
          target = new Date(candYear, candMonth, day)
          break
        }
      }
      if (!target) target = new Date(y, m, day)
      const diff = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      const targetStr = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`
      return `next due: ${targetStr} (${diff} days remaining)`
    }
    if (deadlineRecurrence === 'yearly') {
      const mIdx = months.indexOf(deadlineYearlyMonth)
      const day = Math.min(31, Math.max(1, Number(deadlineYearlyDay) || 1))
      let y = now.getFullYear()
      if (now.getMonth() > mIdx || (now.getMonth() === mIdx && now.getDate() > day)) {
        y += 1
      }
      const target = new Date(y, mIdx, day)
      const diff = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      const targetStr = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`
      return `next due: ${targetStr} (${diff} days remaining)`
    }
    return '—'
  }

  // ──────────────────────────── Compliance Handlers ────────────────────────────
  async function createDeadline(event) {
    event.preventDefault()
    setError('')
    setSuccessMsg('')
    const computedDueDate = getCalculatedDeadlineDueDate()
    if (!computedDueDate) {
      setError('Please select or specify a valid due date.')
      return
    }
    try {
      const result = await api('/compliance/deadlines', {
        method: 'POST',
        token,
        body: {
          ...deadlineForm,
          dueDate: computedDueDate,
          reminderDays: [30, 14, 3],
          applicabilityRules: { requiresProfile: true },
        },
      })
      setDeadlines((current) => [result.deadline, ...current])
      setDeadlineForm({ title: '', agency: '', dueDate: '', desc: '', sourceUrl: '', applicability: 'All businesses' })
      setSuccessMsg('Compliance rule registered successfully.')
    } catch (err) {
      setError(err.message)
    }
  }

  async function toggleDeadline(deadline) {
    setError('')
    try {
      const result = await api(`/compliance/deadlines/${deadline._id}`, {
        method: 'PATCH',
        token,
        body: { active: !deadline.active },
      })
      setDeadlines((current) => current.map((item) => (item._id === deadline._id ? result.deadline : item)))
    } catch (err) {
      setError(err.message)
    }
  }

  // ──────────────────────────── Payment & Payout Handlers ────────────────────────────
  async function updatePaymentBooking(id, route, body) {
    setError('')
    setSuccessMsg('')
    try {
      await api(`/mentors/workspace/consultations/${id}/${route}`, { method: 'POST', token, body })
      const refreshed = await api('/mentors/workspace/admin/bookings', { token })
      setPaymentBookings(refreshed.bookings || [])
      setSuccessMsg('Booking workflow record updated successfully.')
    } catch (err) {
      setError(err.message)
    }
  }

  function recordRefund(booking) {
    setRefundModalBooking({ booking, reference: '', isSubmitting: false, error: '' })
  }

  function recordPayout(booking) {
    setPayoutModalBooking({ booking, reference: '', isSubmitting: false, error: '' })
  }

  // Derived metrics & filtered lists
  const pendingMentorsCount = mentors.filter((m) => !m.isVerified && m.status !== 'REJECTED').length
  const reReviewMentorsCount = mentors.filter((m) => m.status === 'RE_REVIEW').length
  const financeActionCount = paymentBookings.filter(
    (b) =>
      b.refundStatus === 'REQUESTED' ||
      b.refundStatus === 'PROCESSING' ||
      (b.status === 'COMPLETED' && b.payoutStatus !== 'PAID') ||
      b.meetingProvisioningStatus === 'FAILED'
  ).length

  const filteredUsers = (users || []).filter((person) => {
    if (roleFilter !== 'all' && person.role !== roleFilter) return false
    if (!userQuery.trim()) return true
    const q = userQuery.toLowerCase()
    return (
      (person.name && person.name.toLowerCase().includes(q)) ||
      (person.email && person.email.toLowerCase().includes(q)) ||
      (person.organization && person.organization.toLowerCase().includes(q))
    )
  })

  const filteredMentors = mentors.filter((m) => {
    if (mentorFilter === 'pending' && (m.isVerified || m.status === 'REJECTED' || m.status === 'RE_REVIEW'))
      return false
    if (mentorFilter === 'rereview' && m.status !== 'RE_REVIEW') return false
    if (mentorFilter === 'verified' && !m.isVerified) return false
    if (mentorFilter === 'rejected' && m.status !== 'REJECTED') return false
    if (mentorSearch.trim()) {
      const q = mentorSearch.toLowerCase()
      const nameMatch = m.name && m.name.toLowerCase().includes(q)
      const domainMatch = m.domain && m.domain.toLowerCase().includes(q)
      const emailMatch = m.user?.email && m.user.email.toLowerCase().includes(q)
      if (!nameMatch && !domainMatch && !emailMatch) return false
    }
    return true
  })

  const filteredMasterTasks = masterTasks.filter((t) => {
    if (taskStageFilter !== 'all' && t.stageNumber !== Number(taskStageFilter)) return false
    if (taskSearch.trim()) {
      const q = taskSearch.toLowerCase()
      const titleMatch = t.title && t.title.toLowerCase().includes(q)
      const idMatch = t.taskId && t.taskId.toLowerCase().includes(q)
      const descMatch = t.description && t.description.toLowerCase().includes(q)
      if (!titleMatch && !idMatch && !descMatch) return false
    }
    return true
  })

  const filteredTickets = tickets.filter((t) => {
    if (ticketStatusFilter !== 'ALL' && t.status !== ticketStatusFilter) return false
    if (ticketCategoryFilter !== 'ALL' && t.category !== ticketCategoryFilter) return false
    if (ticketSearch.trim()) {
      const q = ticketSearch.toLowerCase()
      const subjectMatch = t.subject && t.subject.toLowerCase().includes(q)
      const emailMatch = t.senderEmail && t.senderEmail.toLowerCase().includes(q)
      const nameMatch = t.senderName && t.senderName.toLowerCase().includes(q)
      const msgMatch = t.message && t.message.toLowerCase().includes(q)
      if (!subjectMatch && !emailMatch && !nameMatch && !msgMatch) return false
    }
    return true
  })

  const filteredOutreachEvents = outreachEvents.filter((ev) => {
    if (outreachRegionFilter !== 'ALL' && ev.regionId !== outreachRegionFilter) return false
    if (outreachSearch.trim()) {
      const q = outreachSearch.toLowerCase()
      const titleMatch = ev.title && ev.title.toLowerCase().includes(q)
      const venueMatch = ev.venue && ev.venue.toLowerCase().includes(q)
      const notesMatch = ev.notes && ev.notes.toLowerCase().includes(q)
      if (!titleMatch && !venueMatch && !notesMatch) return false
    }
    return true
  })

  if (loading && !users) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center space-y-3">
        <RefreshCw className="h-6 w-6 animate-spin text-pine dark:text-moss" />
        <p className="text-sm text-ink/60 dark:text-sand/60">
          <UiText text="Loading administration dataset…" />
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Seo
        title="Platform Administration Console | Business Craft Guide"
        description="Administrator management for accounts, mentor applications, compliance rules, and platform metrics."
        path="/app/admin"
        noindex
      />
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 dark:border-white/10 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400">
            <UiText text="Admin panel" />
          </p>
          <h1 className="mt-1 font-serif text-3xl text-pine dark:text-green-100 md:text-4xl">
            <UiText text="Platform Administration" />
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink/70 dark:text-sand/60">
            <UiText text="Manage accounts, review mentor applications, update tasks and deadlines, and record payments." />
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink/60 dark:text-sand/50">
          <Clock size={14} />
          <span><UiText text={"Database seeded:"} /> {seededAt ? new Date(seededAt).toLocaleDateString('en-PK') : <UiText text={"Production live"} />}</span>
        </div>
      </div>

      {/* Global Alerts */}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {successMsg ? <Notice tone="success">{successMsg}</Notice> : null}

      {/* Top Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-2 dark:border-white/10">
        {[
          { id: 'accounts', label: 'User Accounts', icon: Users, badge: users ? users.length : null },
          {
            id: 'mentors',
            label: 'Mentor Approvals',
            icon: Award,
            badge: pendingMentorsCount > 0 ? `${pendingMentorsCount} pending` : null,
            highlight: pendingMentorsCount > 0,
          },
          { id: 'master-tasks', label: 'Roadmap Tasks Engine', icon: ListTodo, badge: masterTasks.length },
          { id: 'compliance', label: 'Compliance Rules', icon: Shield, badge: deadlines.length },
          { id: 'outcomes', label: 'Platform Outcomes', icon: BarChart3 },
          {
            id: 'finance',
            label: 'Refunds & Payouts',
            icon: CreditCard,
            badge: financeActionCount > 0 ? `${financeActionCount} action` : null,
            highlight: financeActionCount > 0,
          },
          {
            id: 'tickets',
            label: 'Support Tickets',
            icon: HelpCircle,
            badge: openTicketsCount > 0 ? `${openTicketsCount} open` : null,
            highlight: openTicketsCount > 0,
          },
          {
            id: 'outreach',
            label: 'Outreach Events',
            icon: Building2,
            badge: outreachEvents ? outreachEvents.length : null,
          },
          { id: 'audit', label: 'Audit Trail', icon: FileText, badge: auditLogs ? auditLogs.length : null },
          {
            id: 'integrations',
            label: 'Integration Status',
            icon: ShieldCheck,
            badge: integrationStatus?.booking?.enabled ? 'LIVE' : 'OFF',
            highlight: !integrationStatus?.booking?.enabled,
          },
        ].map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold uppercase tracking-wider transition ${
                isActive
                  ? 'bg-pine text-sand shadow-sm dark:bg-moss dark:text-pine'
                  : 'text-ink/70 hover:bg-sand/70 dark:text-sand/70 dark:hover:bg-white/10'
              }`}
            >
              <Icon size={15} />
              <span><UiText text={tab.label} /></span>
              {tab.badge ? (
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    tab.highlight
                      ? 'bg-rust text-white'
                      : isActive
                        ? 'bg-sand/20 text-sand dark:bg-pine/20 dark:text-pine'
                        : 'bg-ink/10 text-ink/70 dark:bg-white/10 dark:text-sand/70'
                  }`}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 1: USER ACCOUNTS */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-serif text-2xl text-pine dark:text-sand">
                <UiText text="Registered Accounts" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Filter by current role. Last sign-in shows the role used at that time, including initial registration. Background activity does not count as a sign-in."} /> </p>
            </div>
            <div className="relative w-full max-w-xs">
              <Search size={14} className="absolute left-3 top-3 text-ink/40 dark:text-sand/40" />
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                aria-label={translateStaticUi("Search accounts")}
                placeholder={translateStaticUi("Search by name, email, org…")}
                className={`${inputClass} pl-9 text-xs`}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2" aria-label={translateStaticUi("Filter accounts by role")} role="group">
            {Object.entries({ all: 'All', ...ROLE_LABELS }).map(([key, label]) => (
              <Button
                key={key}
                size="sm"
                variant={key === roleFilter ? 'primary' : 'ghost'}
                aria-pressed={key === roleFilter}
                onClick={() => setRoleFilter(key)}
              >
                {label} ({(users || []).filter((u) => key === 'all' || u.role === key).length})
              </Button>
            ))}
            <Button variant="secondary" size="sm" disabled={refreshingUsers} onClick={refreshUsers}>
              <RefreshCw size={14} />
              <UiText text="Refresh accounts" />
            </Button>
          </div>
          <p className="text-xs text-ink/80 dark:text-sand/80"> <UiText text={"Use Mentor Approvals to grant or revoke mentor access. Older accounts may have no recorded login."} /> </p>
          <Panel className="overflow-x-auto p-2">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="text-left text-xs uppercase tracking-[0.12em] text-ink/45 dark:text-sand/40">
                <tr>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Name & Organization" />
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Email" />
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Region" />
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Last sign-in · PKT" />
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Current role" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((person) => (
                  <tr key={person.id} className="border-t border-line dark:border-white/10">
                    <td className="px-3 py-3">
                      <div className="font-medium text-ink dark:text-sand">{person.name}</div>
                      <div className="text-xs text-ink/45 dark:text-sand/40">
                        {person.organization || 'Independent'}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-ink/80 dark:text-sand/70">{person.email}</td>
                    <td className="px-3 py-3 text-ink/70 dark:text-sand/70">{person.region?.name || 'Pakistan'}</td>
                    <td className="px-3 py-3 text-xs">
                      {person.lastLoginAt ? (
                        <>
                          <time dateTime={person.lastLoginAt}>
                            {new Date(person.lastLoginAt).toLocaleString('en-PK', {
                              timeZone: 'Asia/Karachi',
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </time>
                          <span className="block mt-1 font-medium">
                            {ROLE_LABELS[person.lastLoginRole] || 'Role not recorded'}
                          </span>
                        </>
                      ) : (
                        <UiText text={"Not recorded"} />
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={'Current role for ' + person.email}
                        disabled={currentUser.id === person.id}
                        className={`${inputClass} max-w-[200px] text-xs font-medium`}
                        value={person.role}
                        onChange={(event) => changeRole(person.id, event.target.value)}
                      >
                        {Object.entries(ROLE_LABELS)
                          .filter(([key]) => key !== 'mentor' || person.role === 'mentor')
                          .map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                      </select>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-ink/50 dark:text-sand/50">
                      <UiText text="No matching user accounts found." />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Panel>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: MENTOR APPROVALS & DIRECTORY */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'mentors' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="font-serif text-2xl text-pine dark:text-sand">
                <UiText text="Mentor Approvals & Governance" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Review advisor applications. Verified mentors appear in the public booking directory and are enabled to host paid consultations."} /> </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full border border-line bg-paper p-1 dark:border-white/10 dark:bg-white/5">
                {[
                  { id: 'pending', label: 'Pending Review', count: pendingMentorsCount },
                  { id: 'rereview', label: 'Re-Review Needed', count: reReviewMentorsCount },
                  { id: 'verified', label: 'Verified', count: mentors.filter((m) => m.isVerified).length },
                  { id: 'rejected', label: 'Rejected', count: mentors.filter((m) => m.status === 'REJECTED').length },
                  { id: 'all', label: 'All Profiles', count: mentors.length },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setMentorFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      mentorFilter === f.id
                        ? 'bg-pine text-sand dark:bg-moss dark:text-pine'
                        : 'text-ink/60 hover:text-ink dark:text-sand/60 dark:hover:text-sand'
                    }`}
                  >
                    <UiText text={f.label} /> ({f.count})
                  </button>
                ))}
              </div>
              <div className="relative w-48">
                <Search size={14} className="absolute left-3 top-2.5 text-ink/40 dark:text-sand/40" />
                <input
                  type="text"
                  value={mentorSearch}
                  onChange={(e) => setMentorSearch(e.target.value)}
                  placeholder={translateStaticUi("Search mentors…")}
                  className={`${inputClass} py-1.5 pl-8 text-xs`}
                />
              </div>
            </div>
          </div>

          {filteredMentors.length === 0 ? (
            <Panel className="p-8 text-center">
              <Award className="mx-auto h-10 w-10 text-ink/30 dark:text-sand/30" />
              <p className="mt-3 text-sm font-medium text-ink dark:text-sand">
                {mentorFilter === 'pending'
                  ? <UiText text={"No mentor applications pending approval."} />
                  : <UiText text={"No mentor profiles match the selected filter."} />}
              </p>
              <p className="mt-1 text-xs text-ink/50 dark:text-sand/50"> <UiText text={"When candidates submit onboarding at"} />{' '}
                <code className="rounded bg-sand/60 px-1 py-0.5 dark:bg-white/10">/app/mentors/onboard</code><UiText text={", their profiles appear here for admin sign-off."} /> </p>
            </Panel>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredMentors.map((mentor) => {
                const isPending = !mentor.isVerified
                return (
                  <Panel
                    key={mentor._id}
                    className={`flex flex-col justify-between p-5 transition ${
                      isPending
                        ? 'border-brass/50 bg-brass/5 dark:border-yellow-500/30 dark:bg-yellow-950/10'
                        : 'border-line dark:border-white/10'
                    }`}
                  >
                    <div>
                      {/* Top Header Card */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-serif text-lg font-medium text-pine dark:text-sand">{mentor.name}</h3>
                            {mentor.isVerified ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-moss/15 px-2 py-0.5 text-[11px] font-semibold text-moss dark:bg-moss/20 dark:text-green-300">
                                <CheckCircle size={11} />
                                <UiText text="Verified & Active" />
                              </span>
                            ) : mentor.status === 'RE_REVIEW' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-brass/25 px-2 py-0.5 text-[11px] font-semibold text-brass-ink dark:bg-yellow-500/20 dark:text-yellow-300">
                                <AlertCircle size={11} />
                                <UiText text="Re-Review Required" />
                              </span>
                            ) : mentor.status === 'REJECTED' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rust/15 px-2 py-0.5 text-[11px] font-semibold text-rust dark:bg-red-500/20 dark:text-red-300">
                                <AlertCircle size={11} />
                                <UiText text="Application Rejected" />
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-sand/60 px-2 py-0.5 text-[11px] font-semibold text-ink/75 dark:bg-white/10 dark:text-sand/75">
                                <AlertCircle size={11} />
                                <UiText text="Pending Initial Review" />
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-ink/75 dark:text-sand/80">{mentor.title}</p>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-brass-ink dark:text-yellow-400">
                            {mentor.domain}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="font-serif text-base font-semibold text-pine dark:text-moss">
                            {formatPKR(mentor.hourlyRate || 0)}
                          </div>
                          <div className="text-[10px] text-ink/50 dark:text-sand/50"><UiText text={"per consultation hr"} /></div>
                        </div>
                      </div>

                      {/* Bio */}
                      <p className="mt-3 text-xs leading-relaxed text-ink/70 dark:text-sand/70">{mentor.bio}</p>

                      {/* Expertise Tags */}
                      {mentor.expertiseTags && mentor.expertiseTags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1">
                          {mentor.expertiseTags.map((tag, idx) => (
                            <span
                              key={idx}
                              className="rounded-md bg-sand/60 px-2 py-0.5 text-[10px] font-medium text-ink/75 dark:bg-white/10 dark:text-sand/75"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* User & Experience Metadata */}
                      <div className="mt-3 space-y-1 rounded-2xl bg-paper/60 p-2.5 text-[11px] text-ink/65 dark:bg-white/5 dark:text-sand/65">
                        <div className="flex justify-between">
                          <span className="font-medium text-ink/50 dark:text-sand/50">
                            <UiText text="Associated User:" />
                          </span>
                          <span className="font-mono">{mentor.user?.email || 'System Seed'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="font-medium text-ink/50 dark:text-sand/50">
                            <UiText text="Experience & Location:" />
                          </span>
                          <span>
                            {mentor.experience || '5+ years'} · {mentor.location || 'Remote'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="font-medium text-ink/50 dark:text-sand/50">
                            <UiText text="Weekly Availability:" />
                          </span>
                          <span>
                            {mentor.availability?.length || 0}
                            <UiText text="slots configured" />
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Rejection notice if present */}
                    {mentor.status === 'REJECTED' && mentor.rejectionReason && (
                      <div className="mt-3 rounded-xl border border-rust/30 bg-rust/5 p-2 text-xs text-rust dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                        <span className="font-bold uppercase tracking-wider text-[10px]">
                          <UiText text="Rejection Reason:" />
                        </span>{' '}
                        {mentor.rejectionReason}
                      </div>
                    )}

                    {/* Actions Bar */}
                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-line/60 pt-3 dark:border-white/10">
                      {!mentor.isVerified ? (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => approveMentor(mentor._id)}
                            className="text-xs"
                          >
                            <Check size={14} />
                            <UiText text="Approve & Verify" />
                          </Button>
                          {mentor.status !== 'REJECTED' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setRejectingMentorModal({
                                  mentorId: mentor._id,
                                  mentorName: mentor.name,
                                  reason: '',
                                  isSubmitting: false,
                                  error: '',
                                })
                              }
                              className="text-xs text-rust hover:bg-rust/10 dark:text-red-400"
                            >
                              <UiText text="Reject Application" />
                            </Button>
                          )}
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setRejectingMentorModal({
                              mentorId: mentor._id,
                              mentorName: mentor.name,
                              reason: '',
                              isSubmitting: false,
                              error: '',
                            })
                          }
                          className="text-xs text-rust hover:bg-rust/10 dark:text-red-400"
                        >
                          <UiText text="Revoke Verification" />
                        </Button>
                      )}
                    </div>
                  </Panel>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 3: ROADMAP MASTER TASKS ENGINE */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'master-tasks' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="font-serif text-2xl text-pine dark:text-sand">
                <UiText text="Roadmap Master Tasks Engine" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Manage institutional tasks powering the 4-stage founder engine. Stage gating strictly enforces that Stage N+1 unlocks only after 80% completion of Mandatory tasks in Stage N."} /> </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="primary" onClick={openNewTaskModal} className="text-xs">
                <Plus size={14} />
                <UiText text="Add Master Task" />
              </Button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand/40 p-3 dark:bg-white/5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/50">
                <UiText text="Filter Stage:" />
              </span>
              {[
                { id: 'all', label: 'All Stages' },
                { id: '1', label: 'Stage 1: Validation' },
                { id: '2', label: 'Stage 2: Legal & Tax' },
                { id: '3', label: 'Stage 3: Financial Setup' },
                { id: '4', label: 'Stage 4: Go-To-Market' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setTaskStageFilter(s.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    taskStageFilter === s.id
                      ? 'bg-pine text-sand dark:bg-moss dark:text-pine'
                      : 'bg-paper text-ink/70 hover:bg-sand dark:bg-white/10 dark:text-sand/70'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="relative w-full max-w-xs">
              <Search size={14} className="absolute left-3 top-2.5 text-ink/40 dark:text-sand/40" />
              <input
                type="text"
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
                placeholder={translateStaticUi("Search by title, ID, or description…")}
                className={`${inputClass} py-1.5 pl-8 text-xs`}
              />
            </div>
          </div>

          {/* Task List Table / Cards */}
          <Panel className="overflow-x-auto p-2">
            <table className="w-full min-w-[840px] text-sm">
              <thead className="text-left text-xs uppercase tracking-[0.12em] text-ink/45 dark:text-sand/40">
                <tr>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Stage & Order" />
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Task Identifier & Title" />
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <UiText text="Classification" />
                  </th>
                  <th className="px-3 py-3 font-medium"><UiText text={"Sprint Micro-Form"} /></th>
                  <th className="px-3 py-3 text-right font-medium">
                    <UiText text="Actions" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line dark:divide-white/10">
                {filteredMasterTasks.map((task) => (
                  <tr key={task._id} className="hover:bg-sand/20 dark:hover:bg-white/5">
                    <td className="px-3 py-3 align-top">
                      <span className="inline-block rounded-md bg-sand px-2 py-0.5 text-xs font-semibold text-pine dark:bg-white/10 dark:text-moss">
                        <UiText text="Stage" />
                        {task.stageNumber}
                      </span>
                      <div className="mt-1 text-[11px] text-ink/45 dark:text-sand/40">
                        <UiText text="Order #" />
                        {task.order ?? 0}
                      </div>
                    </td>

                    <td className="px-3 py-3 align-top max-w-md">
                      <div className="font-mono text-[11px] text-ink/50 dark:text-sand/45">{task.taskId}</div>
                      <div className="font-medium text-ink dark:text-sand">{task.title}</div>
                      <p className="mt-1 line-clamp-2 text-xs text-ink/65 dark:text-sand/65">{task.description}</p>
                      {task.tooltip && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] italic text-brass-ink dark:text-yellow-400">
                          <HelpCircle size={11} /> {task.tooltip}
                        </p>
                      )}
                    </td>

                    <td className="px-3 py-3 align-top">
                      <button
                        onClick={() => toggleTaskMandatory(task)}
                        title="Click to toggle mandatory status"
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          task.isMandatory !== false
                            ? 'bg-moss/15 text-moss hover:bg-moss/25 dark:bg-moss/20 dark:text-green-300'
                            : 'bg-ink/10 text-ink/60 hover:bg-ink/20 dark:bg-white/10 dark:text-sand/60'
                        }`}
                      >
                        {task.isMandatory !== false ? (
                          <>
                            <Check size={12} />
                            <UiText text="Mandatory (80% Gate)" />
                          </>
                        ) : (
                          <>
                            <UiText text="Optional Sprint Card" />
                          </>
                        )}
                      </button>
                    </td>

                    <td className="px-3 py-3 align-top">
                      <div className="text-xs text-ink/80 dark:text-sand/80">
                        {task.sprintQuestions?.length || 0} <UiText text={"question(s)"} /> </div>
                      {task.sprintQuestions && task.sprintQuestions.length > 0 && (
                        <div className="mt-1 text-[11px] text-ink/50 dark:text-sand/50">
                          {task.sprintQuestions[0].question.slice(0, 45)}…
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 align-top text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditTaskModal(task)}
                          className="px-2.5 py-1 text-xs"
                        >
                          <Edit3 size={13} />
                          <UiText text="Edit" />
                        </Button>
                        <button
                          onClick={() => deleteMasterTask(task)}
                          className="rounded-full p-1.5 text-rust hover:bg-rust/10 dark:text-red-400 dark:hover:bg-red-950/30"
                          title="Delete master task"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredMasterTasks.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-ink/50 dark:text-sand/50">
                      <UiText text="No master tasks found matching criteria." />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Panel>

          {/* Master Task Create / Edit Modal */}
          {editingTask && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm">
              <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-paper p-6 shadow-2xl dark:border-white/15 dark:bg-[#111b14]">
                <div className="flex items-center justify-between border-b border-line pb-3 dark:border-white/10">
                  <div>
                    <h3 className="font-serif text-xl font-medium text-pine dark:text-sand">
                      {editingTask === 'new' ? <UiText text={"Create New Master Task"} /> : `Edit Master Task: ${taskFormData.title}`}
                    </h3>
                    <p className="text-xs text-ink/60 dark:text-sand/60">
                      <UiText text="Configure stage sequence, institutional instructions, and sprint card questions." />
                    </p>
                  </div>
                  <button
                    onClick={closeTaskModal}
                    className="rounded-full p-1.5 text-ink/60 hover:bg-sand dark:text-sand/60 dark:hover:bg-white/10"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={saveMasterTask} className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Target Stage">
                      <select
                        className={inputClass}
                        value={taskFormData.stageNumber}
                        onChange={(e) => handleStageChange(e.target.value)}
                        required
                      >
                        {STAGE_CONFIG.map((s) => (
                          <option key={s.id} value={s.id}>
                            <UiText text="Stage" /> {s.id}: <UiText text={s.name} />
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Task Unique ID" hint="Permanent slug (e.g. stage1-problem-interviews)">
                      <input
                        type="text"
                        className={inputClass}
                        value={taskFormData.taskId}
                        onChange={(e) => setTaskFormData((prev) => ({ ...prev, taskId: e.target.value }))}
                        placeholder={translateStaticUi("e.g. val-market-validation")}
                        required
                        disabled={editingTask !== 'new'}
                      />
                    </Field>
                  </div>

                  <Field label="Task Title">
                    <input
                      type="text"
                      className={inputClass}
                      value={taskFormData.title}
                      onChange={(e) => setTaskFormData((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder={translateStaticUi("e.g. Conduct 15 Customer Problem Discovery Interviews")}
                      required
                    />
                  </Field>

                  <Field label="Institutional Description & Deliverables">
                    <textarea
                      rows={3}
                      className={inputClass}
                      value={taskFormData.description}
                      onChange={(e) => setTaskFormData((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder={translateStaticUi("Specify the exact actionable outcome required from the founder...")}
                      required
                    />
                  </Field>

                  <Field
                    label="Guidance Tooltip (Optional)"
                    hint="Institutional tip or regulatory caveat displayed on hover"
                  >
                    <input
                      type="text"
                      className={inputClass}
                      value={taskFormData.tooltip}
                      onChange={(e) => setTaskFormData((prev) => ({ ...prev, tooltip: e.target.value }))}
                      placeholder={translateStaticUi("e.g. Rule 14 SECP Companies Act 2017 applies.")}
                    />
                  </Field>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Stage Gating Status">
                      <label className="mt-2 flex items-center gap-2 text-xs font-medium text-ink dark:text-sand">
                        <input
                          type="checkbox"
                          checked={taskFormData.isMandatory}
                          onChange={(e) => setTaskFormData((prev) => ({ ...prev, isMandatory: e.target.checked }))}
                          className="h-4 w-4 rounded border-line text-pine focus:ring-pine dark:border-white/20"
                        />
                        <span><UiText text={"Mandatory task (Counts toward 80% Stage Gate unlock)"} /></span>
                      </label>
                    </Field>

                    <Field label="Display Order Index" hint="Lower numbers render first">
                      <input
                        type="number"
                        min={0}
                        className={inputClass}
                        value={taskFormData.order}
                        onChange={(e) => setTaskFormData((prev) => ({ ...prev, order: e.target.value }))}
                      />
                    </Field>
                  </div>

                  {/* Dynamic Sprint Micro-Form Questions Builder */}
                  <div className="rounded-2xl border border-line p-4 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-pine dark:text-sand">
                          <UiText text="Sprint Micro-Form Questions" />
                        </div>
                        <p className="text-[11px] text-ink/60 dark:text-sand/50">
                          <UiText text="Structured inputs the founder fills in when completing this sprint card." />
                        </p>
                      </div>
                      <Button type="button" size="sm" variant="ghost" onClick={addQuestionRow} className="text-xs">
                        <Plus size={12} />
                        <UiText text="Add Field" />
                      </Button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {taskFormData.sprintQuestions.map((q, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={q.question}
                            onChange={(e) => updateQuestionRow(idx, 'question', e.target.value)}
                            placeholder={`Question #${idx + 1} (e.g. Total interviews conducted)`}
                            className={`${inputClass} text-xs`}
                          />
                          <input
                            type="text"
                            value={q.placeholder}
                            onChange={(e) => updateQuestionRow(idx, 'placeholder', e.target.value)}
                            placeholder="Placeholder text (e.g. 15 interviews)"
                            className={`${inputClass} text-xs`}
                          />
                          <button
                            type="button"
                            onClick={() => removeQuestionRow(idx)}
                            className="rounded-full p-2 text-rust hover:bg-rust/10 dark:text-red-400"
                            title="Remove question"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3">
                    <Button type="button" variant="ghost" onClick={closeTaskModal}>
                      <UiText text="Cancel" />
                    </Button>
                    <Button type="submit" disabled={savingTask}>
                      {savingTask ? <UiText text={"Saving…"} /> : editingTask === 'new' ? 'Create Master Task' : 'Save Changes'}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 4: COMPLIANCE RULES */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'compliance' &&
        (() => {
          const inspectedDeadlines = deadlines.map((d) => ({
            ...d,
            audit: inspectComplianceDeadline(d),
          }))
          const visibleDeadlines = inspectedDeadlines.filter((d) => d.audit.isVisible)
          const hiddenDeadlines = inspectedDeadlines.filter((d) => !d.audit.isVisible)

          return (
            <section className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl text-pine dark:text-sand">
                  <UiText text="Compliance Radar Rules" />
                </h2>
                <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Only active rules with an official source URL, valid due date, and verified review timestamp are visible to founders and monitored by the compliance worker."} /> </p>
              </div>

              {/* Compliance Audit Metrics */}
              <div className="grid gap-3 sm:grid-cols-3">
                <Panel className="p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/45">
                    <UiText text="Total Deadlines" />
                  </div>
                  <div className="mt-1 font-serif text-2xl text-pine dark:text-sand">{deadlines.length}</div>
                  <div className="mt-0.5 text-xs text-ink/50 dark:text-sand/50">
                    <UiText text="Configured statutory rules" />
                  </div>
                </Panel>
                <Panel className="p-4 border-l-4 border-l-emerald-600 dark:border-l-emerald-500">
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400"> <UiText text={"Active for Founders"} /> </div>
                  <div className="mt-1 font-serif text-2xl text-emerald-800 dark:text-emerald-400">
                    {visibleDeadlines.length}
                  </div>
                  <div className="mt-0.5 text-xs text-ink/50 dark:text-sand/50">
                    <UiText text="Verified source, valid date & active" />
                  </div>
                </Panel>
                <Panel className="p-4 border-l-4 border-l-amber-500 dark:border-l-amber-400">
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-400"> <UiText text={"Hidden from Founders"} /> </div>
                  <div className="mt-1 font-serif text-2xl text-amber-800 dark:text-amber-400">
                    {hiddenDeadlines.length}
                  </div>
                  <div className="mt-0.5 text-xs text-ink/50 dark:text-sand/50">
                    <UiText text="Missing source, due date, or review" />
                  </div>
                </Panel>
              </div>

              {/* Hidden Deadlines Checklist */}
              <Panel className="p-5">
                <div className="flex items-center justify-between gap-2 border-b border-line pb-3 dark:border-white/10">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-pine dark:text-sand">
                      <UiText text="Hidden Deadlines Checklist" />
                    </h3>
                    <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Audit of statutory deadlines withheld from founders until required verification standards are satisfied."} /> </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                    {hiddenDeadlines.length}
                    <UiText text="Hidden" />
                  </span>
                </div>

                {hiddenDeadlines.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <CheckCircle className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                    <p className="mt-3 text-sm font-medium text-ink dark:text-sand">
                      <UiText text="All compliance rules are verified and active" />
                    </p>
                    <p className="mt-1 max-w-md text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Every statutory deadline has a valid HTTPS source URL, parseable due date, and verified review timestamp. None are currently hidden from founders."} /> </p>
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-line dark:divide-white/10">
                    {hiddenDeadlines.map((item) => (
                      <div key={item._id} className="py-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="font-medium text-ink dark:text-sand">
                              {item.title}{' '}
                              <span className="text-xs text-ink/50 dark:text-sand/50">· {item.agency}</span>
                            </div>
                            <div className="text-xs text-ink/60 dark:text-sand/60">
                              <UiText text="Due date:" />{' '}
                              <span className="font-mono text-ink/80 dark:text-sand/80">
                                {item.dueDate || 'Missing'}
                              </span>
                            </div>
                            {item.desc && (
                              <p className="text-xs text-ink/50 dark:text-sand/50 line-clamp-1">{item.desc}</p>
                            )}
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.audit.issues.map((issue) => (
                                <span
                                  key={issue}
                                  className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-800/40 dark:text-amber-300"
                                >
                                  <AlertTriangle size={10} />
                                  {issue}
                                </span>
                              ))}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant={item.active ? 'ghost' : 'secondary'}
                            disabled={!item.active && (!item.sourceUrl || !item.reviewedAt)}
                            onClick={() => toggleDeadline(item)}
                          >
                            {item.active ? <UiText text={"Pause Rule"} /> : <UiText text={"Activate Rule"} />}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              {/* Register New Reviewed Deadline */}
              <Panel className="p-5">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-pine dark:text-sand">
                  <UiText text="Register New Reviewed Deadline" />
                </h3>
                <form onSubmit={createDeadline} className="grid gap-3 md:grid-cols-2">
                  <Field label="Deadline title">
                    <input
                      className={inputClass}
                      value={deadlineForm.title}
                      onChange={(event) => setDeadlineForm((current) => ({ ...current, title: event.target.value }))}
                      placeholder="e.g. Annual SECP Filing"
                      required
                    />
                  </Field>
                  <Field label="Agency (SECP, FBR, PRA, SRB)">
                    <input
                      className={inputClass}
                      value={deadlineForm.agency}
                      onChange={(event) => setDeadlineForm((current) => ({ ...current, agency: event.target.value }))}
                      placeholder="e.g. SECP"
                      required
                    />
                  </Field>

                  {/* Recurrence Selector and Date Picker */}
                  <Field label="Recurrence Schedule">
                    <select
                      className={inputClass}
                      value={deadlineRecurrence}
                      onChange={(e) => setDeadlineRecurrence(e.target.value)}
                    >
                      <option value="monthly"><UiText text={"Monthly Recurring (e.g. 15th of each month)"} /></option>
                      <option value="yearly"><UiText text={"Yearly Recurring (e.g. 30 September)"} /></option>
                      <option value="one-time"><UiText text={"One-time Specific Date"} /></option>
                    </select>
                  </Field>

                  {deadlineRecurrence === 'one-time' && (
                    <Field label="Due Date Picker">
                      <input
                        type="date"
                        className={inputClass}
                        value={deadlineOneTimeDate}
                        onChange={(e) => setDeadlineOneTimeDate(e.target.value)}
                        required
                      />
                    </Field>
                  )}

                  {deadlineRecurrence === 'monthly' && (
                    <Field label="Day of Each Month (1–31)">
                      <input
                        type="number"
                        min={1}
                        max={31}
                        className={inputClass}
                        value={deadlineMonthlyDay}
                        onChange={(e) => setDeadlineMonthlyDay(e.target.value)}
                        required
                      />
                    </Field>
                  )}

                  {deadlineRecurrence === 'yearly' && (
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="Month">
                        <select
                          className={inputClass}
                          value={deadlineYearlyMonth}
                          onChange={(e) => setDeadlineYearlyMonth(e.target.value)}
                        >
                          {[
                            'January',
                            'February',
                            'March',
                            'April',
                            'May',
                            'June',
                            'July',
                            'August',
                            'September',
                            'October',
                            'November',
                            'December',
                          ].map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Day (1–31)">
                        <input
                          type="number"
                          min={1}
                          max={31}
                          className={inputClass}
                          value={deadlineYearlyDay}
                          onChange={(e) => setDeadlineYearlyDay(e.target.value)}
                          required
                        />
                      </Field>
                    </div>
                  )}

                  {/* Live Preview Display */}
                  <div className="md:col-span-2 rounded-lg border border-line bg-paper/60 px-4 py-2.5 dark:border-white/10 dark:bg-white/5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink/70 dark:text-sand/70"> <UiText text={"Rule String:"} />{' '}
                        <span className="font-mono text-pine dark:text-moss">
                          {getCalculatedDeadlineDueDate() || '—'}
                        </span>
                      </span>
                      <span className="font-semibold text-pine dark:text-green-300">{getDeadlineLivePreview()}</span>
                    </div>
                  </div>

                  <Field label="Official HTTPS source URL">
                    <input
                      className={inputClass}
                      value={deadlineForm.sourceUrl}
                      onChange={(event) =>
                        setDeadlineForm((current) => ({ ...current, sourceUrl: event.target.value }))
                      }
                      placeholder="https://..."
                      required
                    />
                  </Field>
                  <Field label="Who it applies to">
                    <input
                      className={inputClass}
                      value={deadlineForm.applicability}
                      onChange={(event) =>
                        setDeadlineForm((current) => ({ ...current, applicability: event.target.value }))
                      }
                      placeholder="All businesses, or specific sectors"
                      required
                    />
                  </Field>
                  <div className="md:col-span-2">
                    <Field label="Description">
                      <textarea
                        className={inputClass}
                        value={deadlineForm.desc}
                        onChange={(event) => setDeadlineForm((current) => ({ ...current, desc: event.target.value }))}
                        required
                        rows={2}
                      />
                    </Field>
                  </div>
                  <div className="md:col-span-2">
                    <Button type="submit">
                      <UiText text="Add Reviewed Deadline" />
                    </Button>
                  </div>
                </form>
              </Panel>

              {/* All Configured Deadlines */}
              <Panel className="p-5">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-pine dark:text-sand"> <UiText text={"All Configured Compliance Rules ("} />{deadlines.length})
                </h3>
                <div className="divide-y divide-line dark:divide-white/10">
                  {deadlines.map((deadline) => {
                    const audit = inspectComplianceDeadline(deadline)
                    return (
                      <div key={deadline._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-ink dark:text-sand">{deadline.title}</span>
                            <span className="text-xs text-ink/50 dark:text-sand/50">· {deadline.agency}</span>
                            {audit.isVisible ? (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                                <CheckCircle size={10} /> <UiText text={"Active for Founders"} /> </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                <EyeOff size={10} /> <UiText text={"Hidden from Founders"} /> </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-ink/60 dark:text-sand/60">
                            <span>
                              <UiText text="Due:" />
                              <span className="font-mono">{deadline.dueDate}</span>
                            </span>
                            {deadline.sourceUrl ? (
                              <a
                                className="inline-flex items-center gap-1 text-pine underline dark:text-moss"
                                href={deadline.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalLink size={11} />
                                <UiText text="Official source" />
                              </a>
                            ) : (
                              <span className="text-amber-700 dark:text-amber-400">
                                <UiText text="No source URL" />
                              </span>
                            )}
                            <span>
                              <UiText text="Reviewed" />{' '}
                              {deadline.reviewedAt ? new Date(deadline.reviewedAt).toLocaleDateString() : <UiText text={"never"} />}
                            </span>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant={deadline.active ? 'ghost' : 'primary'}
                          disabled={!deadline.active && (!deadline.sourceUrl || !deadline.reviewedAt)}
                          onClick={() => toggleDeadline(deadline)}
                        >
                          {deadline.active ? <UiText text={"Pause Rule"} /> : <UiText text={"Activate Rule"} />}
                        </Button>
                      </div>
                    )
                  })}
                  {deadlines.length === 0 ? (
                    <p className="py-6 text-center text-sm text-ink/50 dark:text-sand/50">
                      <UiText text="No rules configured. Seeded rules remain inactive until verified against official sources." />
                    </p>
                  ) : null}
                </div>
              </Panel>
            </section>
          )
        })()}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 5: PLATFORM OUTCOMES & METRICS */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'outcomes' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl text-pine dark:text-sand">
              <UiText text="Measured Platform Outcomes" />
            </h2>
            <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Live database counts as of"} /> {outcomes ? new Date(outcomes.asOf).toLocaleString() : <UiText text={"now"} />}<UiText text={". Cohort definitions and sample sizes are calculated dynamically without mock interpolation."} /> </p>
          </div>

          {outcomes ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['Registered Accounts', outcomes.registeredAccounts, 'non-admin accounts'],
                  ['Roadmap Profiles', outcomes.roadmapProfiles, 'saved intake profiles'],
                  [
                    'Time to Intake',
                    outcomes.averageHoursToIntake === null ? '—' : `${outcomes.averageHoursToIntake}h`,
                    `sample n=${outcomes.onboardingSampleSize}`,
                  ],
                  [
                    '90-Day Retention',
                    outcomes.ninetyDayRetentionPercent === null ? '—' : `${outcomes.ninetyDayRetentionPercent}%`,
                    `${outcomes.activeNinetyDayAccounts}/${outcomes.retentionCohortSize} active in last 30d`,
                  ],
                  [
                    'Paid Sessions',
                    outcomes.providerConfirmedBookings,
                    `${outcomes.bookingPaymentRatePercent ?? '—'}% of ${outcomes.totalBookings} bookings`,
                  ],
                  ['Completed Sessions', outcomes.completedPaidSessions, 'paid consultations completed'],
                  ['Refunded Sessions', outcomes.refundedBookings, 'provider-refunded sessions'],
                  ['Mentor Payouts', outcomes.mentorPayoutsRecorded, 'externally recorded and verified'],
                ].map(([label, value, detail]) => (
                  <Panel key={label} className="p-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/45">
                      {label}
                    </div>
                    <div className="mt-2 font-serif text-2xl text-pine dark:text-moss">{value}</div>
                    <div className="mt-1 text-xs text-ink/55 dark:text-sand/50">{detail}</div>
                  </Panel>
                ))}
              </div>
              <Panel className="p-4 text-xs leading-relaxed text-ink/60 dark:text-sand/55">
                {Object.values(outcomes.definitions).join(' ')}
              </Panel>
            </>
          ) : null}
        </section>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 6: REFUNDS & MENTOR PAYOUTS */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'finance' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl text-pine dark:text-sand">
              <UiText text="Session Refunds & Mentor Payouts" />
            </h2>
            <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Perform refunds and transfers in your merchant/bank portal first, then record the provider reference here. This panel maintains operational audit logs for dispute resolution."} /> </p>
          </div>

          <Panel className="divide-y divide-line p-4 dark:divide-white/10">
            {paymentBookings
              .filter(
                (booking) =>
                  booking.refundStatus === 'REQUESTED' ||
                  booking.refundStatus === 'PROCESSING' ||
                  (booking.status === 'COMPLETED' && booking.payoutStatus !== 'PAID') ||
                  booking.meetingProvisioningStatus === 'FAILED'
              )
              .map((booking) => (
                <div key={booking._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-[220px]">
                    <div className="font-medium text-ink dark:text-sand">
                      {booking.mentor?.name || 'Mentor'} · {booking.founder?.name || 'Founder'}
                    </div>
                    <div className="text-xs text-ink/55 dark:text-sand/50">
                      {new Date(booking.scheduledStartUtc).toLocaleString()} · {booking.paymentStatus} ·{' '}
                      {formatPKR(booking.amountPaid || 0)}
                    </div>
                    {booking.refundStatus !== 'NOT_REQUESTED' ? (
                      <div className="text-xs font-medium text-rust dark:text-red-400">
                        <UiText text="Refund:" />
                        {booking.refundStatus} {booking.refundReason ? `· ${booking.refundReason}` : ''}
                      </div>
                    ) : null}
                    {booking.payoutStatus !== 'NOT_DUE' ? (
                      <div className="text-xs text-ink/55 dark:text-sand/50">
                        <UiText text="Mentor payout:" />
                        {booking.payoutStatus} · {formatPKR(booking.mentorPayoutAmount || 0)}
                      </div>
                    ) : null}
                    {booking.meetingProvisioningStatus === 'FAILED' ? (
                      <div className="text-xs font-medium text-rust dark:text-red-400"><UiText text={"Zoom room setup failed."} /></div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {['REQUESTED', 'PROCESSING'].includes(booking.refundStatus) ? (
                      <>
                        {booking.refundStatus === 'REQUESTED' ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => updatePaymentBooking(booking._id, 'refund', { action: 'PROCESSING' })}
                          >
                            <UiText text="Mark Processing" />
                          </Button>
                        ) : null}
                        <Button size="sm" variant="danger" onClick={() => recordRefund(booking)}>
                          <UiText text="Record Refund" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updatePaymentBooking(booking._id, 'refund', { action: 'REJECTED' })}
                        >
                          <UiText text="Reject Refund" />
                        </Button>
                      </>
                    ) : null}
                    {booking.status === 'COMPLETED' &&
                    booking.paymentStatus === 'CONFIRMED' &&
                    booking.payoutStatus !== 'PAID' ? (
                      <Button size="sm" onClick={() => recordPayout(booking)}> <UiText text={"Record Mentor Payout"} /> </Button>
                    ) : null}
                    {booking.meetingProvisioningStatus === 'FAILED' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => updatePaymentBooking(booking._id, 'meeting/retry', {})}
                      >
                        <Video size={13} /> <UiText text={"Retry Zoom Setup"} /> </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            {paymentBookings.every(
              (booking) =>
                !['REQUESTED', 'PROCESSING'].includes(booking.refundStatus) &&
                !(booking.status === 'COMPLETED' && booking.payoutStatus !== 'PAID') &&
                booking.meetingProvisioningStatus !== 'FAILED'
            ) ? (
              <p className="py-3 text-sm text-ink/50 dark:text-sand/50">
                <UiText text="No refunds or payouts currently require administrator action." />
              </p>
            ) : null}
          </Panel>

          {/* Dedicated Mentor Payout Ledger Table */}
          <div className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-pine dark:text-sand">
                  <UiText text="Completed Consultations & Mentor Payout Ledger" />
                </h3>
                <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Institutional 15% platform commission and 85% mentor disbursement calculations across completed sessions."} /> </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleExportPayoutLedger}
                disabled={isExportingPayouts}
                className="gap-1.5 text-xs"
              >
                <Download size={14} />
                {isExportingPayouts ? <UiText text={"Exporting…"} /> : <UiText text={"Export Payout Ledger (JSON)"} />}
              </Button>
            </div>

            <Panel className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-sand/60 text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:border-white/10 dark:bg-white/5 dark:text-sand/50">
                  <tr>
                    <th className="px-4 py-3">
                      <UiText text="Session Date" />
                    </th>
                    <th className="px-4 py-3">
                      <UiText text="Mentor" />
                    </th>
                    <th className="px-4 py-3">
                      <UiText text="Founder" />
                    </th>
                    <th className="px-4 py-3">
                      <UiText text="Gross Paid (PKR)" />
                    </th>
                    <th className="px-4 py-3">
                      <UiText text="Platform Fee (15%)" />
                    </th>
                    <th className="px-4 py-3">
                      <UiText text="Net Payout (85%)" />
                    </th>
                    <th className="px-4 py-3">
                      <UiText text="Payout Status" />
                    </th>
                    <th className="px-4 py-3">
                      <UiText text="Transfer Reference" />
                    </th>
                    <th className="px-4 py-3 text-right">
                      <UiText text="Action" />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 dark:divide-white/5">
                  {paymentBookings.filter((b) => b.status === 'COMPLETED').length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-ink/50 dark:text-sand/40">
                        <UiText text="No completed consultations on ledger yet." />
                      </td>
                    </tr>
                  ) : (
                    paymentBookings
                      .filter((b) => b.status === 'COMPLETED')
                      .map((booking) => {
                        const gross = booking.amountPaid || 0
                        const platformFee = Math.round(gross * 0.15)
                        const netPayout = booking.mentorPayoutAmount || Math.round(gross * 0.85)
                        const isSettled = booking.payoutStatus === 'PAID'
                        return (
                          <tr key={booking._id} className="hover:bg-sand/30 dark:hover:bg-white/[0.02]">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-ink/70 dark:text-sand/60">
                              {new Date(booking.scheduledStartUtc).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3 font-medium text-ink dark:text-sand">
                              {booking.mentor?.name || 'Mentor'}
                            </td>
                            <td className="px-4 py-3 text-ink/70 dark:text-sand/70">
                              {booking.founder?.name || 'Founder'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-ink dark:text-sand">
                              {formatPKR(gross)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-ink/55 dark:text-sand/50">
                              {formatPKR(platformFee)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-pine dark:text-moss">
                              {formatPKR(netPayout)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isSettled
                                    ? 'bg-moss/20 text-moss dark:bg-moss/20 dark:text-green-300'
                                    : 'bg-brass/20 text-brass-ink dark:bg-yellow-500/20 dark:text-yellow-300'
                                }`}
                              >
                                {booking.payoutStatus || 'DUE'}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-ink/60 dark:text-sand/50">
                              {booking.payoutReference || '—'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              {!isSettled ? (
                                <Button size="sm" onClick={() => recordPayout(booking)} className="text-xs">
                                  <UiText text="Record Payout" />
                                </Button>
                              ) : (
                                <span className="text-[11px] text-ink/40 dark:text-sand/40">
                                  <UiText text="Settled" />
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })
                  )}
                </tbody>
              </table>
            </Panel>
          </div>
        </section>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB: SUPPORT TICKETS DESK */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'tickets' && (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="font-serif text-2xl font-bold dark:text-sand">
                <UiText text="Institutional Support Desk" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Triage founder inquiries, dispatch official responses via email, and maintain customer operational audit trails."} /> </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full border border-line bg-paper p-1 dark:border-white/10 dark:bg-white/5">
                {[
                  { id: 'ALL', label: 'All Tickets', count: tickets.length },
                  { id: 'OPEN', label: 'Open', count: tickets.filter((t) => t.status === 'OPEN').length },
                  {
                    id: 'IN_PROGRESS',
                    label: 'In Progress',
                    count: tickets.filter((t) => t.status === 'IN_PROGRESS').length,
                  },
                  { id: 'RESOLVED', label: 'Resolved', count: tickets.filter((t) => t.status === 'RESOLVED').length },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setTicketStatusFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      ticketStatusFilter === f.id
                        ? 'bg-pine text-sand dark:bg-moss dark:text-pine'
                        : 'text-ink/60 hover:text-ink dark:text-sand/60 dark:hover:text-sand'
                    }`}
                  >
                    <UiText text={f.label} /> ({f.count})
                  </button>
                ))}
              </div>
              <select
                value={ticketCategoryFilter}
                onChange={(e) => setTicketCategoryFilter(e.target.value)}
                className={`${inputClass} w-36 py-1 text-xs`}
              >
                <option value="ALL"><UiText text={"All Categories"} /></option>
                <option value="general"><UiText text={"General"} /></option>
                <option value="technical"><UiText text={"Technical"} /></option>
                <option value="billing"><UiText text={"Billing"} /></option>
                <option value="mentor"><UiText text={"Mentor"} /></option>
                <option value="compliance"><UiText text={"Compliance"} /></option>
              </select>
              <div className="relative w-44">
                <Search size={14} className="absolute left-3 top-2.5 text-ink/40 dark:text-sand/40" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder={translateStaticUi("Search subject/email…")}
                  className={`${inputClass} py-1.5 pl-8 text-xs`}
                />
              </div>
            </div>
          </div>

          <Panel className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-sand/60 text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:border-white/10 dark:bg-white/5 dark:text-sand/50">
                <tr>
                  <th className="px-4 py-3">
                    <UiText text="Date" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Sender" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Category" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Subject & Message" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Status" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Replies" />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <UiText text="Action" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 dark:divide-white/5">
                {filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-ink/50 dark:text-sand/40">
                      <UiText text="No support tickets found matching current criteria." />
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((ticket) => (
                    <tr key={ticket.id} className="hover:bg-sand/30 dark:hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-ink/70 dark:text-sand/60">
                        {new Date(ticket.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink dark:text-sand">{ticket.name || ticket.senderName}</div>
                        <div className="font-mono text-[10px] text-ink/50 dark:text-sand/50">
                          {ticket.email || ticket.senderEmail}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-sand/60 px-2 py-0.5 text-[10px] font-semibold uppercase dark:bg-white/10">
                          {ticket.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-sm">
                        <div className="font-medium text-ink dark:text-sand truncate">{ticket.subject}</div>
                        <div className="text-[11px] text-ink/60 dark:text-sand/60 truncate">{ticket.message}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            ticket.status === 'RESOLVED'
                              ? 'bg-moss/20 text-moss dark:bg-moss/20 dark:text-green-300'
                              : ticket.status === 'IN_PROGRESS'
                                ? 'bg-brass/25 text-brass-ink dark:bg-yellow-500/20 dark:text-yellow-300'
                                : 'bg-rust/20 text-rust dark:bg-red-500/20 dark:text-red-300'
                          }`}
                        >
                          {ticket.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink/60 dark:text-sand/50">
                        {ticket.replies?.length || 0}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setActiveTicketModal({
                              ticket,
                              replyMessage: '',
                              adminNotes: ticket.adminNotes || '',
                              status: ticket.status,
                              isSubmitting: false,
                              error: '',
                            })
                          }
                          className="text-xs"
                        >
                          <UiText text="View & Reply" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Panel>
        </section>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB: OUTREACH & FIELD ENGAGEMENT */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'outreach' && (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="font-serif text-2xl font-bold dark:text-sand">
                <UiText text="Regional Outreach & Field Engagements" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Coordinate SME field workshops, track provincial engagement, and monitor regional business enablement."} /> </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={outreachRegionFilter}
                onChange={(e) => setOutreachRegionFilter(e.target.value)}
                className={`${inputClass} w-44 py-1.5 text-xs`}
              >
                <option value="ALL"><UiText text={"All Provinces / Regions"} /></option>
                {regions.map((reg) => (
                  <option key={reg.id || reg._id} value={reg.id || reg._id}>
                    {reg.name}
                  </option>
                ))}
              </select>
              <div className="relative w-44">
                <Search size={14} className="absolute left-3 top-2.5 text-ink/40 dark:text-sand/40" />
                <input
                  type="text"
                  value={outreachSearch}
                  onChange={(e) => setOutreachSearch(e.target.value)}
                  placeholder={translateStaticUi("Search title/venue…")}
                  className={`${inputClass} py-1.5 pl-8 text-xs`}
                />
              </div>
              <Button
                size="sm"
                onClick={() =>
                  setEditingOutreachModal({
                    id: null,
                    title: '',
                    regionId: regions[0]?.id || regions[0]?._id || '',
                    venue: '',
                    attendeeCap: 50,
                    serviceType: 'workshop',
                    smeCount: 1,
                    womenLedCount: 0,
                    date: new Date().toISOString().slice(0, 10),
                    notes: '',
                    isSubmitting: false,
                    error: '',
                  })
                }
                className="gap-1 text-xs"
              >
                <Plus size={14} />
                <UiText text="Schedule Event" />
              </Button>
            </div>
          </div>

          <Panel className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-sand/60 text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:border-white/10 dark:bg-white/5 dark:text-sand/50">
                <tr>
                  <th className="px-4 py-3">
                    <UiText text="Date" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Event Title" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Province / Region" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Venue" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Service Type" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="SMEs Impacted" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Women-Led" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Capacity" />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <UiText text="Actions" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 dark:divide-white/5">
                {filteredOutreachEvents.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-ink/50 dark:text-sand/40"> <UiText text={"No outreach events found. Click \"Schedule Event\" to register an SME field engagement."} /> </td>
                  </tr>
                ) : (
                  filteredOutreachEvents.map((event) => (
                    <tr key={event.id} className="hover:bg-sand/30 dark:hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-ink/70 dark:text-sand/60">
                        {new Date(event.date).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink dark:text-sand">{event.title}</td>
                      <td className="px-4 py-3 text-ink/75 dark:text-sand/75">{event.regionName || '—'}</td>
                      <td className="px-4 py-3 text-ink/60 dark:text-sand/50">{event.venue || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-sand/60 px-2 py-0.5 text-[10px] font-semibold uppercase dark:bg-white/10">
                          {event.serviceType}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-medium text-ink dark:text-sand">{event.smeCount}</td>
                      <td className="px-4 py-3 font-mono text-moss dark:text-green-300">{event.womenLedCount}</td>
                      <td className="px-4 py-3 font-mono text-ink/60 dark:text-sand/50">
                        {event.attendeeCap ? `${event.smeCount}/${event.attendeeCap}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setEditingOutreachModal({
                                id: event.id,
                                title: event.title,
                                regionId: event.regionId,
                                venue: event.venue || '',
                                attendeeCap: event.attendeeCap || 50,
                                serviceType: event.serviceType,
                                smeCount: event.smeCount,
                                womenLedCount: event.womenLedCount,
                                date: new Date(event.date).toISOString().slice(0, 10),
                                notes: event.notes || '',
                                isSubmitting: false,
                                error: '',
                              })
                            }
                            className="text-xs"
                          >
                            <UiText text="Edit" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDeletingOutreachEvent(event)}
                            className="text-xs text-rust hover:bg-rust/10 dark:text-red-400"
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Panel>
        </section>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 7: AUDIT TRAIL */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'audit' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-bold dark:text-sand">
                <UiText text="Immutable Audit Trail" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Chronological record of sensitive operational events (roadmap generation, task answers, bookings, admin role updates, and deletions)."} /> </p>
            </div>
            <span className="text-xs font-mono text-ink/50 dark:text-sand/40">
              <UiText text="Total Recorded Events:" />
              {auditLogs.length}
            </span>
          </div>

          {/* Audit Trail Filter Bar */}
          <Panel className="p-4">
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Action" />
                </label>
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className={`${inputClass} mt-1 py-1.5 text-xs`}
                >
                  <option value=""><UiText text={"All Actions"} /></option>
                  <option value="ROADMAP_CREATED"><UiText text={"ROADMAP_CREATED"} /></option>
                  <option value="ROADMAP_TASK_ANSWERED"><UiText text={"ROADMAP_TASK_ANSWERED"} /></option>
                  <option value="ROADMAP_DELETED"><UiText text={"ROADMAP_DELETED"} /></option>
                  <option value="USER_ROLE_CHANGED"><UiText text={"USER_ROLE_CHANGED"} /></option>
                  <option value="MENTOR_APPLICATION_SUBMITTED"><UiText text={"MENTOR_APPLICATION_SUBMITTED"} /></option>
                  <option value="MENTOR_APPROVED"><UiText text={"MENTOR_APPROVED"} /></option>
                  <option value="MENTOR_REJECTED"><UiText text={"MENTOR_REJECTED"} /></option>
                  <option value="CONSULTATION_BOOKING_CREATED"><UiText text={"CONSULTATION_BOOKING_CREATED"} /></option>
                  <option value="OUTREACH_EVENT_CREATED"><UiText text={"OUTREACH_EVENT_CREATED"} /></option>
                  <option value="OUTREACH_EVENT_UPDATED"><UiText text={"OUTREACH_EVENT_UPDATED"} /></option>
                  <option value="OUTREACH_EVENT_DELETED"><UiText text={"OUTREACH_EVENT_DELETED"} /></option>
                  <option value="USER_EXPORT_DATA"><UiText text={"USER_EXPORT_DATA"} /></option>
                  <option value="USER_ACCOUNT_DELETED"><UiText text={"USER_ACCOUNT_DELETED"} /></option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Actor Email" />
                </label>
                <input
                  type="text"
                  value={auditActorFilter}
                  onChange={(e) => setAuditActorFilter(e.target.value)}
                  placeholder={translateStaticUi("Filter by email…")}
                  className={`${inputClass} mt-1 py-1.5 text-xs`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Target (Type or ID)" />
                </label>
                <input
                  type="text"
                  value={auditTargetFilter}
                  onChange={(e) => setAuditTargetFilter(e.target.value)}
                  placeholder={translateStaticUi("e.g. Mentor or ID…")}
                  className={`${inputClass} mt-1 py-1.5 text-xs`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Start Date" />
                </label>
                <input
                  type="date"
                  value={auditStartDate}
                  onChange={(e) => setAuditStartDate(e.target.value)}
                  className={`${inputClass} mt-1 py-1.5 text-xs`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="End Date" />
                </label>
                <input
                  type="date"
                  value={auditEndDate}
                  onChange={(e) => setAuditEndDate(e.target.value)}
                  className={`${inputClass} mt-1 py-1.5 text-xs`}
                />
              </div>
            </div>

            <div className="mt-3 flex items-center justify-end gap-2 border-t border-line/50 pt-3 dark:border-white/10">
              <Button size="sm" variant="ghost" onClick={handleResetAuditFilters} className="text-xs">
                <UiText text="Reset Filters" />
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => fetchAuditLogs()}
                disabled={isFilteringAudit}
                className="text-xs"
              >
                {isFilteringAudit ? <UiText text={"Filtering…"} /> : <UiText text={"Apply Filters"} />}
              </Button>
            </div>
          </Panel>

          <Panel className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-sand/60 text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:border-white/10 dark:bg-white/5 dark:text-sand/50">
                <tr>
                  <th className="px-4 py-3">
                    <UiText text="Timestamp (PKT)" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Event Action" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Actor" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Target" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="IP Address" />
                  </th>
                  <th className="px-4 py-3">
                    <UiText text="Details" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 dark:divide-white/5">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink/50 dark:text-sand/40">
                      <UiText text="No audit events recorded yet." />
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-sand/30 dark:hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-ink/70 dark:text-sand/60">
                        {new Date(log.createdAt).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-full bg-pine/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-pine dark:bg-moss/20 dark:text-moss">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink dark:text-sand">{log.actorEmail || 'System / Guest'}</div>
                        {log.actorRole && (
                          <div className="text-[10px] uppercase text-ink/40 dark:text-sand/40">{log.actorRole}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink/60 dark:text-sand/50">
                        {log.targetType ? `${log.targetType} (${String(log.targetId).slice(-6)})` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-ink/40 dark:text-sand/40">
                        {log.ip || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-ink/60 dark:text-sand/50 max-w-xs truncate">
                        {log.metadata && Object.keys(log.metadata).length > 0 ? JSON.stringify(log.metadata) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Panel>
        </section>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 8: INTEGRATIONS & BOOKING STATUS */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'integrations' && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-bold dark:text-sand">
                <UiText text="Integration Diagnostics & Booking Gate" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Live verification of payment gateway, video provider, mailer, and institutional advisory parameters."} /> </p>
            </div>
            <a
              href="/docs/SETUP_INTEGRATIONS.md"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-4 py-2 text-xs font-semibold text-pine transition hover:border-pine dark:border-white/10 dark:bg-white/5 dark:text-moss"
            >
              <ExternalLink size={13} />
              <UiText text="Setup Instructions Guide" />
            </a>
          </div>

          {/* Master Booking Readiness Banner */}
          <div
            className={`rounded-2xl border p-5 ${
              integrationStatus?.booking?.enabled
                ? 'border-moss/40 bg-moss/10 text-pine dark:text-green-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:border-amber-500/20 dark:bg-amber-950/20 dark:text-amber-200'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  <UiText text="Master Consultation Gate" />
                </span>
                <h3 className="mt-1 font-serif text-lg font-bold">
                  {integrationStatus?.booking?.enabled
                    ? <UiText text={"Mentor Consultation Booking is LIVE"} />
                    : <UiText text={"Mentor Consultation Booking is currently PAUSED"} />}
                </h3>
                <p className="mt-1 text-xs leading-relaxed opacity-90">
                  {integrationStatus?.booking?.enabled
                    ? <UiText text={"All required payment, video, terms, and payout policies are configured. Founders can select slots and proceed to hosted checkout."} />
                    : <UiText text={"Booking remains disabled until every payment credential, meeting provider, public terms URL, and manual payout acknowledgment is active."} />}
                </p>

                {integrationStatus?.booking?.reasonsNotReady?.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-amber-500/20 pt-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wider"> <UiText text={"Blocking Conditions Required to Enable:"} /> </span>
                    <ul className="list-disc pl-5 text-xs space-y-1">
                      {integrationStatus.booking.reasonsNotReady.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <span
                className={`rounded-full px-3 py-1 text-xs font-mono font-bold ${
                  integrationStatus?.booking?.enabled
                    ? 'bg-moss text-white'
                    : 'bg-amber-600 text-white dark:bg-amber-700'
                }`}
              >
                {integrationStatus?.booking?.enabled ? 'ONLINE' : 'PAUSED'}
              </span>
            </div>
          </div>

          {/* Integrations Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Card 1: JazzCash */}
            <Panel className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-serif text-sm font-bold dark:text-sand"><UiText text={"JazzCash Checkout"} /></span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    integrationStatus?.integrations?.jazzCash?.configured
                      ? 'bg-moss/20 text-moss'
                      : 'bg-rust/20 text-rust'
                  }`}
                >
                  {integrationStatus?.integrations?.jazzCash?.configured ? <UiText text={"Configured"} /> : <UiText text={"Incomplete"} />}
                </span>
              </div>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Merchant account credentials and return URL for hosted payment processing."} /> </p>
              <div className="space-y-1 border-t border-line/60 pt-2 text-[11px] font-mono dark:border-white/10">
                <div className="flex justify-between">
                  <span><UiText text={"Merchant ID:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.jazzCash?.details?.merchantIdConfigured ? <UiText text={"Present"} /> : <UiText text={"Missing"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"API Password:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.jazzCash?.details?.passwordConfigured ? <UiText text={"Present"} /> : <UiText text={"Missing"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Integrity Salt:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.jazzCash?.details?.saltConfigured ? <UiText text={"Present"} /> : <UiText text={"Missing"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Payment URL:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.jazzCash?.details?.paymentUrlConfigured
                      ? <UiText text={"HTTPS set"} />
                      : <UiText text={"Check URL"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Return API:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.jazzCash?.details?.publicApiUrlConfigured
                      ? <UiText text={"HTTPS set"} />
                      : <UiText text={"Check URL"} />}
                  </span>
                </div>
              </div>
            </Panel>

            {/* Card 2: Zoom Meetings */}
            <Panel className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-serif text-sm font-bold dark:text-sand"><UiText text={"Zoom Server OAuth"} /></span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    integrationStatus?.integrations?.zoom?.configured ? 'bg-moss/20 text-moss' : 'bg-rust/20 text-rust'
                  }`}
                >
                  {integrationStatus?.integrations?.zoom?.configured ? <UiText text={"Configured"} /> : <UiText text={"Incomplete"} />}
                </span>
              </div>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Server-to-Server OAuth app authorized to create waiting-room protected meetings."} /> </p>
              <div className="space-y-1 border-t border-line/60 pt-2 text-[11px] font-mono dark:border-white/10">
                <div className="flex justify-between">
                  <span><UiText text={"Account ID:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.zoom?.details?.accountIdConfigured ? <UiText text={"Present"} /> : <UiText text={"Missing"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Client ID:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.zoom?.details?.clientIdConfigured ? <UiText text={"Present"} /> : <UiText text={"Missing"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Client Secret:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.zoom?.details?.clientSecretConfigured ? <UiText text={"Present"} /> : <UiText text={"Missing"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Host User ID:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.zoom?.details?.hostUserIdConfigured ? <UiText text={"Present"} /> : <UiText text={"Missing"} />}
                  </span>
                </div>
              </div>
            </Panel>

            {/* Card 3: Email & OTP Mailer (Gmail API / SMTP) */}
            <Panel className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-serif text-sm font-bold dark:text-sand">
                  {integrationStatus?.integrations?.smtp?.details?.gmailApiConfigured
                    ? <UiText text={"Gmail API (OAuth2)"} />
                    : <UiText text={"Email / OTP Mailer"} />}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    integrationStatus?.integrations?.smtp?.configured
                      ? 'bg-moss/20 text-moss'
                      : 'bg-brass/20 text-brass-ink dark:text-yellow-300'
                  }`}
                >
                  {integrationStatus?.integrations?.smtp?.configured ? <UiText text={"Active Dispatch"} /> : <UiText text={"Database Logging"} />}
                </span>
              </div>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Transactional email provider (Gmail API OAuth2 or SMTP) for OTP codes, password resets, and compliance alerts."} /> </p>
              <div className="space-y-1 border-t border-line/60 pt-2 text-[11px] font-mono dark:border-white/10">
                <div className="flex justify-between">
                  <span>
                    <UiText text="Active Provider:" />
                  </span>
                  <span>{integrationStatus?.integrations?.smtp?.details?.provider || 'none'}</span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Gmail API (OAuth2):"} /></span>
                  <span>
                    {integrationStatus?.integrations?.smtp?.details?.gmailApiConfigured ? <UiText text={"Configured"} /> : <UiText text={"Empty"} />}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"SMTP Fallback:"} /></span>
                  <span>{integrationStatus?.integrations?.smtp?.details?.hostConfigured ? <UiText text={"Configured"} /> : <UiText text={"Empty"} />}</span>
                </div>
                <div className="flex justify-between">
                  <span>
                    <UiText text="From Address:" />
                  </span>
                  <span className="truncate max-w-[140px]">
                    {integrationStatus?.integrations?.smtp?.details?.fromAddress}
                  </span>
                </div>
              </div>
            </Panel>

            {/* Card 4: Gemini AI Advisor */}
            <Panel className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-serif text-sm font-bold dark:text-sand">
                  <UiText text="AI Business Advisor" />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    integrationStatus?.integrations?.aiAdvisor?.configured
                      ? 'bg-moss/20 text-moss'
                      : 'bg-brass/20 text-brass-ink dark:text-yellow-300'
                  }`}
                >
                  {integrationStatus?.integrations?.aiAdvisor?.configured ? <UiText text={"Provider-Backed"} /> : <UiText text={"Institutional"} />}
                </span>
              </div>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Deep thinking advisory engine with automatic fallback to built-in intelligence."} /> </p>
              <div className="space-y-1 border-t border-line/60 pt-2 text-[11px] font-mono dark:border-white/10">
                <div className="flex justify-between">
                  <span>
                    <UiText text="Provider:" />
                  </span>
                  <span>{integrationStatus?.integrations?.aiAdvisor?.provider}</span>
                </div>
                <div className="flex justify-between">
                  <span>
                    <UiText text="Active Model:" />
                  </span>
                  <span>{integrationStatus?.integrations?.aiAdvisor?.model}</span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"API Key:"} /></span>
                  <span>{integrationStatus?.integrations?.aiAdvisor?.configured ? <UiText text={"Active"} /> : <UiText text={"Unconfigured"} />}</span>
                </div>
              </div>
            </Panel>

            {/* Card 5: Policy & Payout Terms */}
            <Panel className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-serif text-sm font-bold dark:text-sand">
                  <UiText text="Operations Policies" />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    integrationStatus?.integrations?.policy?.configured
                      ? 'bg-moss/20 text-moss'
                      : 'bg-rust/20 text-rust'
                  }`}
                >
                  {integrationStatus?.integrations?.policy?.configured ? <UiText text={"Compliant"} /> : <UiText text={"Action Required"} />}
                </span>
              </div>
              <p className="text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Legal cancellation policies and manual payout acknowledgment."} /> </p>
              <div className="space-y-1 border-t border-line/60 pt-2 text-[11px] font-mono dark:border-white/10">
                <div className="flex justify-between">
                  <span><UiText text={"Terms URL:"} /></span>
                  <span>{integrationStatus?.integrations?.policy?.termsUrlConfigured ? <UiText text={"Published"} /> : <UiText text={"Missing"} />}</span>
                </div>
                <div className="flex justify-between">
                  <span><UiText text={"Manual Payouts Flag:"} /></span>
                  <span>
                    {integrationStatus?.integrations?.policy?.manualPayoutsConfirmed ? <UiText text={"Confirmed"} /> : <UiText text={"Pending"} />}
                  </span>
                </div>
              </div>
            </Panel>
          </div>
        </section>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────── */}
      {/* FLOATING ADMIN MODALS */}
      {/* ──────────────────────────────────────────────────────────────────────────── */}

      {/* 1. Mentor Rejection Modal */}
      {rejectingMentorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-paper p-6 shadow-xl dark:bg-pine-card border border-line dark:border-white/10">
            <div className="flex items-center justify-between pb-3 border-b border-line dark:border-white/10">
              <h3 className="font-serif text-lg font-bold text-rust dark:text-red-400">
                <UiText text="Reject Mentor Application" />
              </h3>
              <button
                onClick={() => setRejectingMentorModal(null)}
                className="rounded-full p-1 text-ink/40 hover:text-ink dark:text-sand/40 dark:hover:text-sand"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleConfirmRejectMentor} className="mt-4 space-y-4">
              <p className="text-xs text-ink/70 dark:text-sand/70"> <UiText text={"Rejecting application for"} /> <strong>{rejectingMentorModal.mentorName}</strong><UiText text={". An official notification email will be dispatched containing the reason provided below."} /> </p>
              {rejectingMentorModal.error && (
                <div className="rounded-xl border border-rust/30 bg-rust/10 p-2.5 text-xs text-rust dark:text-red-300">
                  {rejectingMentorModal.error}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60"> <UiText text={"Rejection Reason (Required, min 5 chars)"} /> </label>
                <textarea
                  value={rejectingMentorModal.reason}
                  onChange={(e) => setRejectingMentorModal((prev) => ({ ...prev, reason: e.target.value, error: '' }))}
                  rows={4}
                  required
                  placeholder={translateStaticUi("Explain why the application was rejected or what credentials/information are required…")}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-rust dark:border-white/10 dark:bg-white/5 dark:text-sand"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setRejectingMentorModal(null)}
                  className="text-xs"
                >
                  <UiText text="Cancel" />
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="danger"
                  disabled={rejectingMentorModal.isSubmitting}
                  className="text-xs"
                >
                  {rejectingMentorModal.isSubmitting ? <UiText text={"Rejecting…"} /> : <UiText text={"Confirm Rejection"} />}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Payout Record Modal */}
      {payoutModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-paper p-6 shadow-xl dark:bg-pine-card border border-line dark:border-white/10">
            <div className="flex items-center justify-between pb-3 border-b border-line dark:border-white/10">
              <h3 className="font-serif text-lg font-bold text-pine dark:text-sand"><UiText text={"Record Mentor Payout"} /></h3>
              <button
                onClick={() => setPayoutModalBooking(null)}
                className="rounded-full p-1 text-ink/40 hover:text-ink dark:text-sand/40 dark:hover:text-sand"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleConfirmPayout} className="mt-4 space-y-4">
              <div className="rounded-xl bg-sand/40 p-3 text-xs space-y-1.5 dark:bg-white/5">
                <div className="flex justify-between">
                  <span className="text-ink/60 dark:text-sand/60">
                    <UiText text="Mentor:" />
                  </span>
                  <span className="font-medium text-ink dark:text-sand">{payoutModalBooking.booking.mentor?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink/60 dark:text-sand/60"><UiText text={"Gross Paid:"} /></span>
                  <span className="font-mono font-medium text-ink dark:text-sand">
                    {formatPKR(payoutModalBooking.booking.amountPaid || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink/60 dark:text-sand/60"><UiText text={"Platform Fee (15%):"} /></span>
                  <span className="font-mono text-ink/55 dark:text-sand/50">
                    {formatPKR(Math.round((payoutModalBooking.booking.amountPaid || 0) * 0.15))}
                  </span>
                </div>
                <div className="flex justify-between border-t border-line/50 pt-1.5 font-bold dark:border-white/10">
                  <span className="text-pine dark:text-moss"><UiText text={"Net Mentor Payout (85%):"} /></span>
                  <span className="font-mono text-pine dark:text-moss">
                    {formatPKR(
                      payoutModalBooking.booking.mentorPayoutAmount ||
                        Math.round((payoutModalBooking.booking.amountPaid || 0) * 0.85)
                    )}
                  </span>
                </div>
              </div>

              {payoutModalBooking.error && (
                <div className="rounded-xl border border-rust/30 bg-rust/10 p-2.5 text-xs text-rust dark:text-red-300">
                  {payoutModalBooking.error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60"> <UiText text={"Bank / JazzCash Transfer Reference"} /> </label>
                <input
                  type="text"
                  value={payoutModalBooking.reference}
                  onChange={(e) => setPayoutModalBooking((prev) => ({ ...prev, reference: e.target.value, error: '' }))}
                  required
                  placeholder={translateStaticUi("e.g. PK-IBAN-TRX-948102")}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPayoutModalBooking(null)}
                  className="text-xs"
                >
                  <UiText text="Cancel" />
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={payoutModalBooking.isSubmitting}
                  className="text-xs"
                >
                  {payoutModalBooking.isSubmitting ? <UiText text={"Recording…"} /> : <UiText text={"Confirm Settlement"} />}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Refund Record Modal */}
      {refundModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-paper p-6 shadow-xl dark:bg-pine-card border border-line dark:border-white/10">
            <div className="flex items-center justify-between pb-3 border-b border-line dark:border-white/10">
              <h3 className="font-serif text-lg font-bold text-rust dark:text-red-400"><UiText text={"Record Session Refund"} /></h3>
              <button
                onClick={() => setRefundModalBooking(null)}
                className="rounded-full p-1 text-ink/40 hover:text-ink dark:text-sand/40 dark:hover:text-sand"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleConfirmRefund} className="mt-4 space-y-4">
              <div className="rounded-xl bg-sand/40 p-3 text-xs space-y-1.5 dark:bg-white/5">
                <div className="flex justify-between">
                  <span className="text-ink/60 dark:text-sand/60">
                    <UiText text="Founder:" />
                  </span>
                  <span className="font-medium text-ink dark:text-sand">
                    {refundModalBooking.booking.founder?.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink/60 dark:text-sand/60">
                    <UiText text="Refund Amount:" />
                  </span>
                  <span className="font-mono font-bold text-rust dark:text-red-300">
                    {formatPKR(refundModalBooking.booking.amountPaid || 0)}
                  </span>
                </div>
                {refundModalBooking.booking.refundReason && (
                  <div className="border-t border-line/50 pt-1 text-[11px] text-ink/70 dark:border-white/10 dark:text-sand/70">
                    <span className="font-semibold">
                      <UiText text="Reason:" />
                    </span>{' '}
                    {refundModalBooking.booking.refundReason}
                  </div>
                )}
              </div>

              {refundModalBooking.error && (
                <div className="rounded-xl border border-rust/30 bg-rust/10 p-2.5 text-xs text-rust dark:text-red-300">
                  {refundModalBooking.error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60"> <UiText text={"Payment Gateway / Bank Refund Reference"} /> </label>
                <input
                  type="text"
                  value={refundModalBooking.reference}
                  onChange={(e) => setRefundModalBooking((prev) => ({ ...prev, reference: e.target.value, error: '' }))}
                  required
                  placeholder={translateStaticUi("e.g. JC-REFUND-8201948")}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-rust dark:border-white/10 dark:bg-white/5 dark:text-sand"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setRefundModalBooking(null)}
                  className="text-xs"
                >
                  <UiText text="Cancel" />
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="danger"
                  disabled={refundModalBooking.isSubmitting}
                  className="text-xs"
                >
                  {refundModalBooking.isSubmitting ? <UiText text={"Recording…"} /> : <UiText text={"Record Refund"} />}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Support Ticket View & Reply Modal */}
      {activeTicketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-paper p-6 shadow-xl dark:bg-pine-card border border-line dark:border-white/10">
            <div className="flex items-center justify-between pb-3 border-b border-line dark:border-white/10">
              <div>
                <h3 className="font-serif text-lg font-bold text-pine dark:text-sand">
                  <UiText text="Support Ticket:" />
                  {activeTicketModal.ticket.subject}
                </h3>
                <div className="text-xs text-ink/50 dark:text-sand/50">
                  <UiText text="From" />
                  {activeTicketModal.ticket.name || activeTicketModal.ticket.senderName} (
                  {activeTicketModal.ticket.email || activeTicketModal.ticket.senderEmail}) ·{' '}
                  {new Date(activeTicketModal.ticket.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                onClick={() => setActiveTicketModal(null)}
                className="rounded-full p-1 text-ink/40 hover:text-ink dark:text-sand/40 dark:hover:text-sand"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveTicketReply} className="mt-4 space-y-4">
              {/* Original User Inquiry */}
              <div className="rounded-xl bg-sand/40 p-4 dark:bg-white/5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/50"> <UiText text={"Original Message ("} />{activeTicketModal.ticket.category})
                </div>
                <p className="mt-1 whitespace-pre-wrap text-xs text-ink/80 dark:text-sand/80">
                  {activeTicketModal.ticket.message}
                </p>
              </div>

              {/* Message Thread History */}
              {activeTicketModal.ticket.replies && activeTicketModal.ticket.replies.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/50"> <UiText text={"Previous Replies ("} />{activeTicketModal.ticket.replies.length})
                  </div>
                  {activeTicketModal.ticket.replies.map((rep, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-line/60 bg-paper/80 p-3 text-xs dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <div className="flex items-center justify-between text-[11px] text-ink/50 dark:text-sand/50">
                        <span><UiText text={"Admin ("} />{rep.authorEmail})</span>
                        <span>{new Date(rep.sentAt).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-ink/80 dark:text-sand/80">{rep.message}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTicketModal.error && (
                <div className="rounded-xl border border-rust/30 bg-rust/10 p-2.5 text-xs text-rust dark:text-red-300">
                  {activeTicketModal.error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Ticket Status" />
                  </label>
                  <select
                    value={activeTicketModal.status}
                    onChange={(e) => setActiveTicketModal((prev) => ({ ...prev, status: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  >
                    <option value="OPEN"><UiText text={"OPEN"} /></option>
                    <option value="IN_PROGRESS"><UiText text={"IN_PROGRESS"} /></option>
                    <option value="RESOLVED"><UiText text={"RESOLVED"} /></option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Admin Internal Notes (Private)" />
                  </label>
                  <input
                    type="text"
                    value={activeTicketModal.adminNotes}
                    onChange={(e) => setActiveTicketModal((prev) => ({ ...prev, adminNotes: e.target.value }))}
                    placeholder={translateStaticUi("Optional notes visible to admins only…")}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Dispatch Email Reply to User" />
                </label>
                <textarea
                  value={activeTicketModal.replyMessage}
                  onChange={(e) => setActiveTicketModal((prev) => ({ ...prev, replyMessage: e.target.value }))}
                  rows={4}
                  placeholder={translateStaticUi("Draft official response to send to customer… (leave empty if only updating status/notes)")}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setActiveTicketModal(null)}
                  className="text-xs"
                >
                  <UiText text="Cancel" />
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={activeTicketModal.isSubmitting}
                  className="gap-1 text-xs"
                >
                  <Send size={13} />
                  {activeTicketModal.isSubmitting ? <UiText text={"Saving…"} /> : <UiText text={"Save & Dispatch"} />}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Outreach Event Schedule/Edit Modal */}
      {editingOutreachModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-paper p-6 shadow-xl dark:bg-pine-card border border-line dark:border-white/10">
            <div className="flex items-center justify-between pb-3 border-b border-line dark:border-white/10">
              <h3 className="font-serif text-lg font-bold text-pine dark:text-sand">
                {editingOutreachModal.id ? <UiText text={"Edit Outreach Event"} /> : <UiText text={"Schedule SME Field Outreach"} />}
              </h3>
              <button
                onClick={() => setEditingOutreachModal(null)}
                className="rounded-full p-1 text-ink/40 hover:text-ink dark:text-sand/40 dark:hover:text-sand"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveOutreachEvent} className="mt-4 space-y-3">
              {editingOutreachModal.error && (
                <div className="rounded-xl border border-rust/30 bg-rust/10 p-2.5 text-xs text-rust dark:text-red-300">
                  {editingOutreachModal.error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Event Title" />
                </label>
                <input
                  type="text"
                  value={editingOutreachModal.title}
                  onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, title: e.target.value }))}
                  required
                  placeholder={translateStaticUi("e.g. Sialkot Export Readiness Clinic")}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Province / Region" />
                  </label>
                  <select
                    value={editingOutreachModal.regionId}
                    onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, regionId: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  >
                    {regions.map((reg) => (
                      <option key={reg.id || reg._id} value={reg.id || reg._id}>
                        {reg.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Service Type" />
                  </label>
                  <select
                    value={editingOutreachModal.serviceType}
                    onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, serviceType: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  >
                    <option value="workshop"><UiText text={"Workshop"} /></option>
                    <option value="advisory"><UiText text={"Advisory"} /></option>
                    <option value="feasibility_clinic"><UiText text={"Feasibility Clinic"} /></option>
                    <option value="training"><UiText text={"Training"} /></option>
                    <option value="cluster_visit"><UiText text={"Cluster Visit"} /></option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Venue" />
                  </label>
                  <input
                    type="text"
                    value={editingOutreachModal.venue}
                    onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, venue: e.target.value }))}
                    placeholder={translateStaticUi("e.g. Sialkot Chamber of Commerce Hall")}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Event Date" />
                  </label>
                  <input
                    type="date"
                    value={editingOutreachModal.date}
                    onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, date: e.target.value }))}
                    required
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="SME Count" />
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editingOutreachModal.smeCount}
                    onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, smeCount: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Women-Led SMEs" />
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editingOutreachModal.womenLedCount}
                    onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, womenLedCount: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                    <UiText text="Attendee Cap" />
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editingOutreachModal.attendeeCap}
                    onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, attendeeCap: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Event Notes / Deliverables" />
                </label>
                <textarea
                  value={editingOutreachModal.notes}
                  onChange={(e) => setEditingOutreachModal((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  placeholder={translateStaticUi("Workshop summary, speaker details, or agenda items…")}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingOutreachModal(null)}
                  className="text-xs"
                >
                  <UiText text="Cancel" />
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={editingOutreachModal.isSubmitting}
                  className="text-xs"
                >
                  {editingOutreachModal.isSubmitting ? <UiText text={"Saving…"} /> : <UiText text={"Save Event"} />}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Outreach Delete Confirmation Modal */}
      {deletingOutreachEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-paper p-6 shadow-xl dark:bg-pine-card border border-line dark:border-white/10">
            <h3 className="font-serif text-lg font-bold text-rust dark:text-red-400">
              <UiText text="Delete Outreach Event" />
            </h3>
            <p className="mt-2 text-xs text-ink/70 dark:text-sand/70"> <UiText text={"Are you sure you want to remove"} /> <strong>{deletingOutreachEvent.title}</strong><UiText text={"? This will permanently delete the event record and log an operational audit action."} /> </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setDeletingOutreachEvent(null)} className="text-xs">
                <UiText text="Cancel" />
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleDeleteOutreachEvent(deletingOutreachEvent.id)}
                className="text-xs"
              >
                <UiText text="Delete" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

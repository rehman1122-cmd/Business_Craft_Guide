import { UiText, useI18n } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import {
  Briefcase,
  Calendar,
  Clock,
  Download,
  FileText,
  Filter,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Users,
  Video,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Notice, Panel, inputClass } from '../components/ui'
import {
  formatDateTimePKT,
  formatPKR,
  buildIcsEvent,
  downloadIcsFile,
  pktDateTimeFields,
  pktToUtc,
} from '../lib/format'
import { Seo } from '../components/Seo'

export function Mentors({ workspace = false }) {
  const { tr: translateStaticUi } = useI18n()
  const { token, user, canMentor } = useAuth()
  const [workspaceError, setWorkspaceError] = useState('')
  const [mentors, setMentors] = useState([])
  const [bookingEnabled, setBookingEnabled] = useState(false)
  const [bookingTermsUrl, setBookingTermsUrl] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [mentorLoadError, setMentorLoadError] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedDomain, setSelectedDomain] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMentor, setSelectedMentor] = useState(null)
  const [activeTab, setActiveTab] = useState(workspace ? 'mentor-portal' : 'marketplace')
  const [paymentNotice, setPaymentNotice] = useState('')

  // Booking Form State
  const [bookingDate, setBookingDate] = useState(() => pktDateTimeFields(Date.now() + 86400000 * 2).date)
  const [sessionTime, setSessionTime] = useState('14:00')
  const [sessionDuration, setSessionDuration] = useState(45)
  const [intakeGoal, setIntakeGoal] = useState('')
  const [intakeBlocker, setIntakeBlocker] = useState('')
  const [shareSprintBriefConsent, setShareSprintBriefConsent] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [bookingError, setBookingError] = useState('')

  // Payment Gateway Checkout State
  const [pendingBooking, setPendingBooking] = useState(null)
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)

  // My Sessions & Pre-Call Brief
  const [myBookings, setMyBookings] = useState([])
  const [viewingBrief, setViewingBrief] = useState(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const payment = params.get('payment')
    if (!payment || workspace) return
    setActiveTab('my-sessions')
    setPaymentNotice(
      payment === 'success'
        ? 'JazzCash confirmed payment. The Zoom room is being prepared if it is not already available below.'
        : payment === 'refund-required'
          ? 'JazzCash received payment after the reservation expired or was cancelled. An administrator must issue the refund; check your session status or contact support.'
          : payment === 'failed'
            ? 'JazzCash payment failed. Your booking is still unpaid; select “Continue JazzCash checkout” below to try again.'
            : 'JazzCash is still processing this payment. Check the booking status below before retrying.'
    )
    window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash}`)
  }, [workspace])

  // Mentor Workspace State
  const [workspaceData, setWorkspaceData] = useState(null)
  const [newDay, setNewDay] = useState('Monday')
  const [newTimeSlot, setNewTimeSlot] = useState('14:00 - 15:00')

  // Reschedule Session State
  const [reschedulingBooking, setReschedulingBooking] = useState(null)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleTime, setRescheduleTime] = useState('14:00')
  const [rescheduleDuration, setRescheduleDuration] = useState(45)
  const [isRescheduling, setIsRescheduling] = useState(false)
  const [rescheduleError, setRescheduleError] = useState('')

  const domains = [
    'All',
    'Financial & Tax',
    'Growth & Marketing',
    'Legal & Compliance',
    'Operations & SME',
    'Technology & Product',
  ]

  // Load Mentors from backend
  async function loadMentors() {
    setLoading(true)
    try {
      const res = await api('/mentors')
      setMentors(res.mentors || [])
      setBookingEnabled(Boolean(res.bookingEnabled))
      setBookingTermsUrl(res.bookingTermsUrl || '')
      setMentorLoadError('')
    } catch (error) {
      setMentors([])
      setBookingEnabled(false)
      setMentorLoadError(error.message || 'Could not load verified mentors.')
    } finally {
      setLoading(false)
    }
  }

  // Load User Bookings from backend
  async function loadMyBookings() {
    if (!token) return
    try {
      const res = await api('/mentors/my-bookings', { token })
      if (res.bookings) {
        setMyBookings(res.bookings)
      }
    } catch {
      // Fallback empty
    }
  }

  // Load Mentor Workspace Data
  async function loadMentorWorkspace() {
    if (!token) return
    try {
      const res = await api('/mentors/workspace/me', { token })
      setWorkspaceError('')
      setWorkspaceData(res)
    } catch (error) {
      setWorkspaceData(null)
      setWorkspaceError(error.message)
    }
  }

  useEffect(() => {
    if (!workspace) loadMentors()
  }, [workspace])

  useEffect(() => {
    if (activeTab === 'my-sessions') {
      loadMyBookings()
    } else if (activeTab === 'mentor-portal') {
      loadMentorWorkspace()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the visible tab or session changes
  }, [activeTab, token])

  const filteredMentors = mentors.filter((m) => {
    const matchesDomain = selectedDomain === 'All' || m.domain === selectedDomain
    const query = searchQuery.toLowerCase()
    const matchesSearch =
      !searchQuery ||
      m.name?.toLowerCase().includes(query) ||
      m.title?.toLowerCase().includes(query) ||
      (m.expertiseTags || []).some((s) => s.toLowerCase().includes(query))
    return matchesDomain && matchesSearch
  })

  // Submit Booking (Step 1)
  async function handleBookingInitiate(e) {
    e.preventDefault()
    if (!intakeGoal.trim()) return

    setIsSubmitting(true)
    setBookingError('')

    try {
      const scheduledStartUtc = pktToUtc(bookingDate, sessionTime)
      const notes = `Goal: ${intakeGoal}\nBlocker: ${intakeBlocker}`

      if (!token || !bookingEnabled)
        throw new Error('Booking is currently unavailable because online payment is not configured.')
      const res = await api('/mentors/book', {
        method: 'POST',
        body: {
          mentorId: selectedMentor._id,
          scheduledStartUtc,
          durationMins: Number(sessionDuration),
          notes,
          termsAccepted,
          shareSprintBriefConsent,
        },
        token,
      })
      if (res.booking) {
        setPendingBooking(res.booking)
        setSelectedMentor(null)
        setTermsAccepted(false)
      }
    } catch (err) {
      setBookingError(err.message || 'Failed to reserve slot. Check if another session conflicts.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Confirm Payment Checkout (Step 2)
  async function handlePaymentCheckout(e) {
    e.preventDefault()
    if (!pendingBooking) return

    setIsProcessingPayment(true)
    try {
      const res = await api(`/mentors/checkout/${pendingBooking._id}`, { method: 'POST', token, body: {} })
      if (!res.checkout?.action || !res.checkout?.fields) throw new Error('JazzCash checkout could not be prepared.')
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = res.checkout.action
      form.style.display = 'none'
      for (const [name, value] of Object.entries(res.checkout.fields)) {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = name
        input.value = String(value)
        form.appendChild(input)
      }
      document.body.appendChild(form)
      form.submit()
    } catch (err) {
      alert(err.message || 'Payment processing failed')
    } finally {
      setIsProcessingPayment(false)
    }
  }

  async function updateBookingStatus(booking, status) {
    const confirmed =
      status !== 'CANCELLED' ||
      window.confirm(
        booking.paymentStatus === 'CONFIRMED'
          ? 'Request cancellation and a refund? The session remains active until an administrator records the refund.'
          : 'Cancel this unpaid session reservation?'
      )
    if (!confirmed) return
    try {
      const result = await api(`/mentors/workspace/consultations/${booking._id}/status`, {
        method: 'PUT',
        token,
        body: { status, reason: 'Founder requested cancellation from My Sessions.' },
      })
      setPaymentNotice(
        result.message ||
          (status === 'CANCELLED' && booking.paymentStatus === 'CONFIRMED'
            ? 'Refund request recorded.'
            : 'Session cancelled.')
      )
      await loadMyBookings()
    } catch (err) {
      setPaymentNotice(err.message || 'Could not update this session.')
    }
  }

  async function handleRescheduleSubmit(e) {
    e.preventDefault()
    if (!reschedulingBooking || !token) return
    setIsRescheduling(true)
    setRescheduleError('')
    try {
      const scheduledStartUtc = pktToUtc(rescheduleDate, rescheduleTime)
      await api(`/mentors/bookings/${reschedulingBooking._id}/reschedule`, {
        method: 'PATCH',
        token,
        body: {
          scheduledStartUtc,
          durationMins: Number(rescheduleDuration),
        },
      })
      setReschedulingBooking(null)
      setPaymentNotice('Session rescheduled successfully.')
      await loadMyBookings()
    } catch (err) {
      setRescheduleError(err.message || 'Failed to reschedule session.')
    } finally {
      setIsRescheduling(false)
    }
  }

  // Add availability slot in Mentor Portal
  async function handleAddAvailabilitySlot() {
    if (!workspaceData?.profile || !token) return
    const match = String(newTimeSlot || '')
      .trim()
      .match(/^([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)$/)
    if (!match) {
      alert('Enter time range in 24-hour HH:mm - HH:mm format (e.g. 14:00 - 15:00).')
      return
    }
    const startTime = `${match[1]}:${match[2]}`
    const endTime = `${match[3]}:${match[4]}`
    if (Number(match[3]) * 60 + Number(match[4]) <= Number(match[1]) * 60 + Number(match[2])) {
      alert('End time must be after start time.')
      return
    }

    const currentSlots = workspaceData.profile.availability || []
    const updatedSlots = [
      ...currentSlots,
      { weekday: newDay, startTime, endTime, timezone: workspaceData.profile.timezone || 'Asia/Karachi' },
    ]

    try {
      const res = await api('/mentors/workspace/availability', {
        method: 'PUT',
        body: { availability: updatedSlots },
        token,
      })
      setWorkspaceData((prev) => ({
        ...prev,
        profile: { ...prev.profile, availability: res.availability },
      }))
    } catch (err) {
      alert(err.message || 'Failed to update schedule')
    }
  }

  async function handleRemoveAvailabilitySlot(indexToRemove) {
    if (!workspaceData?.profile || !token) return
    const currentSlots = workspaceData.profile.availability || []
    const updatedSlots = currentSlots.filter((_, idx) => idx !== indexToRemove)
    try {
      const res = await api('/mentors/workspace/availability', {
        method: 'PUT',
        body: { availability: updatedSlots },
        token,
      })
      setWorkspaceData((prev) => ({
        ...prev,
        profile: { ...prev.profile, availability: res.availability },
      }))
    } catch (err) {
      alert(err.message || 'Failed to remove slot')
    }
  }

  return (
    <div className="space-y-6">
      <Seo
        title={
          workspace
            ? 'Mentor panel | Business Craft Guide'
            : 'Verified SME Mentors & Advisory Directory | Business Craft Guide'
        }
        description="Browse administrator-reviewed Pakistani startup, legal, financial, and operational advisors."
        path={workspace ? '/app/mentor' : '/app/mentors'}
        noindex
      />
      {workspace ? (
        <div className="space-y-4">
          <div className="rounded-3xl bg-pine p-6 text-sand">
            <p className="text-xs uppercase tracking-widest text-amber-200">{user.name}</p>
            <h1 className="mt-2 font-serif text-4xl">
              <UiText text="Mentor panel" />
            </h1>
            <p className="my-3 text-sm">
              {workspaceData?.profile?.title || 'Manage your working hours and assigned consultations.'}
            </p>
            <Link className="text-sm underline" to="/app/mentors">
              <UiText text="Browse the mentor directory →" />
            </Link>
          </div>
          {workspaceError ? (
            <Notice>
              {workspaceError}{' '}
              <Link className="underline" to="/app/mentors/onboard">
                <UiText text="Check application status" />
              </Link>
            </Notice>
          ) : (
            !workspaceData && (
              <p role="status">
                <UiText text="Opening mentor workspace…" />
              </p>
            )
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80"> <UiText text={"Two-Sided Advisory Marketplace"} /> </p>
            <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100"><UiText text={"Vetted Founder Advisory"} /></h1>
            <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60"> <UiText text={"Browse verified specialists across tax, legal structuring, GTM funnels, and lean factory operations. Booking opens after payment processing and cancellation workflows are configured."} /> </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab('marketplace')}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                activeTab === 'marketplace'
                  ? 'bg-pine text-sand dark:bg-moss'
                  : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
              }`}
            >
              <Users size={16} />
              <UiText text="Mentor Directory" />
            </button>
            <button
              onClick={() => setActiveTab('my-sessions')}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                activeTab === 'my-sessions'
                  ? 'bg-pine text-sand dark:bg-moss'
                  : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
              }`}
            >
              <Calendar size={16} /> <UiText text={"My Sessions ("} />{myBookings.length})
            </button>
            {canMentor ? (
              <Link
                className="flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm dark:text-sand"
                to="/app/mentor"
              >
                <Briefcase size={16} />
                <UiText text="Mentor panel" />
              </Link>
            ) : (
              user.role !== 'admin' && (
                <Link
                  className="flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm dark:text-sand"
                  to="/app/mentors/onboard"
                >
                  <Briefcase size={16} />
                  <UiText text="Mentor application" />
                </Link>
              )
            )}
          </div>
        </div>
      )}
      {paymentNotice ? <Notice>{paymentNotice}</Notice> : null}

      {activeTab === 'marketplace' && (
        <>
          {/* Quality Floor & Escrow Banner */}
          <div className="rounded-2xl border border-line bg-sand/60 p-4 dark:border-white/10 dark:bg-white/5">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink/70 dark:text-sand/70">
              <span className="flex items-center gap-2 font-medium text-pine dark:text-moss">
                <ShieldCheck size={16} /> <UiText text={"4.3+ Mentor Quality Floor Guarantee"} /> </span>
              <span>
                <UiText text="Consultations require a configured payment provider before booking is enabled." />
              </span>
              <span className="flex items-center gap-1 font-semibold text-ink dark:text-sand">
                <Clock size={14} /> <UiText text={"Pre-call briefs are compiled for saved bookings"} /> </span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Filter size={15} className="text-ink/40 dark:text-sand/40" />
              {domains.map((d) => (
                <button
                  key={d}
                  onClick={() => setSelectedDomain(d)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    selectedDomain === d
                      ? 'bg-pine text-sand dark:bg-moss'
                      : 'bg-paper text-ink/70 hover:bg-sand dark:bg-white/10 dark:text-sand/70 dark:hover:bg-white/15'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <div className="relative min-w-[240px]">
              <Search size={15} className="absolute left-3 top-2.5 text-ink/40 dark:text-sand/40" />
              <input
                type="text"
                placeholder={translateStaticUi("Search advisors, skills, topics...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full border border-line bg-paper py-2 pl-9 pr-4 text-xs text-ink placeholder-ink/40 transition focus:border-pine focus:outline-none dark:border-white/15 dark:bg-white/10 dark:text-sand dark:placeholder-sand/40"
              />
            </div>
          </div>

          {/* Mentors Grid */}
          {mentorLoadError ? <Notice>{mentorLoadError}</Notice> : null}
          {!bookingEnabled ? (
            <Notice tone="success">
              <UiText text="Mentor profiles are available to browse. Booking is paused until a real payment provider is configured." />
            </Notice>
          ) : null}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {!loading && filteredMentors.length === 0 ? (
              <Panel className="p-6 text-sm text-ink/60 dark:text-sand/60 md:col-span-2 lg:col-span-3">
                {mentorLoadError || 'No verified mentor profiles match these filters.'}
              </Panel>
            ) : null}
            {filteredMentors.map((mentor) => (
              <Panel key={mentor._id} className="flex flex-col justify-between p-5 transition hover:shadow-md">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pine/10 font-serif font-bold text-pine dark:bg-moss/20 dark:text-moss">
                        {mentor.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-serif text-base font-semibold leading-tight dark:text-sand">
                            {mentor.name}
                          </h3>
                          {mentor.isVerified && (
                            <ShieldCheck size={14} className="text-pine dark:text-moss" title="Verified Advisor" />
                          )}
                        </div>
                        <p className="text-xs text-ink/60 dark:text-sand/60">{mentor.domain}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-brass-ink dark:text-yellow-400">
                      <Star size={13} className="fill-current text-brass-ink dark:text-yellow-400" />
                      <span>{mentor.reviewsCount ? mentor.avgRating : <UiText text={"New"} />}</span>
                      {mentor.reviewsCount ? (
                        <span className="text-ink/40 dark:text-sand/40">({mentor.reviewsCount})</span>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-xs font-medium text-ink/80 dark:text-sand/80">{mentor.title}</p>
                  <p className="line-clamp-3 text-xs leading-relaxed text-ink/65 dark:text-sand/60">{mentor.bio}</p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(mentor.expertiseTags || []).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-sand px-2 py-0.5 text-[11px] font-medium text-ink/75 dark:bg-white/10 dark:text-sand/75"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 border-t border-line/60 pt-3 dark:border-white/10">
                  <div className="flex items-center justify-between text-xs text-ink/60 dark:text-sand/60">
                    <span className="flex items-center gap-1">
                      <Briefcase size={12} /> {mentor.experience}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin size={12} /> {mentor.location}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-ink/40 dark:text-sand/40">
                        <UiText text="Advisory Rate" />
                      </span>
                      <div className="font-serif text-base font-semibold text-pine dark:text-green-200">
                        {formatPKR(mentor.hourlyRate)}
                        <span className="text-[11px] font-normal text-ink/50 dark:text-sand/40"> <UiText text={"/ session"} /></span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      disabled={!bookingEnabled}
                      onClick={() => {
                        setSelectedMentor(mentor)
                        setBookingError('')
                      }}
                    >
                      {bookingEnabled ? <UiText text={"Book Session"} /> : <UiText text={"Unavailable"} />}
                    </Button>
                  </div>
                </div>
              </Panel>
            ))}
          </div>
        </>
      )}

      {/* Tab 2: My Sessions */}
      {activeTab === 'my-sessions' && (
        <div className="space-y-4">
          {myBookings.length === 0 ? (
            <Panel className="p-10 text-center">
              <Calendar size={36} className="mx-auto text-ink/30 dark:text-sand/30" />
              <h3 className="mt-3 font-serif text-lg dark:text-sand">
                <UiText text="No Scheduled Advisory Sessions Yet" />
              </h3>
              <p className="mt-1 text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Book an advisory sprint with verified domain mentors to review your financial models, legal agreements, and go-to-market plan."} /> </p>
              <div className="mt-4">
                <Button onClick={() => setActiveTab('marketplace')}>
                  <UiText text="Browse Mentor Directory" />
                </Button>
              </div>
            </Panel>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {myBookings.map((b) => {
                const mentorObj = b.mentor || {}
                const dateStr = b.scheduledStartUtc ? formatDateTimePKT(b.scheduledStartUtc) : 'Scheduled'

                return (
                  <Panel key={b._id} className="p-5 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                              b.paymentStatus === 'CONFIRMED'
                                ? 'bg-moss/20 text-moss'
                                : 'bg-brass/20 text-brass-ink dark:text-yellow-300'
                            }`}
                          >
                            {b.paymentStatus}
                          </span>
                          <h3 className="mt-1 font-serif text-lg font-semibold dark:text-sand">
                            {mentorObj.name || 'Advisory Partner'}
                          </h3>
                          <p className="text-xs text-ink/60 dark:text-sand/60">
                            {mentorObj.title || mentorObj.domain || 'Domain Specialist'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-serif text-sm font-semibold text-pine dark:text-green-200">
                            {formatPKR(b.amountPaid || mentorObj.hourlyRate || 0)}
                          </span>
                          <p className="text-[10px] text-ink/40 dark:text-sand/40">{b.durationMins || 45} <UiText text={"mins"} /></p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-sand p-3 text-xs dark:bg-white/5 space-y-1">
                        <div className="flex items-center gap-2 font-medium text-ink dark:text-sand">
                          <Clock size={14} className="text-pine dark:text-moss" />
                          <span>{dateStr}</span>
                        </div>
                        {b.transactionId && (
                          <div className="text-[10px] font-mono text-ink/50 dark:text-sand/50"> <UiText text={"Ref:"} /> {b.transactionId} ({b.paymentMethod || 'Payment provider'})
                          </div>
                        )}
                        {b.notes && (
                          <p className="text-ink/65 dark:text-sand/60 text-[11px] italic pt-1 border-t border-line/60 dark:border-white/10">
                            {b.notes}
                          </p>
                        )}
                        {b.refundStatus && b.refundStatus !== 'NOT_REQUESTED' ? (
                          <div className="pt-1 text-[11px] text-rust"><UiText text={"Refund request:"} /> {b.refundStatus}</div>
                        ) : null}
                        {b.meetingProvisioningStatus === 'FAILED' ? (
                          <div className="pt-1 text-[11px] text-rust"> <UiText text={"Payment is confirmed; Zoom setup needs administrator attention."} /> </div>
                        ) : null}
                        {b.meetingProvisioningStatus === 'PENDING' ? (
                          <div className="pt-1 text-[11px] text-ink/55"><UiText text={"Zoom room is being prepared."} /></div>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3 dark:border-white/10">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => setViewingBrief(b.sprintBrief || {})}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine underline-offset-4 hover:underline dark:text-moss"
                        >
                          <FileText size={14} />
                          <UiText text="View Pre-Call Brief" />
                        </button>

                        {b.paymentStatus === 'CONFIRMED' && (
                          <button
                            onClick={() => {
                              const ics = buildIcsEvent({
                                uid: b._id,
                                title: `Advisory Session: ${mentorObj.name || 'Mentor'} & Business Craft Guide`,
                                description: `Advisory session with ${mentorObj.name || 'Advisory Partner'}. Notes: ${b.notes || 'Advisory review'}. Video room: ${b.meetingUrl || 'To be provisioned'}`,
                                startUtc: b.scheduledStartUtc,
                                durationMins: b.durationMins || 45,
                                location: b.meetingUrl || 'Zoom Video Room',
                              })
                              downloadIcsFile(`advisory-session-${b._id}.ics`, ics)
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine underline-offset-4 hover:underline dark:text-moss"
                            title="Download calendar event file"
                          >
                            <Download size={14} /> <UiText text={"Add to Calendar (.ics)"} /> </button>
                        )}
                      </div>

                      {b.paymentStatus === 'CONFIRMED' && b.meetingUrl ? (
                        <a
                          href={b.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-1.5 text-xs font-medium text-sand shadow transition hover:bg-moss dark:bg-moss dark:hover:bg-pine"
                        >
                          <Video size={13} />
                          <UiText text="Join Live Video Room" />
                        </a>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {b.paymentStatus === 'PENDING_PAYMENT' ? (
                            <Button size="sm" disabled={!bookingEnabled} onClick={() => setPendingBooking(b)}>
                              {bookingEnabled ? <UiText text={"Continue JazzCash checkout"} /> : <UiText text={"Payment unavailable"} />}
                            </Button>
                          ) : null}
                          {b.paymentStatus === 'CONFIRMED' && !b.meetingUrl ? (
                            <span className="text-xs text-ink/55"><UiText text={"Zoom link will appear when provisioned."} /></span>
                          ) : null}
                        </div>
                      )}
                      {['PENDING_PAYMENT', 'CONFIRMED'].includes(b.paymentStatus) &&
                      b.status !== 'COMPLETED' &&
                      b.refundStatus !== 'REQUESTED' &&
                      b.refundStatus !== 'PROCESSING' ? (
                        <div className="flex gap-2">
                          {b.paymentStatus === 'PENDING_PAYMENT' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setReschedulingBooking(b)
                                const { date, time } = pktDateTimeFields(b.scheduledStartUtc)
                                setRescheduleDate(date)
                                setRescheduleTime(time)
                                setRescheduleDuration(b.durationMins || 45)
                                setRescheduleError('')
                              }}
                            >
                              <UiText text="Reschedule" />
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => updateBookingStatus(b, 'CANCELLED')}>
                            {b.paymentStatus === 'CONFIRMED' ? <UiText text={"Request cancellation/refund"} /> : <UiText text={"Cancel reservation"} />}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </Panel>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Mentor Management Workspace */}
      {workspace && workspaceData && activeTab === 'mentor-portal' && (
        <div className="space-y-6">
          {/* Stats Bar */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Panel className="p-5">
              <span className="text-xs uppercase tracking-wider text-ink/50 dark:text-sand/50">
                <UiText text="Total Consultations" />
              </span>
              <p className="mt-1 font-serif text-3xl font-bold text-pine dark:text-sand">
                {workspaceData?.stats?.totalConsultations || 0}
              </p>
            </Panel>
            <Panel className="p-5">
              <span className="text-xs uppercase tracking-wider text-ink/50 dark:text-sand/50">
                <UiText text="Confirmed Sessions" />
              </span>
              <p className="mt-1 font-serif text-3xl font-bold text-moss">
                {workspaceData?.stats?.confirmedCount || 0}
              </p>
            </Panel>
            <Panel className="p-5">
              <span className="text-xs uppercase tracking-wider text-ink/50 dark:text-sand/50">
                <UiText text="Mentor earnings" />
              </span>
              <p className="mt-1 font-serif text-3xl font-bold text-brass-ink dark:text-yellow-300">
                {formatPKR(workspaceData?.stats?.totalEarnings || 0)}
              </p>
            </Panel>
          </div>

          {/* Availability Schedule Manager */}
          <Panel className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 dark:border-white/10">
              <div>
                <h3 className="font-serif text-xl font-bold dark:text-sand">
                  <UiText text="Working Hours & Availability" />
                </h3>
                <p className="text-xs text-ink/60 dark:text-sand/60">
                  <UiText text="Manage your recurring weekly appointment slots published to founders." />
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {(workspaceData?.profile?.availability || []).map((slot, i) => {
                const day = slot.weekday || slot.dayOfWeek || 'Weekday'
                const range =
                  slot.startTime && slot.endTime
                    ? `${slot.startTime} - ${slot.endTime}`
                    : slot.timeSlot?.replace(/\s*UTC\s*/i, '') || 'Scheduled'
                return (
                  <div
                    key={i}
                    className="inline-flex items-center gap-2 rounded-xl border border-line bg-sand/60 px-3 py-2 text-xs font-medium text-ink dark:border-white/10 dark:bg-white/5 dark:text-sand"
                  >
                    <span>
                      <strong>{day}:</strong> {range}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAvailabilitySlot(i)}
                      aria-label={`Remove ${day} ${range}`}
                      className="rounded-full p-0.5 text-ink/40 hover:bg-black/5 hover:text-rust dark:text-sand/40 dark:hover:bg-white/10 dark:hover:text-red-300"
                    >
                      <X size={12} />
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 pt-3 border-t border-line/60 dark:border-white/10">
              <select
                aria-label={translateStaticUi("Working day")}
                value={newDay}
                onChange={(e) => setNewDay(e.target.value)}
                className="rounded-lg border border-line bg-paper px-3 py-1.5 text-xs text-ink dark:border-white/15 dark:bg-white/10 dark:text-sand"
              >
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label={translateStaticUi("Working hours")}
                value={newTimeSlot}
                onChange={(e) => setNewTimeSlot(e.target.value)}
                placeholder="e.g. 14:00 - 15:00"
                className="rounded-lg border border-line bg-paper px-3 py-1.5 text-xs text-ink dark:border-white/15 dark:bg-white/10 dark:text-sand"
              />
              <Button size="sm" onClick={handleAddAvailabilitySlot}>
                <Plus size={14} />
                <UiText text="Add Slot" />
              </Button>
            </div>
          </Panel>

          {/* Upcoming Consultations Table */}
          <Panel className="p-6">
            <h3 className="font-serif text-xl font-bold dark:text-sand">
              <UiText text="Assigned Consultations" />
            </h3>
            <div className="mt-4 divide-y divide-line/60 dark:divide-white/10">
              {(workspaceData?.consultations || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-ink/50 dark:text-sand/50">
                  <UiText text="No consultation appointments requested yet." />
                </p>
              ) : (
                workspaceData.consultations.map((c) => (
                  <div key={c._id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-pine dark:text-sand">
                        {c.sprintBrief?.businessName || 'Founder Venture'}
                      </div>
                      <div className="text-[11px] text-ink/60 dark:text-sand/60">
                        {formatDateTimePKT(c.scheduledStartUtc)} ({c.durationMins || 45} <UiText text={"mins)"} /> </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-pine/10 px-2 py-0.5 text-[10px] font-semibold text-pine dark:bg-moss/20 dark:text-moss">
                        {c.paymentStatus}
                      </span>
                      <button
                        onClick={() => setViewingBrief(c.sprintBrief || {})}
                        className="rounded border border-line px-2.5 py-1 text-xs hover:border-pine dark:border-white/15"
                      >
                        <UiText text="Review Pre-Call Brief" />
                      </button>
                      {c.paymentStatus === 'CONFIRMED' && c.meetingUrl ? (
                        <a
                          href={c.meetingHostUrl || c.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded bg-pine px-3 py-1 text-xs text-sand hover:bg-moss dark:bg-moss dark:hover:bg-pine"
                        >
                          <UiText text="Start Room" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-ink/50">
                          <UiText text="Meeting link pending" />
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}

      {/* Booking Step 1 Modal: Date & Objective Form */}
      {selectedMentor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <Panel className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-2xl">
            <button
              onClick={() => setSelectedMentor(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-ink/40 hover:bg-sand hover:text-ink dark:hover:bg-white/10 dark:hover:text-sand"
            >
              <X size={18} />
            </button>

            <div className="border-b border-line pb-4 dark:border-white/10">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-brass-ink dark:text-yellow-400">
                <UiText text="Step 1: Choose Slot & Intake" />
              </span>
              <h2 className="mt-1 font-serif text-2xl dark:text-sand">
                <UiText text="Booking with" />
                {selectedMentor.name}
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60">
                {selectedMentor.title} • {formatPKR(selectedMentor.hourlyRate)} <UiText text={"/ hour"} /> </p>
            </div>

            <form onSubmit={handleBookingInitiate} className="mt-4 space-y-4">
              {bookingError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  {bookingError}
                </div>
              )}

              {/* Mentor Weekly Availability Preview */}
              <div className="rounded-xl border border-line bg-sand/60 p-3 text-xs dark:border-white/10 dark:bg-white/5">
                <span className="font-semibold text-ink dark:text-sand"> <UiText text={"Regular availability ("} />{selectedMentor.timezone || 'Asia/Karachi'})
                </span>
                <div className="mt-1 flex flex-wrap gap-2 text-ink/70 dark:text-sand/70">
                  {(selectedMentor.availability || selectedMentor.availabilitySlots || []).map((slot, i) => (
                    <span key={i} className="rounded bg-paper px-2 py-0.5 text-[11px] dark:bg-white/10">
                      {slot.weekday || slot.dayOfWeek}:{' '}
                      {slot.startTime && slot.endTime
                        ? `${slot.startTime} - ${slot.endTime}`
                        : slot.timeSlot?.replace(/\s*UTC\s*/i, '') || 'N/A'}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Session Date" hint="Select preferred day">
                  <input
                    type="date"
                    className={inputClass}
                    value={bookingDate}
                    min={pktDateTimeFields(Date.now()).date}
                    onChange={(e) => setBookingDate(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Time Slot (PKT)" hint="15-minute intervals">
                  <input
                    type="time"
                    step={900}
                    className={inputClass}
                    value={sessionTime}
                    onChange={(e) => setSessionTime(e.target.value)}
                    required
                  />
                </Field>
              </div>

              <Field label="Session Duration">
                <div className="flex gap-3">
                  <label className="flex items-center gap-2 text-xs text-ink/80 dark:text-sand/80 cursor-pointer">
                    <input
                      type="radio"
                      name="duration"
                      checked={sessionDuration === 45}
                      onChange={() => setSessionDuration(45)}
                    /> <UiText text={"45-Minute Strategic Sprint"} /> </label>
                  <label className="flex items-center gap-2 text-xs text-ink/80 dark:text-sand/80 cursor-pointer">
                    <input
                      type="radio"
                      name="duration"
                      checked={sessionDuration === 60}
                      onChange={() => setSessionDuration(60)}
                    /> <UiText text={"60-Minute Deep Dive"} /> </label>
                </div>
              </Field>

              <Field label="Primary Advisory Objective" hint="What key milestone or bottleneck do you want solved?">
                <textarea
                  rows={2}
                  className={inputClass}
                  placeholder={translateStaticUi("e.g. Audit our unit economics model and validate our pricing tier before launching sales outreach...")}
                  value={intakeGoal}
                  onChange={(e) => setIntakeGoal(e.target.value)}
                  required
                />
              </Field>

              <Field label="Current Friction Point (Optional)" hint="Where is the team currently stuck?">
                <input
                  className={inputClass}
                  placeholder={translateStaticUi("e.g. Conflicting advice on sole proprietorship vs SMC registration...")}
                  value={intakeBlocker}
                  onChange={(e) => setIntakeBlocker(e.target.value)}
                />
              </Field>

              <label className="flex items-start gap-2 text-xs text-ink/75 dark:text-sand/70 rounded-xl border border-line bg-sand/40 p-2.5 dark:border-white/10 dark:bg-white/5 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={shareSprintBriefConsent}
                  onChange={(e) => setShareSprintBriefConsent(e.target.checked)}
                />
                <div>
                  <span className="font-semibold text-pine dark:text-moss">
                    <UiText text="Include 24-Hour Pre-Call Founder Brief" />
                  </span>
                  <p className="text-[11px] text-ink/60 dark:text-sand/60"> <UiText text={"Dispatches a 1-page summary of your venture profile and verified sprint answers to your mentor 24 hours prior to the session."} /> </p>
                </div>
              </label>

              <label className="flex items-start gap-2 text-xs text-ink/65 dark:text-sand/60">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                  disabled={!bookingTermsUrl}
                />
                <span> <UiText text={"I have read and accept the"} />{' '}
                  <a
                    className="text-pine underline dark:text-moss"
                    href={bookingTermsUrl || undefined}
                    target="_blank"
                    rel="noreferrer"
                  > <UiText text={"session, cancellation, and refund terms"} /> </a>
                  .
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" type="button" onClick={() => setSelectedMentor(null)} disabled={isSubmitting}>
                  <UiText text="Cancel" />
                </Button>
                <Button type="submit" disabled={isSubmitting || !termsAccepted || !bookingEnabled}>
                  {isSubmitting ? <UiText text={"Checking Conflict..."} /> : <UiText text={"Proceed to Payment Checkout"} />}
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {/* Booking Step 2 Modal: Payment Gateway Checkout */}
      {pendingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <Panel className="relative max-h-[90vh] w-full max-w-md overflow-y-auto p-6 shadow-2xl">
            <button
              onClick={() => setPendingBooking(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-ink/40 hover:bg-sand dark:hover:bg-white/10 dark:hover:text-sand"
            >
              <X size={18} />
            </button>

            <div className="border-b border-line pb-4 dark:border-white/10">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-moss">
                <UiText text="Step 2: Payment setup" />
              </span>
              <h2 className="mt-1 font-serif text-2xl font-bold dark:text-sand">
                <UiText text="Checkout & Confirmation" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"You’ll be sent to JazzCash. Your booking is confirmed only after its signed payment response is verified."} /> </p>
            </div>

            <form onSubmit={handlePaymentCheckout} className="mt-4 space-y-4">
              <div className="rounded-xl bg-sand/70 p-4 text-xs dark:bg-white/5 space-y-2">
                {/* Itemized fee breakdown shown BEFORE payment */}
                {(() => {
                  const sessionFee =
                    pendingBooking.mentorPayoutAmount || Math.round((pendingBooking.amountPaid || 0) / 1.15)
                  const platformFee = pendingBooking.platformFeeAmount || pendingBooking.amountPaid - sessionFee
                  return (
                    <>
                      <div className="flex justify-between text-ink/70 dark:text-sand/60">
                        <span><UiText text={"Session fee ("} />{pendingBooking.durationMins} <UiText text={"min):"} /></span>
                        <span>{formatPKR(sessionFee)}</span>
                      </div>
                      <div className="flex justify-between text-ink/70 dark:text-sand/60">
                        <span><UiText text={"Platform fee (15%):"} /></span>
                        <span>{formatPKR(platformFee)}</span>
                      </div>
                      <div className="flex justify-between font-semibold border-t border-line/60 pt-2 dark:border-white/10">
                        <span className="text-ink dark:text-sand"><UiText text={"Total due:"} /></span>
                        <span className="font-serif text-pine dark:text-sand">
                          {formatPKR(pendingBooking.amountPaid)}
                        </span>
                      </div>
                    </>
                  )
                })()}
                <div className="flex justify-between text-ink/60 dark:text-sand/60 text-[11px]">
                  <span>
                    <UiText text="Meeting Room:" />
                  </span>
                  <span><UiText text={"Zoom link appears after payment and meeting setup"} /></span>
                </div>
              </div>

              <Notice><UiText text={"Secure hosted checkout by JazzCash. This page never collects wallet PINs or card details."} /></Notice>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => setPendingBooking(null)}
                  disabled={isProcessingPayment}
                >
                  <UiText text="Cancel" />
                </Button>
                <Button type="submit" disabled={isProcessingPayment}>
                  {isProcessingPayment
                    ? <UiText text={"Verifying Gateway..."} />
                    : `Pay ${formatPKR(pendingBooking.amountPaid)} & Confirm`}
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {/* Pre-Call Brief Viewer Modal */}
      {viewingBrief && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <Panel className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto p-7 shadow-2xl">
            <button
              onClick={() => setViewingBrief(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-ink/40 hover:bg-sand hover:text-ink dark:hover:bg-white/10 dark:hover:text-sand"
            >
              <X size={18} />
            </button>

            <div className="border-b border-line pb-4 dark:border-white/10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pine/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-pine dark:bg-moss/20 dark:text-moss">
                <FileText size={12} /> <UiText text={"Automated 1-Page Pre-Call Brief"} /> </span>
              <h2 className="mt-2 font-serif text-2xl font-bold dark:text-sand">
                {viewingBrief.businessName || 'Founder Venture'}
              </h2>
              <div className="mt-1 flex flex-wrap gap-3 text-xs text-ink/60 dark:text-sand/60">
                <span> <UiText text={"Industry:"} /> <strong>{viewingBrief.industry || 'Technology'}</strong>
                </span>
                <span> <UiText text={"Stage:"} /> <strong>{viewingBrief.stage || 'Validation'}</strong>
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-5">
              {/* Key Highlights */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  <UiText text="Session Highlights" />
                </h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(viewingBrief.keyHighlights || []).map((h, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-line bg-sand px-2.5 py-1 text-xs text-ink/80 dark:border-white/10 dark:bg-white/5 dark:text-sand/80"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              {/* Compiled Sprint Card Micro-Answers */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60"> <UiText text={"Founder Sprint Micro-Answers"} /> </h4>
                {viewingBrief.sprintAnswersSummary && Object.keys(viewingBrief.sprintAnswersSummary).length > 0 ? (
                  <div className="mt-2 space-y-3">
                    {Object.entries(viewingBrief.sprintAnswersSummary).map(([taskTitle, answers]) => (
                      <div
                        key={taskTitle}
                        className="rounded-xl border border-line bg-paper p-3 text-xs dark:border-white/10 dark:bg-white/5"
                      >
                        <h5 className="font-semibold text-pine dark:text-moss">{taskTitle}</h5>
                        <div className="mt-2 space-y-1.5">
                          {Object.entries(answers).map(([key, val]) => (
                            <div key={key} className="flex flex-col sm:flex-row sm:items-baseline gap-1 text-[11px]">
                              <span className="font-medium text-ink/60 dark:text-sand/60 capitalize">
                                {key.replace(/_/g, ' ')}:
                              </span>
                              <span className="text-ink dark:text-sand">{String(val)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-ink/50 dark:text-sand/50 italic"> <UiText text={"Founder has not yet filled Sprint Cards in the Roadmap. All initial intake answers will be refreshed automatically as tasks are completed."} /> </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-line/60 pt-4 dark:border-white/10">
              <Button onClick={() => setViewingBrief(null)}>
                <UiText text="Close Brief" />
              </Button>
            </div>
          </Panel>
        </div>
      )}

      {/* Reschedule Modal */}
      {reschedulingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <Panel className="relative max-h-[90vh] w-full max-w-md overflow-y-auto p-6 shadow-2xl">
            <button
              onClick={() => setReschedulingBooking(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-ink/40 hover:bg-sand hover:text-ink dark:hover:bg-white/10 dark:hover:text-sand"
            >
              <X size={18} />
            </button>

            <div className="border-b border-line pb-4 dark:border-white/10">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-moss">
                <UiText text="Reschedule Session" />
              </span>
              <h2 className="mt-1 font-serif text-2xl dark:text-sand">
                <UiText text="Change Consultation Time" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Select a new slot for your session with"} /> {reschedulingBooking.mentor?.name || 'Mentor'}.
              </p>
            </div>

            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
              {rescheduleError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  {rescheduleError}
                </div>
              )}

              <Field label="New Session Date" hint="Select preferred day">
                <input
                  type="date"
                  className={inputClass}
                  value={rescheduleDate}
                  min={pktDateTimeFields(Date.now()).date}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  required
                />
              </Field>

              <Field label="New Time Slot (PKT)" hint="15-minute intervals">
                <input
                  type="time"
                  step={900}
                  className={inputClass}
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  required
                />
              </Field>

              <Field label="Duration">
                <div className="flex gap-3">
                  <label className="flex items-center gap-2 text-xs text-ink/80 dark:text-sand/80 cursor-pointer">
                    <input
                      type="radio"
                      name="rescheduleDuration"
                      checked={rescheduleDuration === 45}
                      onChange={() => setRescheduleDuration(45)}
                    /> <UiText text={"45 Minutes"} /> </label>
                  <label className="flex items-center gap-2 text-xs text-ink/80 dark:text-sand/80 cursor-pointer">
                    <input
                      type="radio"
                      name="rescheduleDuration"
                      checked={rescheduleDuration === 60}
                      onChange={() => setRescheduleDuration(60)}
                    /> <UiText text={"60 Minutes"} /> </label>
                </div>
              </Field>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => setReschedulingBooking(null)}
                  disabled={isRescheduling}
                >
                  <UiText text="Cancel" />
                </Button>
                <Button type="submit" disabled={isRescheduling}>
                  {isRescheduling ? <UiText text={"Rescheduling..."} /> : <UiText text={"Confirm New Time"} />}
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      )}
    </div>
  )
}

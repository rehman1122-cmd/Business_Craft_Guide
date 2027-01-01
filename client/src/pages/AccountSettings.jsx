import { UiText, useI18n } from '../context/I18nContext'
import { useState, useEffect } from 'react'
import { KeyRound, Mail, User, Bell, Laptop, Download, Trash2, CheckCircle2, AlertCircle } from 'lucide-react'
import { api, downloadWithAuth } from '../api'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Panel, inputClass } from '../components/ui'
import { DeleteAccountModal } from '../components/DeleteAccountModal'

const TIMEZONES = [
  'Asia/Karachi',
  'UTC',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Europe/London',
  'America/New_York',
  'Asia/Singapore',
]

export function AccountSettings() {
  const { tr: translateStaticUi } = useI18n()
  const { user, token, accept, updateUser, logout } = useAuth()
  const [activeTab, setActiveTab] = useState('profile') // 'profile' | 'security' | 'notifications' | 'sessions' | 'data'

  // Profile state
  const [name, setName] = useState(user?.name || '')
  const [businessName, setBusinessName] = useState('')
  const [industry, setIndustry] = useState('saas')
  const [stage, setStage] = useState('idea')
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Karachi')
  const [teamSize, setTeamSize] = useState(1)
  const [primaryGoal, setPrimaryGoal] = useState('')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState('')
  const [profileError, setProfileError] = useState('')

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [passwordSuccess, setPasswordSuccess] = useState('')
  const [passwordError, setPasswordError] = useState('')

  // Email change state
  const [newEmail, setNewEmail] = useState('')
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [emailStep, setEmailStep] = useState('request') // 'request' | 'verify'
  const [isChangingEmail, setIsChangingEmail] = useState(false)
  const [emailSuccess, setEmailSuccess] = useState('')
  const [emailError, setEmailError] = useState('')
  const [emailDevNotice, setEmailDevNotice] = useState('')

  // Notifications state
  const [statutoryReminders, setStatutoryReminders] = useState(true)
  const [sessionAlerts, setSessionAlerts] = useState(true)
  const [weeklyDigest, setWeeklyDigest] = useState(false)
  const [isSavingNotifications, setIsSavingNotifications] = useState(false)
  const [notifSuccess, setNotifSuccess] = useState('')

  // Sessions state
  const [sessionError, setSessionError] = useState('')
  const [sessionData, setSessionData] = useState(null)
  const [isLoadingSessions, setIsLoadingSessions] = useState(false)
  const [isSigningOutAll, setIsSigningOutAll] = useState(false)
  const [sessionNotice, setSessionNotice] = useState('')

  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    if (!token) return
    api('/users/me/profile', { token })
      .then((res) => {
        if (res.user?.name) setName(res.user.name)
        if (res.user?.timezone) setTimezone(res.user.timezone)
        if (res.user?.notificationPreferences) {
          setStatutoryReminders(Boolean(res.user.notificationPreferences.statutoryReminders))
          setSessionAlerts(Boolean(res.user.notificationPreferences.sessionAlerts))
          setWeeklyDigest(Boolean(res.user.notificationPreferences.weeklyDigest))
        }
        if (res.profile) {
          if (res.profile.businessName) setBusinessName(res.profile.businessName)
          if (res.profile.industry) setIndustry(res.profile.industry)
          if (res.profile.stage) setStage(res.profile.stage)
          if (res.profile.teamSize !== undefined) setTeamSize(res.profile.teamSize)
          if (res.profile.primaryGoal) setPrimaryGoal(res.profile.primaryGoal)
        }
      })
      .catch(() => {})
  }, [token])

  useEffect(() => {
    if (activeTab === 'sessions' && token) {
      loadSessions()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the visible tab or session changes
  }, [activeTab, token])

  async function loadSessions() {
    setIsLoadingSessions(true)
    setSessionError('')
    setSessionNotice('')
    try {
      const data = await api('/users/me/sessions', { token })
      setSessionData(data)
      return true
    } catch {
      setSessionData(null)
      setSessionError('Could not list your signed-in browsers. Try again.')
    } finally {
      setIsLoadingSessions(false)
    }
  }

  async function revokeSession(sid) {
    setSessionNotice('')
    setSessionError('')
    try {
      await api('/users/me/sessions/' + encodeURIComponent(sid), { token, method: 'DELETE' })
      if (await loadSessions()) setSessionNotice('Signed out of that browser.')
    } catch (err) {
      setSessionError(err.message)
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setIsSavingProfile(true)
    setProfileSuccess('')
    setProfileError('')
    try {
      const profileBody = {
        name,
        timezone,
        ...(user.role === 'member' ? {} : { industry, stage, teamSize: Number(teamSize) || 1 }),
      }
      if (user.role !== 'member' && businessName.trim().length >= 2) {
        profileBody.businessName = businessName.trim()
      }
      if (user.role !== 'member' && primaryGoal.trim()) {
        profileBody.primaryGoal = primaryGoal.trim()
      }
      const saved = await api('/users/me/profile', {
        method: 'PUT',
        body: profileBody,
        token,
      })
      updateUser(saved.user)
      setProfileSuccess('Profile parameters updated successfully.')
      setTimeout(() => setProfileSuccess(''), 3000)
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile.')
    } finally {
      setIsSavingProfile(false)
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault()
    setPasswordSuccess('')
    setPasswordError('')

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.')
      return
    }

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.')
      return
    }

    setIsChangingPassword(true)
    try {
      const session = await api('/users/me/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
        token,
      })
      // The server revokes every earlier token; keep this tab signed in with the new pair.
      if (session?.token) accept(session)
      setPasswordSuccess('Password updated successfully. Other active sessions have been signed out.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setPasswordError(err.message || 'Failed to update password.')
    } finally {
      setIsChangingPassword(false)
    }
  }

  async function handleRequestEmailChange(e) {
    e.preventDefault()
    setEmailSuccess('')
    setEmailError('')
    setEmailDevNotice('')
    setIsChangingEmail(true)

    try {
      const res = await api('/users/me/change-email', {
        method: 'POST',
        body: { newEmail, currentPassword: emailCurrentPassword },
        token,
      })
      setEmailStep('verify')
      setEmailSuccess(res.message || 'Verification code sent to new email address.')
      if (res.devCode) {
        setEmailDevNotice(`Dev code: ${res.devCode}`)
      }
    } catch (err) {
      setEmailError(err.message || 'Failed to send verification code.')
    } finally {
      setIsChangingEmail(false)
    }
  }

  async function handleVerifyEmailChange(e) {
    e.preventDefault()
    setEmailSuccess('')
    setEmailError('')
    setIsChangingEmail(true)

    try {
      const session = await api('/users/me/verify-change-email', {
        method: 'POST',
        body: { code: emailOtp.trim() },
        token,
      })
      if (session?.token) accept(session)
      setEmailSuccess('Primary email address updated successfully.')
      setEmailStep('request')
      setNewEmail('')
      setEmailCurrentPassword('')
      setEmailOtp('')
      setEmailDevNotice('')
    } catch (err) {
      setEmailError(err.message || 'Failed to verify new email address.')
    } finally {
      setIsChangingEmail(false)
    }
  }

  async function handleSaveNotifications(e) {
    e.preventDefault()
    setIsSavingNotifications(true)
    setNotifSuccess('')
    try {
      await api('/users/me/profile', {
        method: 'PUT',
        body: {
          notificationPreferences: {
            statutoryReminders,
            sessionAlerts,
            weeklyDigest,
          },
        },
        token,
      })
      setNotifSuccess('Notification preferences saved successfully.')
      setTimeout(() => setNotifSuccess(''), 3000)
    } catch (err) {
      alert(err.message || 'Failed to update notifications.')
    } finally {
      setIsSavingNotifications(false)
    }
  }

  async function handleSignOutAll() {
    if (!window.confirm('Sign out of all devices? This will invalidate your active sessions on other browsers.')) {
      return
    }

    setIsSigningOutAll(true)
    setSessionNotice('')
    try {
      await api('/auth/logout-all', { method: 'POST', token })
      setSessionNotice('All sessions revoked across devices. Redirecting to sign in...')
      setTimeout(() => {
        logout()
      }, 900)
    } catch (err) {
      alert(err.message || 'Failed to revoke sessions.')
    } finally {
      setIsSigningOutAll(false)
    }
  }

  async function handleExportData() {
    setIsExporting(true)
    try {
      await downloadWithAuth('/users/me/export', `business-craft-guide-export-${user?.id || 'account'}.json`, { token })
    } catch (err) {
      alert('Data export failed: ' + (err.message || 'Network error'))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-pine dark:text-moss">
            <UiText text="System Preferences" />
          </span>
          <h1 className="font-serif text-3xl font-bold dark:text-sand">
            <UiText text="Account Settings" />
          </h1>
          <p className="text-sm text-ink/70 dark:text-sand/70"> <UiText text={"Configure your profile, security credentials, notification channels, and data portability."} /> </p>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3 dark:border-white/10">
        {[
          { id: 'profile', label: user.role === 'member' ? 'My profile' : 'Profile & Venture', icon: User },
          { id: 'security', label: 'Security & Access', icon: KeyRound },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'sessions', label: 'Active Sessions', icon: Laptop },
          { id: 'data', label: 'Data & Privacy', icon: Download },
        ].map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                isActive
                  ? 'bg-pine text-sand dark:bg-moss dark:text-ink shadow-sm'
                  : 'bg-paper text-ink/70 hover:bg-sand dark:bg-white/5 dark:text-sand/70 dark:hover:bg-white/10'
              }`}
            >
              <Icon size={14} />
              <UiText text={tab.label} />
            </button>
          )
        })}
      </div>

      {/* TAB 1: PROFILE & VENTURE PARAMETERS */}
      {activeTab === 'profile' && (
        <Panel className="max-w-3xl p-6">
          <div className="border-b border-line pb-4 dark:border-white/10">
            <h2 className="font-serif text-xl font-bold dark:text-sand">
              <UiText text="Account profile" />
            </h2>
            <p className="text-xs text-ink/60 dark:text-sand/60">
              <UiText text="Update your personal details and preferences." />
            </p>
          </div>

          {profileSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-pine/30 bg-pine/10 p-3 text-xs font-semibold text-pine dark:border-moss/40 dark:text-moss">
              <CheckCircle2 size={15} /> {profileSuccess}
            </div>
          )}

          {profileError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rust/30 bg-rust/10 p-3 text-xs font-semibold text-rust dark:text-red-300">
              <AlertCircle size={15} /> {profileError}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Full Name">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                  required
                />
              </Field>

              {user.role !== 'member' && (
                <Field label="Venture / Business Name">
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={translateStaticUi("e.g. VenturePath Logistics")}
                    className={inputClass}
                  />
                </Field>
              )}

              <Field label="Operational Timezone">
                <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass}>
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </Field>

              {user.role !== 'member' && (
                <>
                  <Field label="Team Headcount">
                    <input
                      type="number"
                      min="1"
                      max="500"
                      value={teamSize}
                      onChange={(e) => setTeamSize(e.target.value)}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Industry Sector">
                    <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputClass}>
                      <option value="saas"><UiText text={"Technology & SaaS"} /></option>
                      <option value="ecommerce"><UiText text={"E-Commerce & Retail"} /></option>
                      <option value="service"><UiText text={"Local Services & Agency"} /></option>
                      <option value="manufacturing"><UiText text={"Manufacturing"} /></option>
                      <option value="agri"><UiText text={"AgriTech & Food"} /></option>
                      <option value="health"><UiText text={"Healthcare & Biotech"} /></option>
                      <option value="other"><UiText text={"General Commercial Enterprise"} /></option>
                    </select>
                  </Field>

                  <Field label="Venture Stage">
                    <select value={stage} onChange={(e) => setStage(e.target.value)} className={inputClass}>
                      <option value="idea"><UiText text={"Idea Validation"} /></option>
                      <option value="mvp"><UiText text={"MVP / Prototype"} /></option>
                      <option value="revenue"><UiText text={"Revenue & Scale"} /></option>
                    </select>
                  </Field>
                </>
              )}
            </div>

            {user.role !== 'member' && (
              <Field label="90-Day Core Objective">
                <textarea
                  value={primaryGoal}
                  onChange={(e) => setPrimaryGoal(e.target.value)}
                  placeholder={translateStaticUi("What single measurable outcome does your venture target this quarter?")}
                  rows={3}
                  className={inputClass}
                />
              </Field>
            )}

            <div className="flex justify-end pt-2">
              <Button size="sm" type="submit" disabled={isSavingProfile}>
                {isSavingProfile ? <UiText text={"Saving Changes..."} /> : <UiText text={"Save Parameters"} />}
              </Button>
            </div>
          </form>
        </Panel>
      )}

      {/* TAB 2: SECURITY & ACCESS */}
      {activeTab === 'security' && (
        <div className="grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
          {/* Change Password Form */}
          <Panel className="p-6">
            <div className="border-b border-line pb-4 dark:border-white/10">
              <div className="flex items-center gap-2 text-pine dark:text-moss">
                <KeyRound size={18} />
                <h2 className="font-serif text-lg font-bold dark:text-sand">
                  <UiText text="Change Password" />
                </h2>
              </div>
              <p className="mt-1 text-xs text-ink/60 dark:text-sand/60">
                <UiText text="Updating your password will sign you out of all other active browser sessions." />
              </p>
            </div>

            {passwordSuccess && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-pine/30 bg-pine/10 p-3 text-xs font-semibold text-pine dark:border-moss/40 dark:text-moss">
                <CheckCircle2 size={15} /> {passwordSuccess}
              </div>
            )}

            {passwordError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rust/30 bg-rust/10 p-3 text-xs font-semibold text-rust dark:text-red-300">
                <AlertCircle size={15} /> {passwordError}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
              <Field label="Current Password">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={inputClass}
                  required
                  autoComplete="current-password"
                />
              </Field>

              <Field label="New Password (min 8 characters)">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClass}
                  required
                  autoComplete="new-password"
                  minLength={8}
                />
              </Field>

              <Field label="Confirm New Password">
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputClass}
                  required
                  autoComplete="new-password"
                  minLength={8}
                />
              </Field>

              <div className="flex justify-end pt-2">
                <Button size="sm" type="submit" disabled={isChangingPassword}>
                  {isChangingPassword ? <UiText text={"Updating..."} /> : <UiText text={"Update Password"} />}
                </Button>
              </div>
            </form>
          </Panel>

          {/* Change Email Form */}
          <Panel className="p-6">
            <div className="border-b border-line pb-4 dark:border-white/10">
              <div className="flex items-center gap-2 text-pine dark:text-moss">
                <Mail size={18} />
                <h2 className="font-serif text-lg font-bold dark:text-sand">
                  <UiText text="Change Primary Email" />
                </h2>
              </div>
              <p className="mt-1 text-xs text-ink/60 dark:text-sand/60">
                <UiText text="Current email:" />
                <strong className="text-ink dark:text-sand">{user?.email}</strong>
              </p>
            </div>

            {emailSuccess && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-pine/30 bg-pine/10 p-3 text-xs font-semibold text-pine dark:border-moss/40 dark:text-moss">
                <CheckCircle2 size={15} /> {emailSuccess}
              </div>
            )}

            {emailDevNotice && <div className="mt-2 text-xs font-semibold text-moss">{emailDevNotice}</div>}

            {emailError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rust/30 bg-rust/10 p-3 text-xs font-semibold text-rust dark:text-red-300">
                <AlertCircle size={15} /> {emailError}
              </div>
            )}

            {emailStep === 'request' ? (
              <form onSubmit={handleRequestEmailChange} className="mt-4 space-y-3">
                <Field label="New Email Address">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={translateStaticUi("founder@newdomain.com")}
                    className={inputClass}
                    required
                  />
                </Field>

                <Field label="Current Password" hint="Required for account security">
                  <input
                    type="password"
                    value={emailCurrentPassword}
                    onChange={(e) => setEmailCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                    required
                  />
                </Field>

                <div className="flex justify-end pt-2">
                  <Button size="sm" type="submit" disabled={isChangingEmail || !newEmail || !emailCurrentPassword}>
                    {isChangingEmail ? <UiText text={"Sending Code..."} /> : <UiText text={"Send Verification Code"} />}
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyEmailChange} className="mt-4 space-y-3">
                <Field label="6-Digit Verification Code">
                  <input
                    type="text"
                    value={emailOtp}
                    onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={translateStaticUi("Enter code sent to new email")}
                    className={inputClass}
                    maxLength={6}
                    required
                  />
                </Field>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailStep('request')
                      setEmailError('')
                      setEmailSuccess('')
                    }}
                    className="text-xs text-ink/60 hover:text-ink dark:text-sand/60 dark:hover:text-sand"
                  >
                    <UiText text="Change target email" />
                  </button>
                  <Button size="sm" type="submit" disabled={isChangingEmail || emailOtp.length < 6}>
                    {isChangingEmail ? <UiText text={"Verifying..."} /> : <UiText text={"Confirm New Email"} />}
                  </Button>
                </div>
              </form>
            )}
          </Panel>
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <Panel className="max-w-2xl p-6">
          <div className="border-b border-line pb-4 dark:border-white/10">
            <h2 className="font-serif text-xl font-bold dark:text-sand">
              <UiText text="Notification Preferences" />
            </h2>
            <p className="text-xs text-ink/60 dark:text-sand/60">
              <UiText text="Manage automatic compliance reminders, consultation alerts, and advisory digests." />
            </p>
          </div>

          {notifSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-pine/30 bg-pine/10 p-3 text-xs font-semibold text-pine dark:border-moss/40 dark:text-moss">
              <CheckCircle2 size={15} /> {notifSuccess}
            </div>
          )}

          <form onSubmit={handleSaveNotifications} className="mt-6 space-y-4">
            <label className="flex items-start gap-3 rounded-xl border border-line bg-sand/40 p-4 transition hover:bg-sand/80 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10">
              <input
                type="checkbox"
                checked={statutoryReminders}
                onChange={(e) => setStatutoryReminders(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-line text-pine focus:ring-pine"
              />
              <div>
                <div className="text-sm font-semibold dark:text-sand">
                  <UiText text="Statutory Compliance Reminders" />
                </div>
                <div className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Receive automated reminders 30, 7, and 1 day before SECP annual returns, PRA filings, and FBR tax deadlines."} /> </div>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-line bg-sand/40 p-4 transition hover:bg-sand/80 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10">
              <input
                type="checkbox"
                checked={sessionAlerts}
                onChange={(e) => setSessionAlerts(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-line text-pine focus:ring-pine"
              />
              <div>
                <div className="text-sm font-semibold dark:text-sand">
                  <UiText text="Advisory & Booking Alerts" />
                </div>
                <div className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Receive booking confirmations, pre-call briefs, and mentor feedback notifications."} /> </div>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-line bg-sand/40 p-4 transition hover:bg-sand/80 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10">
              <input
                type="checkbox"
                checked={weeklyDigest}
                onChange={(e) => setWeeklyDigest(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-line text-pine focus:ring-pine"
              />
              <div>
                <div className="text-sm font-semibold dark:text-sand">
                  <UiText text="Weekly Founder Digest" />
                </div>
                <div className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"A Monday briefing with roadmap milestone momentum and regional SME grant updates."} /> </div>
              </div>
            </label>

            <div className="flex justify-end pt-2">
              <Button size="sm" type="submit" disabled={isSavingNotifications}>
                {isSavingNotifications ? <UiText text={"Saving..."} /> : <UiText text={"Save Preferences"} />}
              </Button>
            </div>
          </form>
        </Panel>
      )}

      {/* TAB 4: ACTIVE SESSIONS */}
      {activeTab === 'sessions' && (
        <Panel className="max-w-2xl p-6">
          <div className="border-b border-line pb-4 dark:border-white/10">
            <h2 className="font-serif text-xl font-bold dark:text-sand">
              <UiText text="Active Devices & Sessions" />
            </h2>
            <p className="text-xs text-ink/60 dark:text-sand/60">
              <UiText text="Check where you’re signed in. Sign out of any browser you don’t recognize." />
            </p>
          </div>

          {sessionError && (
            <p role="alert" className="mt-3 text-sm">
              {sessionError}{' '}
              <button className="underline" onClick={loadSessions}>
                <UiText text="Refresh list" />
              </button>
            </p>
          )}
          {sessionNotice && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-pine/30 bg-pine/10 p-3 text-xs font-semibold text-pine dark:border-moss/40 dark:text-moss">
              <CheckCircle2 size={15} /> {sessionNotice}
            </div>
          )}

          {isLoadingSessions ? (
            <div className="py-8 text-center text-xs text-ink/50 dark:text-sand/50">
              <UiText text="Loading session status..." />
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {sessionData?.sessions?.map((s) => {
                const browser =
                  s.userAgent?.match(/Edg|Firefox|Chrome|Safari/i)?.[0]?.replace('Edg', 'Edge') || 'Browser'
                const device = s.userAgent?.match(/Android|iPhone|iPad|Macintosh|Windows|Linux/i)?.[0]
                return (
                  <div
                    key={s.sid}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4 dark:border-white/10"
                  >
                    <div className="min-w-0 text-sm">
                      <strong className="flex flex-wrap items-center gap-2">
                        <Laptop size={16} />
                        {browser}
                        {device ? ' on ' + device : ''}
                        {s.current ? ' · This browser' : ''}
                      </strong>
                      <p className="mt-2 text-xs break-all">
                        <UiText text="Signed in" />
                        {new Date(s.createdAt).toLocaleString()} · {s.ip}
                      </p>
                    </div>
                    {!s.current && (
                      <Button size="sm" variant="secondary" onClick={() => revokeSession(s.sid)}>
                        <UiText text="Sign out this browser" />
                      </Button>
                    )}
                  </div>
                )
              })}
              {sessionData && !sessionData.sessions?.length && (
                <p><UiText text={"This sign-in predates device tracking. Sign in again to see it here."} /></p>
              )}

              <div className="flex items-center justify-between rounded-xl border border-line p-4 dark:border-white/10">
                <div>
                  <div className="text-sm font-semibold dark:text-sand">
                    <UiText text="Sign Out of All Devices" />
                  </div>
                  <div className="text-xs text-ink/60 dark:text-sand/60">
                    <UiText text="You’ll need to sign in again on every device, including this one." />
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={handleSignOutAll} disabled={isSigningOutAll}>
                  {isSigningOutAll ? <UiText text={"Revoking..."} /> : <UiText text={"Sign Out Everywhere"} />}
                </Button>
              </div>
            </div>
          )}
        </Panel>
      )}

      {/* TAB 5: DATA PORTABILITY & DANGER ZONE */}
      {activeTab === 'data' && (
        <div className="max-w-2xl space-y-6">
          <Panel className="p-6">
            <div className="border-b border-line pb-4 dark:border-white/10">
              <h2 className="font-serif text-xl font-bold dark:text-sand">
                <UiText text="Export Account Data" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Download a complete, machine-readable JSON archive of your venture parameters, sprint decisions, and financial models."} /> </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sand p-4 text-xs dark:bg-white/5">
              <div>
                <div className="font-semibold text-ink dark:text-sand"><UiText text={"Complete Platform Archive (JSON)"} /></div>
                <div className="text-[11px] text-ink/60 dark:text-sand/60"> <UiText text={"Includes venture profile, answered roadmap milestones, CapEx models, and booking history."} /> </div>
              </div>
              <Button size="sm" variant="secondary" onClick={handleExportData} disabled={isExporting}>
                <Download size={14} /> {isExporting ? <UiText text={"Exporting..."} /> : <UiText text={"Export JSON"} />}
              </Button>
            </div>
          </Panel>

          <Panel className="border-rust/30 p-6 dark:border-red-900/30">
            <div className="border-b border-line pb-4 dark:border-white/10">
              <h2 className="font-serif text-xl font-bold text-rust dark:text-red-400">
                <UiText text="Danger Zone" />
              </h2>
              <p className="text-xs text-ink/60 dark:text-sand/60">
                <UiText text="Permanent actions affecting your platform presence and historical records." />
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rust/30 bg-rust/5 p-4 text-xs dark:bg-red-950/20">
              <div>
                <div className="font-semibold text-rust dark:text-red-300">
                  <UiText text="Permanently Delete Account" />
                </div>
                <div className="text-[11px] text-ink/60 dark:text-sand/60"> <UiText text={"Irreversibly remove your account, profile, roadmap progress, and consulting history."} /> </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="text-rust hover:bg-rust/10 dark:text-red-300"
                onClick={() => setShowDeleteModal(true)}
              >
                <Trash2 size={14} />
                <UiText text="Delete Account" />
              </Button>
            </div>
          </Panel>
        </div>
      )}

      {/* Delete Account Modal Component */}
      <DeleteAccountModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} />
    </div>
  )
}

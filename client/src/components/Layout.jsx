import {
  Bell,
  BookOpen,
  Bot,
  Building2,
  Calculator,
  Download,
  FolderOpen,
  Globe,
  Compass,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Moon,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Target,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { api, downloadWithAuth } from '../api'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useI18n, UiText } from '../context/I18nContext'
import { PANEL_HOME, PANEL_LABELS } from '../lib/panels'
import { ROLE_LABELS, formatDateTimePKT } from '../lib/format'
import { Logo } from './Logo'
import { ChatWidget } from './ChatWidget'
import { Button, EmptyState, Field, Panel, inputClass } from './ui'
import { DeleteAccountModal } from './DeleteAccountModal'

const founderLinks = [
  ['/app/studio', 'navStudio', Compass],
  ['/app/advisor', 'navAdvisor', Bot],
  ['/app/roadmap', 'navRoadmap', Target],
  ['/app/toolkits', 'navToolkits', Wrench],
  ['/app/lab', 'navLab', Calculator],
  ['/app/mentors', 'navMentors', Users],
  ['/app/compliance', 'navCompliance', ShieldCheck],
]

const ecosystemLinks = [
  ['/app/models', 'navModels', FolderOpen],
  ['/app/studies', 'navStudies', BookOpen],
  ['/app/outreach', 'navOutreach', Map],
  ['/app/regions', 'navRegions', Building2],
]

export function Layout() {
  const { tr: translateStaticUi } = useI18n()
  const { user, token, logout, updateUser, canMentor } = useAuth()
  const { dark, toggle } = useTheme()
  const { toggleLang, t } = useI18n()
  const member = user.role === 'member'
  const primaryLinks = [
    [PANEL_HOME[user.role] || '/app', 'panelHome', user.role === 'admin' ? Shield : LayoutDashboard],
    ...founderLinks.filter(([, key]) => !member || ['navToolkits', 'navMentors', 'navAdvisor'].includes(key)),
    ...(!canMentor && user.role !== 'admin' ? [['/app/mentors/onboard', 'navApply', Users]] : []),
    ...(user.role === 'consultant' && canMentor ? [['/app/mentor', 'navMentorPanel', Users]] : []),
  ]
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [notifications, setNotifications] = useState([])
  const seenInSessionIdsRef = useRef(new Set())
  const notificationsContainerRef = useRef(null)

  // Profile Settings Form State
  const [profileName, setProfileName] = useState(user?.name || '')
  const [profileBusinessName, setProfileBusinessName] = useState('')
  const [profileIndustry, setProfileIndustry] = useState('saas')
  const [profileStage, setProfileStage] = useState('idea')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [settingsNotice, setSettingsNotice] = useState('')

  useEffect(() => {
    if (showSettingsModal && token) {
      api('/users/me/profile', { token })
        .then((res) => {
          if (res.user?.name) setProfileName(res.user.name)
          if (res.profile?.businessName) setProfileBusinessName(res.profile.businessName)
          if (res.profile?.industry) setProfileIndustry(res.profile.industry)
          if (res.profile?.stage) setProfileStage(res.profile.stage)
        })
        .catch(() => {})
    }
  }, [showSettingsModal, token])

  useEffect(() => {
    if (token) {
      seenInSessionIdsRef.current.clear()
      api('/compliance/notifications', { token })
        .then((res) => setNotifications(res.notifications || []))
        .catch(() => {})
    } else {
      seenInSessionIdsRef.current.clear()
      setNotifications([])
    }
  }, [token])

  const markNotificationsSeen = useCallback(
    (ids) => {
      if (!token || !Array.isArray(ids) || ids.length === 0) return
      api('/compliance/notifications/mark-seen', {
        method: 'POST',
        body: { ids },
        token,
      }).catch(() => {})
    },
    [token]
  )

  const openNotifications = useCallback(() => {
    setShowNotifications(true)
    const unseenIds = notifications.map((n) => n._id).filter(Boolean)
    const freshIds = unseenIds.filter((id) => !seenInSessionIdsRef.current.has(id))
    freshIds.forEach((id) => seenInSessionIdsRef.current.add(id))
    if (freshIds.length > 0) {
      markNotificationsSeen(freshIds)
    }
  }, [notifications, markNotificationsSeen])

  const closeNotifications = useCallback(() => {
    setShowNotifications(false)
    setNotifications((prev) => prev.filter((n) => n._id && !seenInSessionIdsRef.current.has(n._id)))
  }, [])

  function dismissNotification(id, idx) {
    if (id && !seenInSessionIdsRef.current.has(id)) {
      seenInSessionIdsRef.current.add(id)
      markNotificationsSeen([id])
    }
    setNotifications((prev) => prev.filter((item, itemIdx) => (id ? item._id !== id : itemIdx !== idx)))
  }

  function clearAllNotifications() {
    const ids = notifications.map((n) => n._id).filter(Boolean)
    const unrecordedIds = ids.filter((id) => !seenInSessionIdsRef.current.has(id))
    unrecordedIds.forEach((id) => seenInSessionIdsRef.current.add(id))
    if (unrecordedIds.length > 0) {
      markNotificationsSeen(unrecordedIds)
    }
    setNotifications([])
    setShowNotifications(false)
  }

  useEffect(() => {
    if (!showNotifications) return
    function handleOutsideClick(e) {
      if (notificationsContainerRef.current && !notificationsContainerRef.current.contains(e.target)) {
        closeNotifications()
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') closeNotifications()
    }
    document.addEventListener('mousedown', handleOutsideClick)
    window.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      window.removeEventListener('keydown', handleEscape)
    }
  }, [showNotifications, closeNotifications])

  function signOut() {
    logout()
    navigate('/')
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setIsSavingProfile(true)
    setSettingsNotice('')
    try {
      const profileBody = {
        name: profileName,
        industry: profileIndustry,
        stage: profileStage,
      }
      if (profileBusinessName.trim().length >= 2) {
        profileBody.businessName = profileBusinessName.trim()
      }
      const saved = await api('/users/me/profile', {
        method: 'PUT',
        body: profileBody,
        token,
      })
      updateUser(saved.user)
      setSettingsNotice('Account profile updated successfully.')
      setTimeout(() => setSettingsNotice(''), 2500)
    } catch (err) {
      alert(err.message || 'Failed to update profile')
    } finally {
      setIsSavingProfile(false)
    }
  }

  async function handleExportData() {
    try {
      await downloadWithAuth('/users/me/export', `business-craft-guide-export-${user?.id || 'account'}.json`, { token })
    } catch (err) {
      alert('Data export failed: ' + (err.message || 'Network error'))
    }
  }

  function handleDeleteAccount() {
    setShowDeleteModal(true)
  }

  return (
    <div className="min-h-screen bg-sand dark:bg-[#0d1710] lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-[260px] border-r border-white/15 bg-pine text-sand transition overflow-y-auto lg:static ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Logo tone="dark" size={36} />
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label={translateStaticUi("Close menu")}>
            <X size={18} />
          </button>
        </div>

        {/* Section 1: Founder Business Workspace */}
        <div className="px-4 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-sand/50">{t('yourWorkspace')}</span>
        </div>
        <nav className="space-y-0.5 px-3">
          {primaryLinks.map(([to, labelKey, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/app/mentors'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3 py-2 text-sm transition ${
                  isActive ? 'bg-sand text-pine font-medium' : 'text-sand/80 hover:bg-white/10'
                }`
              }
            >
              <Icon size={16} />
              {labelKey === 'panelHome' ? PANEL_LABELS[user.role] : t(labelKey)}
            </NavLink>
          ))}
        </nav>

        {/* Section 2: Organization / Ecosystem Workspace */}
        <div className="mt-6 px-4 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-sand/50">
            {t('ecosystemSection')}
          </span>
        </div>
        <nav className="space-y-0.5 px-3 pb-6">
          {ecosystemLinks
            .filter(([, key]) => !member || !['navModels', 'navOutreach'].includes(key))
            .map(([to, labelKey, Icon]) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-2xl px-3 py-2 text-sm transition ${
                    isActive ? 'bg-sand text-pine font-medium' : 'text-sand/80 hover:bg-white/10'
                  }`
                }
              >
                <Icon size={16} />
                {t(labelKey)}
              </NavLink>
            ))}

          <NavLink
            to="/app/settings"
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-2xl px-3 py-2 text-sm transition ${
                isActive ? 'bg-sand text-pine font-medium' : 'text-sand/80 hover:bg-white/10'
              }`
            }
          >
            <Settings size={16} />
            <UiText text="Account Settings" />
          </NavLink>
        </nav>
      </aside>

      {/* Overlay */}
      {open ? (
        <button
          className="fixed inset-0 z-20 bg-ink/40 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label={translateStaticUi("Close menu overlay")}
        />
      ) : null}

      <div className="min-w-0 flex flex-col min-h-screen">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-line/80 px-4 py-3 dark:border-white/10 dark:bg-[#111b14] lg:px-8">
          <button
            className="rounded-full border border-line bg-paper p-2 dark:border-white/15 dark:bg-white/10 lg:hidden"
            onClick={() => setOpen(true)}
            aria-label={translateStaticUi("Open menu")}
          >
            <Menu size={18} />
          </button>

          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            {/* Language Switcher */}
            <button
              onClick={toggleLang}
              aria-label={t('langSwitchTitle')}
              title={t('langSwitchTitle')}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink/70 transition hover:border-pine hover:text-pine dark:border-white/15 dark:bg-white/10 dark:text-sand/70 dark:hover:border-moss dark:hover:text-moss"
            >
              <Globe size={14} />
              <span>{t('langSwitchLabel')}</span>
            </button>

            {/* Notification Bell */}
            <div className="relative" ref={notificationsContainerRef}>
              <button
                type="button"
                onClick={() => (showNotifications ? closeNotifications() : openNotifications())}
                aria-label={t('notifications')}
                aria-expanded={showNotifications}
                className="relative rounded-full border border-line bg-paper p-2 text-ink/70 transition hover:border-pine hover:text-pine dark:border-white/15 dark:bg-white/10 dark:text-sand/70 dark:hover:border-moss dark:hover:text-moss"
              >
                <Bell size={16} />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rust px-1 text-[9px] font-bold text-white">
                    {notifications.length}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border border-line bg-paper p-4 shadow-xl dark:border-white/10 dark:bg-[#152319] sm:w-96">
                  <div className="flex items-center justify-between border-b border-line pb-2 dark:border-white/10">
                    <span className="text-xs font-semibold uppercase tracking-wider text-pine dark:text-moss">
                      {t('notifications')} ({notifications.length})
                    </span>
                    <div className="flex items-center gap-2">
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearAllNotifications}
                          className="text-[11px] font-medium text-pine hover:underline dark:text-moss"
                        > <UiText text={"Clear all"} /> </button>
                      )}
                      <button
                        type="button"
                        onClick={closeNotifications}
                        aria-label={translateStaticUi("Close notifications")}
                        className="text-ink/40 hover:text-ink dark:text-sand/40 dark:hover:text-sand"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <EmptyState title={t('notifications')} description={t('noNotifications')} />
                    ) : (
                      notifications.map((n, idx) => (
                        <div
                          key={n._id || idx}
                          className="group relative rounded-xl border border-line/60 bg-sand/30 p-2.5 pr-7 text-xs dark:border-white/10 dark:bg-white/5"
                        >
                          <button
                            type="button"
                            onClick={() => dismissNotification(n._id, idx)}
                            aria-label="Dismiss notification"
                            className="absolute right-2 top-2 rounded-full p-0.5 text-ink/35 transition hover:bg-black/5 hover:text-ink dark:text-sand/40 dark:hover:bg-white/10 dark:hover:text-sand"
                          >
                            <X size={12} />
                          </button>
                          <div className="font-semibold text-pine dark:text-green-300">
                            {n.title || n.subject || 'Compliance Notification'}
                          </div>
                          <p className="mt-0.5 text-ink/70 dark:text-sand/70">{n.message || n.text || n.description}</p>
                          {(n.createdAt || n.date) && (
                            <div className="mt-1 text-[10px] text-ink/40 dark:text-sand/40">
                              {formatDateTimePKT(n.createdAt || n.date)}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={toggle}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-full border border-line bg-paper p-2 text-ink/70 transition hover:border-pine hover:text-pine dark:border-white/15 dark:bg-white/10 dark:text-sand/70 dark:hover:border-moss dark:hover:text-moss"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Profile & Settings Trigger */}
            <button
              onClick={() => navigate('/app/settings')}
              aria-label={`Account settings for ${user?.name || 'your account'}`}
              className="text-right hover:opacity-80 transition flex items-center gap-2 rounded-xl border border-line px-2 min-[365px]:px-3 py-1.5 dark:border-white/10 dark:bg-white/5"
            >
              <div className="hidden min-[365px]:block">
                <div className="max-w-24 truncate text-sm font-medium dark:text-sand sm:max-w-52">{user?.name}</div>
                <div className="text-[11px] font-semibold text-pine dark:text-green-200">
                  {ROLE_LABELS[user?.role] || 'Founder'}
                  <span className="hidden sm:inline">{user?.region?.name ? ` · ${user.region.name}` : ''}</span>
                </div>
              </div>
              <Settings size={15} className="text-ink/50 dark:text-sand/50" />
            </button>

            <button
              onClick={signOut}
              className="rounded-full border border-line bg-paper p-2 text-ink/70 dark:border-white/15 dark:bg-white/10 dark:text-sand/70 hover:text-rust"
              aria-label={translateStaticUi("Sign out")}
              title={translateStaticUi("Sign out")}
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 dark:bg-[#0d1710] lg:px-8 lg:py-8 flex flex-col justify-between">
          <div>
            <Outlet />
          </div>
          <footer className="mt-12 border-t border-line/60 pt-4 text-xs text-ink/75 dark:border-white/10 dark:text-sand/75 flex flex-wrap items-center justify-between gap-3">
            <div><UiText text={"Business Craft Guide · Digital Advisory & Mentorship OS"} /></div>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <NavLink to="/terms" className="hover:underline">
                <UiText text="Terms" />
              </NavLink>
              <NavLink to="/privacy" className="hover:underline">
                <UiText text="Privacy" />
              </NavLink>
              <NavLink to="/refund-policy" className="hover:underline">
                <UiText text="Refunds" />
              </NavLink>
              <NavLink to="/faq" className="hover:underline">
                <UiText text="FAQ" />
              </NavLink>
              <NavLink to="/contact" className="hover:underline">
                <UiText text="Support" />
              </NavLink>
              <NavLink to="/about" className="hover:underline">
                <UiText text="About" />
              </NavLink>
            </div>
          </footer>
        </main>
      </div>

      {/* Profile & Account Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <Panel className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-2xl">
            <button
              onClick={() => setShowSettingsModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-ink/40 hover:bg-sand dark:hover:bg-white/10 dark:hover:text-sand"
            >
              <X size={18} />
            </button>

            <div className="border-b border-line pb-4 dark:border-white/10">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-pine dark:text-moss"> <UiText text={"Account & Workspace Settings"} /> </span>
              <h2 className="mt-1 font-serif text-2xl font-bold dark:text-sand"><UiText text={"Profile & Data Portability"} /></h2>
              <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Manage your founder account, export personal records, and configure enterprise parameters."} /> </p>
            </div>

            {settingsNotice && (
              <div className="mt-3 rounded-xl bg-moss/20 p-2.5 text-xs text-moss font-semibold">{settingsNotice}</div>
            )}

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
              <Field label="Full Name">
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className={inputClass}
                  required
                />
              </Field>

              <Field label="Venture / Business Name">
                <input
                  type="text"
                  value={profileBusinessName}
                  onChange={(e) => setProfileBusinessName(e.target.value)}
                  placeholder={translateStaticUi("e.g. VenturePath Logistics")}
                  className={inputClass}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Industry Sector">
                  <select
                    value={profileIndustry}
                    onChange={(e) => setProfileIndustry(e.target.value)}
                    className={inputClass}
                  >
                    <option value="saas"><UiText text={"Technology & SaaS"} /></option>
                    <option value="ecommerce"><UiText text={"E-Commerce & Retail"} /></option>
                    <option value="service"><UiText text={"Local Services & Agency"} /></option>
                    <option value="manufacturing"><UiText text={"Manufacturing"} /></option>
                    <option value="agri"><UiText text={"AgriTech & Food"} /></option>
                  </select>
                </Field>

                <Field label="Business Stage">
                  <select value={profileStage} onChange={(e) => setProfileStage(e.target.value)} className={inputClass}>
                    <option value="idea"><UiText text={"Idea Validation"} /></option>
                    <option value="mvp"><UiText text={"MVP / Prototype"} /></option>
                    <option value="revenue"><UiText text={"Revenue & Scale"} /></option>
                  </select>
                </Field>
              </div>

              <div className="flex justify-end pt-2">
                <Button size="sm" type="submit" disabled={isSavingProfile}>
                  {isSavingProfile ? <UiText text={"Saving..."} /> : <UiText text={"Save Profile Changes"} />}
                </Button>
              </div>
            </form>

            {/* Data Portability & GDPR Section */}
            <div className="mt-6 border-t border-line/60 pt-4 dark:border-white/10 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-sand/70"> <UiText text={"Data Rights & Portability"} /> </h4>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sand p-3 text-xs dark:bg-white/5">
                <div>
                  <div className="font-semibold text-ink dark:text-sand"><UiText text={"Export Complete Account Data (JSON)"} /></div>
                  <div className="text-[11px] text-ink/60 dark:text-sand/60"> <UiText text={"Download full archive of roadmap tasks, business plan, and session briefs."} /> </div>
                </div>
                <Button size="sm" variant="secondary" onClick={handleExportData}>
                  <Download size={14} /> <UiText text={"Export JSON"} /> </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rust/30 bg-rust/5 p-3 text-xs dark:bg-red-950/20">
                <div>
                  <div className="font-semibold text-rust dark:text-red-300"><UiText text={"Delete Account & Records"} /></div>
                  <div className="text-[11px] text-ink/60 dark:text-sand/60"> <UiText text={"Permanently wipe your account and all stored enterprise records."} /> </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rust hover:bg-rust/10 dark:text-red-300"
                  onClick={handleDeleteAccount}
                >
                  <Trash2 size={14} />
                  <UiText text="Delete Account" />
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* Delete Account Modal Component */}
      <DeleteAccountModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} />

      <ChatWidget />
    </div>
  )
}

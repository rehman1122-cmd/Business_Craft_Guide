import { UiText, useI18n } from '../context/I18nContext'
import { LanguageToggle } from '../components/LanguageToggle'
import { GoogleSignIn } from '../components/GoogleSignIn'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { api } from '../api'
import { Button, Field, Notice, inputClass } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { Logo } from '../components/Logo'
import { SecurityCheck } from '../components/SecurityCheck'
import { VerifyEmail } from '../components/VerifyEmail'
import { Seo } from '../components/Seo'

export function Register() {
  const { user, accept } = useAuth()
  const { dark, toggle } = useTheme()
  const { tr, lang } = useI18n()
  const [regions, setRegions] = useState([])
  const [loadingRegions, setLoadingRegions] = useState(true)
  const [error, setError] = useState('')
  const [verification, setVerification] = useState(null)
  const [busy, setBusy] = useState(false)
  const [securityCheck, setSecurityCheck] = useState({ token: '', answer: '' })
  const [captchaRefresh, setCaptchaRefresh] = useState(0)
  const [form, setForm] = useState({
    accountType: 'founder',
    name: '',
    email: '',
    password: '',
    organization: '',
    phone: '',
    regionId: '',
  })
  const [termsAccepted, setTermsAccepted] = useState(false)

  useEffect(() => {
    api('/regions')
      .then((data) => {
        if (data.regions && data.regions.length > 0) {
          setRegions(data.regions)
          setForm((current) => ({
            ...current,
            regionId: current.regionId || data.regions[0]?.id || '',
          }))
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingRegions(false))
  }, [])

  if (user) return <Navigate to={form.accountType === 'mentor' ? '/app/mentors/onboard' : '/app'} replace />

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (!termsAccepted) {
      setError('You must accept the Terms of Service and Privacy Policy to register.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await api('/auth/register', {
        method: 'POST',
        body: {
          ...form,
          termsAccepted: true,
          securityCheckToken: securityCheck.token,
          securityCheckAnswer: securityCheck.answer,
        },
      })
      if (res.token) accept(res)
      else if (res.requiresVerification) {
        setVerification(res)
        set('password', '')
      }
    } catch (err) {
      setError(err.message)
      if (
        err?.status !== 400 ||
        err?.data?.code === 'INVALID_SECURITY_CHECK' ||
        err?.data?.code === 'SECURITY_CHECK_REQUIRED'
      ) {
        setCaptchaRefresh((n) => n + 1)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-sand dark:bg-[#0d1710]">
      <Seo
        title="Create Account | Business Craft Guide"
        description="Create your Business Craft Guide account to launch and scale your venture with structured 90-day execution roadmaps."
        path="/register"
      />
      {/* Theme toggle */}
      <div className="absolute end-5 top-5 z-10 flex items-center gap-2">
        <LanguageToggle />
        <button
          onClick={toggle}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="rounded-full border border-line bg-paper p-2 text-ink/60 dark:border-white/15 dark:bg-white/10 dark:text-sand/60"
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>

      <div className="mx-auto max-w-xl px-5 py-10">
        <Link to="/" className="inline-block">
          <Logo size={44} />
        </Link>

        {verification ? (
          <div className="mt-6 rounded-3xl bg-paper p-6 dark:bg-white/5 dark:text-sand">
            <VerifyEmail email={form.email} initial={verification} onBack={() => setVerification(null)} />
            <Link className="mt-4 inline-block underline" to="/login">
              <UiText text="Return to sign in" />
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mt-6 font-serif text-4xl text-pine dark:text-green-100">
              <UiText text="Choose your starting point." />
            </h1>
            <p className="mt-2 text-sm text-ink/70 dark:text-sand/60">
              <UiText text="You’ll use the same sign-in page for every account. Only administrators can approve mentors or grant admin access." />
            </p>
            <form
              onSubmit={onSubmit}
              className="mt-6 space-y-4 rounded-[28px] border border-line bg-paper p-6 dark:border-white/10 dark:bg-[#111b14]"
            >
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-pine dark:text-sand">
                  <UiText text="How will you use Business Craft Guide?" />
                </legend>
                <div className="grid gap-2">
                  {[
                    ['member', 'General member', 'Explore tools, research business ideas and find mentors.'],
                    ['founder', 'Founder', 'Plan a business, track finances and build a roadmap.'],
                    ['mentor', 'Apply as a mentor', 'Start as a member and submit your profile for admin review.'],
                  ].map(([type, label, description]) => (
                    <label
                      key={type}
                      className={`flex items-start cursor-pointer rounded-2xl border p-3 gap-3 ${type === form.accountType ? 'border-moss bg-moss/10 dark:border-green-300' : 'border-line dark:border-white/20'}`}
                    >
                      <input
                        className="mt-1 accent-pine"
                        name="accountType"
                        type="radio"
                        value={type}
                        checked={form.accountType === type}
                        onChange={() => set('accountType', type)}
                      />
                      <span className="text-sm text-ink dark:text-sand">
                        <strong>{tr(label)}</strong>
                        <span className="block text-xs mt-1">{tr(description)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {form.accountType === 'founder' && (
                <Field label="Startup / Business name">
                  <input
                    className={inputClass}
                    value={form.organization}
                    onChange={(e) => set('organization', e.target.value)}
                  />
                </Field>
              )}
              <Field label="Phone">
                <input className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} />
              </Field>
              <Field label="Region">
                <select
                  className={inputClass}
                  value={form.regionId}
                  onChange={(e) => set('regionId', e.target.value)}
                  required
                  disabled={loadingRegions}
                >
                  {loadingRegions ? (
                    <option value="">{tr('Loading regions…')}</option>
                  ) : regions.length === 0 ? (
                    <option value="">{tr('No regions found')}</option>
                  ) : (
                    regions.map((region) => (
                      <option key={region.id} value={region.id}>
                        <UiText text={region.name} /> · <UiText text={region.province} />
                      </option>
                    ))
                  )}
                </select>
              </Field>

              {/* Terms Acceptance Checkbox */}
              <div className="flex items-start gap-2.5 pt-1">
                <input
                  id="register-terms"
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-line text-pine focus:ring-pine/30 dark:border-white/20 dark:bg-white/5"
                  required
                />
                <label htmlFor="register-terms" className="text-xs text-ink/75 dark:text-sand/70 leading-relaxed">
                  {lang === 'ur' ? 'میں ' : 'I agree to the '}
                  <Link
                    to="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-pine underline dark:text-moss hover:opacity-80"
                  >
                    {tr('Terms of Service')}
                  </Link>
                  {lang === 'ur' ? ' سے متفق ہوں اور ' : ' and acknowledge the '}
                  <Link
                    to="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-pine underline dark:text-moss hover:opacity-80"
                  >
                    {tr('Privacy Policy')}
                  </Link>
                  {lang === 'ur' ? ' کو تسلیم کرتا ہوں' : ''}.
                  {/* TODO(legal): needs lawyer review before production launch */}
                </label>
              </div>

              <GoogleSignIn
                busy={busy}
                setBusy={setBusy}
                onSession={accept}
                registration={{
                  accountType: form.accountType,
                  regionId: form.regionId,
                  organization: form.organization,
                  phone: form.phone,
                  termsAccepted,
                }}
              />
              <h2 className="text-sm font-semibold">
                <UiText text="Register with email" />
              </h2>
              <Field label="Your name">
                <input
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  required
                />
              </Field>
              <Field label="Email">
                <input
                  className={inputClass}
                  type="email"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                  required
                />
              </Field>
              <Field label="Password" hint="At least 8 characters">
                <input
                  className={inputClass}
                  type="password"
                  value={form.password}
                  onChange={(e) => set('password', e.target.value)}
                  required
                />
              </Field>
              <SecurityCheck onChange={setSecurityCheck} refreshTrigger={captchaRefresh} disabled={busy} />
              {error ? <Notice>{error}</Notice> : null}

              <Button className="w-full" disabled={busy || !termsAccepted}>
                {tr(busy ? 'Creating account…' : 'Create Account')}
              </Button>
              <p className="text-sm text-ink/60 dark:text-sand/40">
                <UiText text="Already registered?" />{' '}
                <Link className="text-pine underline dark:text-moss" to="/login">
                  {tr('Sign in')}
                </Link>
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

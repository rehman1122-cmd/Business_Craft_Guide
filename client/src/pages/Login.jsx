import { UiText, useI18n } from '../context/I18nContext'
import { LanguageToggle } from '../components/LanguageToggle'
import { GoogleSignIn } from '../components/GoogleSignIn'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Moon, ShieldCheck, Sun } from 'lucide-react'
import { api } from '../api'
import { Notice, Button, Field, inputClass } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { Logo } from '../components/Logo'
import { SecurityCheck } from '../components/SecurityCheck'
import { VerifyEmail } from '../components/VerifyEmail'
import { Seo } from '../components/Seo'

export function Login() {
  const { user, accept } = useAuth()
  const { dark, toggle } = useTheme()
  const { tr } = useI18n()
  const navigate = useNavigate()

  // Mode: 'password' | 'forgot-password'
  const [authMode, setAuthMode] = useState('password')

  // Password Login State
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Forgot Password State
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [resetCodeSent, setResetCodeSent] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [verification, setVerification] = useState(null)
  const [busy, setBusy] = useState(false)
  const [securityCheck, setSecurityCheck] = useState({ token: '', answer: '' })
  const [captchaRefresh, setCaptchaRefresh] = useState(0)

  if (user) return <Navigate to="/app" replace />

  function refreshCaptchaIfConsumed(err) {
    if (
      err?.status !== 400 ||
      err?.data?.code === 'INVALID_SECURITY_CHECK' ||
      err?.data?.code === 'SECURITY_CHECK_REQUIRED'
    ) {
      setCaptchaRefresh((n) => n + 1)
    }
  }

  // 1. Password Login Submit
  async function onPasswordSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const session = await api('/auth/login', {
        method: 'POST',
        body: {
          email,
          password,
          securityCheckToken: securityCheck.token,
          securityCheckAnswer: securityCheck.answer,
        },
      })
      if (session.requiresAdminCode) {
        setVerification(session)
        setPassword('')
        setAuthMode('verify')
        return
      }
      accept(session)
      navigate('/app')
    } catch (err) {
      if (err.data?.requiresVerification) {
        setVerification(err.data)
        setPassword('')
        setAuthMode('verify')
      } else {
        setError(err.message)
        refreshCaptchaIfConsumed(err)
      }
    } finally {
      setBusy(false)
    }
  }

  // 2. Send Forgot Password Code
  async function onSendResetCode(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await api('/auth/forgot-password', {
        method: 'POST',
        body: {
          email: resetEmail,
          securityCheckToken: securityCheck.token,
          securityCheckAnswer: securityCheck.answer,
        },
      })
      setResetCodeSent(true)
      setNotice(res.message || 'Password reset code dispatched.')
      if (res.devCode) setResetCode(res.devCode)
    } catch (err) {
      setError(err.message || 'Failed to request reset')
      refreshCaptchaIfConsumed(err)
    } finally {
      setBusy(false)
    }
  }

  function restartReset() {
    setResetCodeSent(false)
    setResetCode('')
    setNewPassword('')
    setError('')
    setNotice('')
  }

  function leaveResetFlow() {
    setAuthMode('password')
    setResetCodeSent(false)
    setResetCode('')
    setNewPassword('')
    setError('')
    setNotice('')
  }

  // 3. Submit New Password
  async function onResetPasswordSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await api('/auth/reset-password', {
        method: 'POST',
        body: { email: resetEmail, code: resetCode, otp: resetCode, newPassword },
      })
      if (res.token) {
        accept(res)
        navigate('/app')
        return
      }
      setAuthMode('password')
      setResetCodeSent(false)
      setResetCode('')
      setEmail(resetEmail)
      setPassword(newPassword)
      setNewPassword('')
      setNotice(res.message || 'Password reset successfully. You can now sign in.')
    } catch (err) {
      setError(err.message || 'Failed to reset password')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-sand dark:bg-[#0d1710]">
      <Seo
        title="Sign In | Business Craft Guide"
        description="Sign in to your Business Craft Guide account."
        path="/login"
      />
      {/* Theme toggle — top right */}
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

      <div className="mx-auto grid grid-cols-1 min-h-screen max-w-5xl items-center gap-10 px-5 py-10 lg:grid-cols-2">
        <div>
          <Link to="/" className="inline-block">
            <Logo size={44} />
          </Link>
          <h1 className="mt-6 font-serif text-4xl sm:text-5xl leading-tight text-pine dark:text-green-100">
            <UiText text="Sign in to Business Craft Guide." />
          </h1>
          <p className="mt-3 max-w-md text-ink/70 dark:text-sand/60">
            <UiText text="Use your email and password. Your account role opens the right panel automatically." />
          </p>
          <div className="mt-8 rounded-2xl border border-line bg-paper p-5 dark:border-white/10 dark:bg-white/5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-pine dark:text-moss">
              <ShieldCheck size={18} />
              <UiText text="Account security" />
            </div>
            <p className="text-xs text-ink/70 dark:text-sand/70 leading-relaxed">
              <UiText text="We’ll never ask you to share a sign-in code. You can review signed-in browsers in your account settings." />
            </p>
          </div>
        </div>

        <div className="min-w-0 rounded-[28px] border border-line bg-paper p-6 shadow-card dark:border-white/10 dark:bg-[#111b14]">
          {notice && (
            <div className="mb-4 rounded-xl border border-moss/30 bg-moss/10 p-3 text-xs text-moss font-medium">
              {notice}
            </div>
          )}

          {authMode === 'verify' && (
            <VerifyEmail email={email} initial={verification} onBack={() => setAuthMode('password')} />
          )}
          {/* Mode 1: Password Sign In */}
          {authMode === 'password' && (
            <div className="space-y-4">
              <form onSubmit={onPasswordSubmit}>
                <div className="space-y-4">
                  <Field label="Email">
                    <input
                      className={inputClass}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Password">
                    <input
                      className={inputClass}
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </Field>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('forgot-password')
                        setResetEmail(email)
                        setResetCodeSent(false)
                        setResetCode('')
                        setNewPassword('')
                        setError('')
                        setNotice('')
                      }}
                      className="text-xs text-pine hover:underline dark:text-moss"
                    >
                      <UiText text="Forgot password?" />
                    </button>
                  </div>

                  <SecurityCheck
                    key="login-security-check"
                    onChange={setSecurityCheck}
                    refreshTrigger={captchaRefresh}
                    disabled={busy}
                  />

                  {error ? <Notice>{error}</Notice> : null}
                  <Button className="w-full" disabled={busy}>
                    {tr(busy ? 'Signing in…' : 'Sign in')}
                  </Button>
                </div>

                <p className="mt-4 text-sm text-ink/60 dark:text-sand/40">
                  <UiText text="New here?" />{' '}
                  <Link to="/register" className="text-pine underline dark:text-moss">
                    <UiText text="Create a free account" />
                  </Link>
                </p>
              </form>
              <div className="flex items-center gap-3 pt-1 text-xs text-ink/45 dark:text-sand/45" aria-hidden="true">
                <span className="h-px flex-1 bg-line dark:bg-white/15" />
                <span>
                  <UiText text="or" />
                </span>
                <span className="h-px flex-1 bg-line dark:bg-white/15" />
              </div>
              <section className="rounded-2xl border border-line bg-white/70 px-4 py-4 dark:border-white/10 dark:bg-white/[0.035]">
                <GoogleSignIn
                  busy={busy}
                  setBusy={setBusy}
                  onSession={(session) => {
                    setError('')
                    if (session.requiresAdminCode) {
                      setEmail(session.email)
                      setPassword('')
                      setVerification(session)
                      setAuthMode('verify')
                    } else accept(session)
                  }}
                />
              </section>
            </div>
          )}

          {/* Mode 2: Forgot / Reset Password */}
          {authMode === 'forgot-password' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3 dark:border-white/10">
                <h3 className="font-serif text-lg font-bold dark:text-sand">
                  <UiText text="Reset Password" />
                </h3>
                <button
                  type="button"
                  onClick={leaveResetFlow}
                  className="text-xs text-ink/50 hover:underline flex items-center gap-1"
                >
                  <ArrowLeft size={13} />
                  <UiText text="Back to Sign in" />
                </button>
              </div>

              {!resetCodeSent ? (
                <form onSubmit={onSendResetCode} className="space-y-4">
                  <p className="text-xs text-ink/70 dark:text-sand/60">
                    <UiText text="Enter your account email. We will dispatch a 6-digit verification code to reset your password." />
                  </p>
                  <Field label="Account Email">
                    <input
                      className={inputClass}
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                    />
                  </Field>
                  <SecurityCheck
                    key="forgot-security-check"
                    onChange={setSecurityCheck}
                    refreshTrigger={captchaRefresh}
                    disabled={busy}
                  />
                  {error ? <Notice>{error}</Notice> : null}
                  <Button className="w-full" disabled={busy}>
                    {tr(busy ? 'Sending code...' : 'Send Password Reset Code')}
                  </Button>
                </form>
              ) : (
                <form onSubmit={onResetPasswordSubmit} className="space-y-3">
                  <Field label="6-Digit Reset Code" hint={`Check inbox for ${resetEmail}`}>
                    <input
                      className={`${inputClass} text-center font-mono text-lg tracking-widest`}
                      type="text"
                      maxLength={6}
                      placeholder="123456"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                      required
                    />
                  </Field>
                  <Field label="New Password" hint="At least 8 characters">
                    <input
                      className={inputClass}
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </Field>
                  {error ? <Notice>{error}</Notice> : null}
                  <Button className="w-full" disabled={busy || resetCode.length < 6 || newPassword.length < 8}>
                    {tr(busy ? 'Updating...' : 'Set New Password & Sign In')}
                  </Button>
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={restartReset}
                      className="text-xs text-pine hover:underline dark:text-moss"
                    >
                      <UiText text="Code not received or expired? Request a new code" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

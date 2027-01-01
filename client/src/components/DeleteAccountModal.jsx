import { UiText, useI18n } from '../context/I18nContext'
import { useState, useEffect } from 'react'
import { AlertTriangle, KeyRound, Mail, X } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { Button, Field, inputClass } from './ui'

export function DeleteAccountModal({ isOpen, onClose }) {
  const { tr: translateStaticUi } = useI18n()
  const { token, logout } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState('password') // 'password' | 'email'
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [otpSentNotice, setOtpSentNotice] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    let timer = null
    if (cooldown > 0) {
      timer = setInterval(() => setCooldown((c) => c - 1), 1000)
    }
    return () => {
      if (timer) clearInterval(timer)
    }
  }, [cooldown])

  if (!isOpen) return null

  async function handleSendOtp() {
    setError('')
    setOtpSentNotice('')
    setLoading(true)
    try {
      const res = await api('/users/me/send-deletion-otp', {
        method: 'POST',
        token,
      })
      setCooldown(60)
      setOtpSentNotice(
        res.devCode
          ? `Code sent. Dev mode code: ${res.devCode}`
          : 'A 6-digit verification code has been dispatched to your email address.'
      )
    } catch (err) {
      setError(err.message || 'Failed to send deletion code.')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const body = mode === 'password' ? { password } : { code: code.trim() }
      await api('/users/me/account', {
        method: 'DELETE',
        body,
        token,
      })
      logout()
      navigate('/')
    } catch (err) {
      setError(err.message || 'Account deletion failed. Check your credentials.')
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-rust/40 bg-paper p-6 shadow-2xl dark:border-red-900/40 dark:bg-[#111e16]">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1 text-ink/40 hover:bg-sand dark:hover:bg-white/10 dark:hover:text-sand"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 text-rust dark:text-red-400">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rust/10 dark:bg-red-950/40">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold">
              <UiText text="Permanently Delete Account" />
            </h3>
            <p className="text-xs text-ink/60 dark:text-sand/60">
              <UiText text="This action cannot be reversed." />
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-ink/70 dark:text-sand/70"> <UiText text={"Deleting your account removes your profile, roadmap progress, CapEx models and booking notes. We retain payment records. Your ratings and review text remain visible under “Deleted account”."} /> </p>

        {error && (
          <div className="mt-3 rounded-xl border border-rust/30 bg-rust/10 p-2.5 text-xs font-semibold text-rust dark:border-red-800/40 dark:text-red-300">
            {error}
          </div>
        )}

        {otpSentNotice && (
          <div className="mt-3 rounded-xl border border-pine/30 bg-pine/10 p-2.5 text-xs font-semibold text-pine dark:border-moss/40 dark:text-moss">
            {otpSentNotice}
          </div>
        )}

        <div className="mt-4 flex rounded-xl border border-line bg-sand/60 p-1 dark:border-white/10 dark:bg-white/5">
          <button
            type="button"
            onClick={() => {
              setMode('password')
              setError('')
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
              mode === 'password'
                ? 'bg-paper text-ink shadow-sm dark:bg-white/10 dark:text-sand'
                : 'text-ink/60 hover:text-ink dark:text-sand/60 dark:hover:text-sand'
            }`}
          >
            <KeyRound size={13} />
            <UiText text="Password" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('email')
              setError('')
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
              mode === 'email'
                ? 'bg-paper text-ink shadow-sm dark:bg-white/10 dark:text-sand'
                : 'text-ink/60 hover:text-ink dark:text-sand/60 dark:hover:text-sand'
            }`}
          >
            <Mail size={13} /> <UiText text={"Email Code"} /> </button>
        </div>

        <form onSubmit={handleDelete} className="mt-4 space-y-3">
          {mode === 'password' ? (
            <Field label="Confirm Account Password">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={translateStaticUi("Enter current password")}
                className={inputClass}
                required
                autoComplete="current-password"
              />
            </Field>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium dark:text-sand"><UiText text={"6-Digit Deletion Code"} /></span>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={loading || cooldown > 0}
                  className="text-xs font-semibold text-pine hover:underline disabled:opacity-50 dark:text-moss"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : <UiText text={"Send Code to Email"} />}
                </button>
              </div>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={translateStaticUi("6-digit code")}
                className={inputClass}
                maxLength={6}
                required
              />
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2 pt-2">
            <Button size="sm" variant="ghost" type="button" onClick={onClose} disabled={loading}>
              <UiText text="Cancel" />
            </Button>
            <Button
              size="sm"
              variant="primary"
              type="submit"
              disabled={loading || (mode === 'password' ? !password : code.length < 6)}
              className="bg-rust hover:bg-rust/90 text-white dark:bg-red-700 dark:hover:bg-red-600"
            >
              {loading ? <UiText text={"Deleting Account..."} /> : <UiText text={"Permanently Delete"} />}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

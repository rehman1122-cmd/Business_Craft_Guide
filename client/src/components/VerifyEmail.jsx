import { UiText, useI18n } from '../context/I18nContext'
import { useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Notice, inputClass } from './ui'

export function VerifyEmail({ email, initial, onBack }) {
  const admin = initial.requiresAdminCode
  const { accept } = useAuth()
  const { tr } = useI18n()
  const [code, setCode] = useState('')
  const [info, setInfo] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(resend) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await api(admin ? '/auth/admin/confirm' : resend ? '/auth/resend-code' : '/auth/verify-email', {
        method: 'POST',
        body: admin ? { challengeId: initial.challengeId, code } : resend ? { email } : { email, code },
      })
      if (result.token) accept(result)
      else {
        setInfo(result)
        setCode('')
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit(false)
      }}
    >
      <h2 className="font-serif text-2xl">{tr(admin ? 'Confirm admin sign-in' : 'Verify your email')}</h2>
      <p className="text-sm break-words">{email}</p>
      <Notice tone="success">{info.message}</Notice>
      {import.meta.env.DEV && info.devCode && <p><UiText text={"Local demo code ·"} /> {info.devCode}</p>}
      {!info.requiresSignIn && (
        <Field
          label="Six-digit code"
          hint={
            admin
              ? 'Your code expires in five minutes. To get a new one, go back and sign in again after a minute.'
              : 'Codes expire in 15 minutes. You can request another after one minute.'
          }
        >
          <input
            className={inputClass}
            value={code}
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern="[0-9]{6}"
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          />
        </Field>
      )}
      {error && <Notice>{error}</Notice>}
      {!info.requiresSignIn && (
        <Button disabled={busy || code.length !== 6}>
          <UiText text="Verify and sign in" />
        </Button>
      )}
      <div className="flex flex-wrap gap-2">
        {!admin && !info.requiresSignIn && (
          <Button type="button" variant="secondary" disabled={busy} onClick={() => submit(true)}>
            <UiText text="Resend code" />
          </Button>
        )}
        <Button type="button" variant="ghost" disabled={busy} onClick={onBack}>
          <UiText text="Back" />
        </Button>
      </div>
    </form>
  )
}

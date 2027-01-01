import { UiText, useI18n } from '../context/I18nContext'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { Field, inputClass } from './ui'

let loading
function loadIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      const fail = () => {
        clearTimeout(timeout)
        loading = null
        script.remove()
        reject(new Error('Google sign-in unavailable'))
      }
      const timeout = setTimeout(fail, 10000)
      script.onload = () => {
        clearTimeout(timeout)
        const identity = window.google?.accounts?.id
        if (!identity) return fail()
        resolve(identity)
      }
      script.onerror = fail
      document.head.appendChild(script)
    })
  return loading
}

export function GoogleSignIn({ registration, onSession, busy, setBusy }) {
  const { tr } = useI18n()
  const target = useRef(null)
  const submit = useRef(null)
  const [link, setLink] = useState(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [unavailable, setUnavailable] = useState(false)
  const registrationHint = !registration
    ? ''
    : !registration.regionId
      ? 'Choose your region to continue with Google.'
      : !registration.termsAccepted
        ? 'Review and accept the terms above to continue with Google.'
        : ''
  const blocked = busy || Boolean(registrationHint)

  async function signIn(proof) {
    if (blocked) return
    setError('')
    setBusy(true)
    try {
      const session = await api('/auth/google', {
        method: 'POST',
        body: { ...proof, registration, password: link ? password : undefined },
      })
      if (session.requiresLink) setLink({ proof, email: session.email })
      else onSession(session)
    } catch (err) {
      setError(err.message)
      if (!err.data?.requiresLink) {
        setLink(null)
        setRetry((n) => n + 1)
      }
    } finally {
      setPassword('')
      setBusy(false)
    }
  }
  useEffect(() => {
    submit.current = signIn
  })
  useEffect(() => {
    let active = true
    const node = target.current
    let observer
    setUnavailable(false)
    api('/auth/google/config')
      .then(async ({ clientId, nonce }) => {
        if (!active) return
        if (!clientId) return setUnavailable(true)
        const id = await loadIdentity()
        if (!active) return
        id.initialize({
          client_id: clientId,
          nonce,
          auto_select: false,
          callback: ({ credential }) => {
            if (active) submit.current({ credential, nonce })
          },
        })
        let width = 0
        const render = () => {
          const next = Math.min(360, node.clientWidth)
          if (!active || !next || next === width) return
          width = next
          node.replaceChildren()
          id.renderButton(node, {
            type: 'standard',
            shape: 'pill',
            text: 'continue_with',
            size: 'large',
            width,
          })
        }
        render()
        observer = new ResizeObserver(render)
        observer.observe(node)
      })
      .catch(() => {
        if (active) setUnavailable(true)
      })
    return () => {
      active = false
      observer?.disconnect()
      node.replaceChildren()
    }
  }, [retry])

  return (
    <div className="space-y-2 text-center text-sm">
      {registration && !unavailable && (
        <p role="status">
          {tr(
            registrationHint ||
              'Continue with Google to use your Google name and email. No additional password is required.'
          )}
        </p>
      )}
      <div
        ref={target}
        hidden={Boolean(link) || unavailable}
        inert={blocked ? '' : undefined}
        className={`mx-auto w-full max-w-[360px] ${blocked ? 'pointer-events-none opacity-50' : ''}`}
      />
      {unavailable && (
        <div role="status">
          <p>
            <UiText text="Google sign-in could not load. You can try again or use email." />
          </p>
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => {
              setUnavailable(false)
              setRetry((current) => current + 1)
            }}
          >
            <UiText text="Try Google again" />
          </button>
        </div>
      )}
      {link && (
        <div className="space-y-2 text-left">
          <p> <UiText text={"Link Google to the existing account for"} /> {link.email} <UiText text={"by confirming your Business Craft Guide password once."} /> </p>
          <Field label="Business Craft Guide password">
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (password) signIn(link.proof)
                }
              }}
            />
          </Field>
          <button
            type="button"
            className="font-semibold underline"
            disabled={busy || !password}
            onClick={() => signIn(link.proof)}
          >
            <UiText text="Link account and sign in" />
          </button>
          <button
            type="button"
            className="ml-4 underline"
            disabled={busy}
            onClick={() => {
              setLink(null)
              setPassword('')
              setError('')
            }}
          >
            <UiText text="Cancel" />
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-rust dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}

import { UiText, useI18n } from '../context/I18nContext'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { RotateCw, ShieldCheck } from 'lucide-react'
import { api } from '../api'
import { useTheme } from '../context/ThemeContext'

export function SecurityCheck({ onChange, refreshTrigger = 0, disabled = false }) {
  const inputId = useId()
  const { dark } = useTheme()
  const { tr } = useI18n()
  const [challenge, setChallenge] = useState(null)
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const onChangeRef = useRef(onChange)
  const refreshTimerRef = useRef(null)
  const isMountedRef = useRef(true)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const loadChallenge = useCallback(async () => {
    setLoading(true)
    setFetchError('')
    setAnswer('')
    onChangeRef.current?.({ token: '', answer: '' })

    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current)
      refreshTimerRef.current = null
    }

    try {
      const data = await api('/security-check')
      if (!isMountedRef.current) return
      setChallenge(data)
      const activeToken = data.required === false ? '' : data.challengeToken || ''
      onChangeRef.current?.({ token: activeToken, answer: '' })

      const ttlMs = Math.max(60_000, ((data.expiresInSeconds || 300) - 25) * 1000)
      refreshTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          loadChallenge()
        }
      }, ttlMs)
    } catch (err) {
      if (!isMountedRef.current) return
      setChallenge(null)
      setFetchError(err.message || 'Unable to load security check')
    } finally {
      if (isMountedRef.current) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    isMountedRef.current = true
    loadChallenge()
    return () => {
      isMountedRef.current = false
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
      }
    }
  }, [loadChallenge, refreshTrigger])

  function handleAnswerChange(event) {
    const nextValue = event.target.value.replace(/\s+/g, '').slice(0, 5)
    setAnswer(nextValue)
    const isRequired = challenge?.required !== false
    onChangeRef.current?.({
      token: isRequired || nextValue ? challenge?.challengeToken || '' : '',
      answer: nextValue,
    })
  }

  const isRequired = challenge?.required !== false
  const imageSrc = challenge ? (dark ? challenge.darkImage : challenge.lightImage) : ''

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-xs font-semibold tracking-[0.02em] text-ink/85 dark:text-sand/90">
        <UiText text="Security check (case-sensitive)" />
      </label>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.08fr_1fr]">
        <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-white px-3.5 py-2 transition focus-within:border-pine focus-within:ring-2 focus-within:ring-moss/30 dark:border-white/15 dark:bg-[#191512] dark:focus-within:border-moss">
          <ShieldCheck size={17} className="shrink-0 text-ink/50 dark:text-sand/55" aria-hidden="true" />
          <input
            id={inputId}
            type="text"
            value={answer}
            onChange={handleAnswerChange}
            disabled={disabled}
            maxLength={12}
            required={isRequired}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={tr('Enter code')}
            aria-label={tr('Enter security check code')}
            className="w-full min-w-0 bg-transparent font-mono text-sm tracking-[0.12em] text-ink outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-ink/40 disabled:cursor-not-allowed disabled:opacity-60 dark:text-sand dark:placeholder:text-sand/35"
          />
        </div>

        <div className="flex h-[46px] items-center justify-between gap-2 rounded-2xl border border-line bg-[#faf6ee] pl-2.5 pr-1.5 dark:border-white/15 dark:bg-[#191512]">
          {fetchError ? (
            <button
              type="button"
              onClick={loadChallenge}
              className="flex-1 truncate px-1 text-left text-[11px] font-medium text-rust hover:underline dark:text-red-300"
            >
              {tr('Failed to load · Retry')}
            </button>
          ) : imageSrc ? (
            <img
              src={imageSrc}
              alt="Case-sensitive security check characters"
              draggable={false}
              className="h-10 w-auto min-w-0 flex-1 select-none object-contain"
            />
          ) : (
            <div className="h-5 flex-1 animate-pulse rounded-lg bg-ink/10 dark:bg-white/10" aria-hidden="true" />
          )}

          <button
            type="button"
            onClick={loadChallenge}
            disabled={disabled || loading}
            aria-label={tr('Refresh security check')}
            title={tr('Get a new security check')}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line bg-white/80 text-ink/65 transition hover:border-pine hover:text-pine focus:outline-none focus:ring-2 focus:ring-pine/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.06] dark:text-sand/70 dark:hover:border-moss dark:hover:text-sand"
          >
            <RotateCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>
    </div>
  )
}

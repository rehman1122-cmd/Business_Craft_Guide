import { useEffect } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '../context/I18nContext'

export function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const styles = {
    primary:
      'bg-pine text-sand hover:bg-moss focus:ring-moss/50 dark:bg-moss dark:hover:bg-pine dark:focus:ring-moss/70',
    secondary:
      'border border-pine/30 bg-pine/10 text-pine hover:bg-pine/15 focus:ring-pine/30 dark:border-moss/40 dark:bg-moss/20 dark:text-green-200 dark:hover:bg-moss/30',
    ghost:
      'border border-line bg-paper text-ink hover:bg-white focus:ring-pine/30 dark:border-white/20 dark:bg-white/10 dark:text-sand/90 dark:hover:bg-white/20 dark:focus:ring-white/30',
    danger: 'bg-rust text-white hover:opacity-90 focus:ring-rust/50',
  }
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  }
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size] || sizes.md} ${styles[variant] || styles.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function Field({ label, hint, htmlFor, children, localize = true }) {
  const { tr } = useI18n()
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70 dark:text-sand/70">
        {localize ? tr(label) : label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink/75 dark:text-sand/75">{tr(hint)}</span> : null}
    </label>
  )
}

export const inputClass =
  'w-full rounded-2xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none transition focus:border-pine focus:ring-2 focus:ring-moss/30 dark:border-white/15 dark:bg-[#192f25] dark:text-sand dark:placeholder-sand/70 dark:focus:border-moss dark:focus:ring-moss/40 dark:[color-scheme:dark]'

export function Input({ className = '', ...props }) {
  return <input className={`${inputClass} ${className}`} {...props} />
}

export function Viability({ value }) {
  const { tr } = useI18n()
  const tone = {
    Viable: 'bg-moss/15 text-moss dark:bg-moss/25 dark:text-green-300',
    Marginal: 'bg-brass/20 text-brass-ink dark:bg-brass/20 dark:text-yellow-300',
    Weak: 'bg-ink/10 text-ink/70 dark:bg-white/10 dark:text-sand/60',
    'Not viable': 'bg-rust/15 text-rust dark:bg-rust/25 dark:text-red-300',
  }
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone[value] || 'bg-ink/10 dark:bg-white/10'}`}
    >
      {tr(value)}
    </span>
  )
}

export function Notice({ children, tone = 'error' }) {
  const { tr } = useI18n()
  const styles =
    tone === 'error'
      ? 'border-rust/30 bg-rust/10 text-rust dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-300'
      : 'border-moss/30 bg-moss/10 text-pine dark:border-green-800/50 dark:bg-green-950/40 dark:text-green-300'
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`rounded-2xl border px-4 py-3 text-sm ${styles}`}
    >
      {tr(children)}
    </div>
  )
}

export function Panel({ children, className = '' }) {
  return (
    <section
      className={`rounded-3xl border border-line bg-paper shadow-card dark:border-white/10 dark:bg-white/5 dark:shadow-card-dark ${className}`}
    >
      {children}
    </section>
  )
}

export const Card = Panel

export function Modal({ open, onClose, title, subtitle, eyebrow, children, maxWidth = 'max-w-lg' }) {
  const { tr: translateStaticUi } = useI18n()
  useEffect(() => {
    if (!open) return
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <Panel className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto p-6 shadow-2xl`}>
        <button
          type="button"
          onClick={onClose}
          aria-label={translateStaticUi("Close modal")}
          className="absolute right-4 top-4 rounded-full p-1 text-ink/50 hover:bg-sand hover:text-ink focus:outline-none focus:ring-2 focus:ring-pine/40 dark:text-sand/60 dark:hover:bg-white/10 dark:hover:text-sand"
        >
          <X size={18} />
        </button>

        {(eyebrow || title || subtitle) && (
          <div className="border-b border-line pb-4 pr-8 dark:border-white/10">
            {eyebrow ? (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-pine dark:text-moss">
                {eyebrow}
              </span>
            ) : null}
            {title ? <h2 className="mt-1 font-serif text-2xl font-bold dark:text-sand">{title}</h2> : null}
            {subtitle ? <p className="mt-1 text-xs text-ink/60 dark:text-sand/60">{subtitle}</p> : null}
          </div>
        )}

        {children}
      </Panel>
    </div>
  )
}

export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded-xl bg-ink/10 dark:bg-white/10 ${className}`} />
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <Panel className="p-8 text-center">
      {Icon ? <Icon size={34} className="mx-auto text-ink/30 dark:text-sand/30" /> : null}
      <h3 className="mt-3 font-serif text-lg font-medium text-ink dark:text-sand">{title}</h3>
      {description ? (
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink/60 dark:text-sand/60">{description}</p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </Panel>
  )
}

export function Toast({ message, tone = 'success', onDismiss }) {
  const { tr: translateStaticUi } = useI18n()
  if (!message) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-medium shadow-xl ${
        tone === 'error'
          ? 'border-rust/40 bg-paper text-rust dark:border-red-700/60 dark:bg-[#1a1111] dark:text-red-300'
          : 'border-moss/40 bg-paper text-pine dark:border-moss/50 dark:bg-[#11241a] dark:text-green-200'
      }`}
    >
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={translateStaticUi("Dismiss notification")}
          className="rounded-full p-0.5 opacity-60 hover:opacity-100"
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  )
}

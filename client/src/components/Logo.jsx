import { useI18n } from '../context/I18nContext'
// Business Craft Guide — brand mark + wordmark.
// tone="dark" is for dark backgrounds (sidebar); tone="auto" follows light/dark theme.

export function LogoMark({ size = 40, className = '' }) {
  const { tr } = useI18n()
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={tr('Business Craft Guide logo')}
    >
      <defs>
        <linearGradient id="bcg-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1f6b4a" />
          <stop offset="1" stopColor="#0c3b2e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#bcg-bg)" />
      <rect x="14" y="38" width="8" height="12" rx="2" fill="#f3efe6" />
      <rect x="28" y="30" width="8" height="20" rx="2" fill="#f3efe6" />
      <rect x="42" y="22" width="8" height="28" rx="2" fill="#f3efe6" />
      <path
        d="M12 30 L30 20 L52 9"
        fill="none"
        stroke="#d9b45f"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M46 8 L54 8 L54 16"
        fill="none"
        stroke="#d9b45f"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo({ tone = 'auto', size = 40, tagline = true }) {
  const { tr } = useI18n()
  const name = tone === 'dark' ? 'text-sand' : 'text-pine dark:text-green-300'
  const sub = tone === 'dark' ? 'text-sand/60' : 'text-ink/50 dark:text-sand/50'
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <LogoMark size={size} className="shrink-0" />
      <div className="min-w-0 leading-tight">
        <div className={`truncate font-serif text-base tracking-tight sm:text-xl ${name}`}>
          {tr('Business Craft Guide')}
        </div>
        {tagline ? (
          <div className={`hidden sm:block text-[10px] uppercase tracking-[0.18em] ${sub}`}>
            {tr('Digital Business & Mentorship')}
          </div>
        ) : null}
      </div>
    </div>
  )
}

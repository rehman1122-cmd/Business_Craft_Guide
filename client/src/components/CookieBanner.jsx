import { UiText, useI18n } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'

const STORAGE_KEY = 'bcg_cookie_consent'

export function CookieBanner() {
  const { tr: translateStaticUi } = useI18n()
  const { lang } = useI18n()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      const consent = localStorage.getItem(STORAGE_KEY)
      if (!consent) {
        // Small delay to prevent layout jank on initial mount
        const timer = setTimeout(() => setVisible(true), 800)
        return () => clearTimeout(timer)
      }
    } catch {
      // LocalStorage access restricted in some iframe/sandbox modes
    }
  }, [])

  function saveConsent(type) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ type, timestamp: new Date().toISOString() }))
    } catch {
      // Ignore
    }
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div
      role="region"
      aria-label={translateStaticUi("Cookie consent banner")}
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-4xl animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-paper/95 p-5 shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-[#111e15]/95 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-pine dark:text-green-300">
              <UiText text="Cookie & Privacy Consent" />
            </div>
            <p className="mt-1 text-xs text-ink/75 dark:text-sand/75 leading-relaxed">
              {lang === 'ur'
                ? 'ہم سائن اِن اور ظاہری ترتیبات کے لیے ضروری کوکیز اور مقامی اسٹوریج استعمال کرتے ہیں۔ ہم دوسری ویب سائٹس پر آپ کو ٹریک نہیں کرتے۔ ہماری '
                : 'We utilize strictly necessary cookies and local storage to maintain authenticated founder sessions and visual theme settings. We do not track you across external websites. Review our '}
              <Link to="/privacy" className="font-medium text-pine underline dark:text-moss hover:opacity-80">
                <UiText text="Privacy Policy" />
              </Link>
              {lang === 'ur' ? ' اور ' : ' and '}
              <Link to="/terms" className="font-medium text-pine underline dark:text-moss hover:opacity-80">
                <UiText text="Terms of Service" />
              </Link>
              {lang === 'ur' ? ' دیکھیں۔' : '.'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pt-2 sm:pt-0">
          <button
            type="button"
            onClick={() => saveConsent('essential')}
            className="rounded-full border border-line bg-sand/60 px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand"
          >
            <UiText text="Essential Only" />
          </button>
          <button
            type="button"
            onClick={() => saveConsent('all')}
            className="rounded-full bg-pine px-4 py-1.5 text-xs font-semibold text-sand shadow-sm transition hover:bg-moss dark:bg-moss dark:hover:bg-pine"
          >
            <UiText text="Accept All" />
          </button>
        </div>
      </div>
    </div>
  )
}

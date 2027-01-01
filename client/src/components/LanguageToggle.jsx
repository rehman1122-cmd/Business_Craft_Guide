import { Globe } from 'lucide-react'
import { useI18n } from '../context/I18nContext'

export function LanguageToggle() {
  const { toggleLang, t } = useI18n()
  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={`${t('langSwitchLabel')} — ${t('langSwitchTitle')}`}
      title={t('langSwitchTitle')}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-paper px-3 text-xs font-semibold text-pine transition hover:border-pine dark:border-white/15 dark:bg-white/10 dark:text-sand"
    >
      <Globe size={15} aria-hidden="true" />
      {t('langSwitchLabel')}
    </button>
  )
}

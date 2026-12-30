import { useI18n } from '../context/I18nContext'
import { languages } from '../lib/advisorLanguage'

export function LanguagePicker({ language, setLanguage, disabled, label = 'Response language' }) {
  const { tr } = useI18n()
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-ink dark:text-sand">
      <label className="inline-flex items-center gap-2">
        {tr(label)}
        <select
          dir="ltr"
          className="rounded-lg border border-line bg-paper p-1.5 text-ink dark:bg-[#192f25] dark:text-sand"
          disabled={disabled}
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {languages.map((option) => (
            <option key={option} value={option}>
              {tr(option)}
            </option>
          ))}
        </select>
      </label>
      <span aria-live="polite" dir="auto" className="text-xs">
        {language === 'Urdu'
          ? 'اگلا جواب اردو میں ہوگا۔'
          : language === 'Roman Urdu'
            ? 'Agla jawab Roman Urdu mein hoga.'
            : language === 'English'
              ? tr('Next reply in English.')
              : tr('Matches your question.')}
      </span>
    </div>
  )
}

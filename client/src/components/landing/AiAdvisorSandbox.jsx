import { useI18n } from '../../context/I18nContext'
import { api } from '../../api'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAdvisorLanguage } from '../../lib/advisorLanguage'
import { LanguagePicker } from '../AdvisorLanguage'
import { AdvisorText } from '../AdvisorText'
import { Bot, ChevronRight, Send } from 'lucide-react'

const PRESET_DEMOS = [
  {
    label: 'Business Stress Test',
    prompt: 'Help me assess the risks and key assumptions for a B2B tech business. Ask me for missing details.',
  },
  {
    label: 'Business Ideas',
    prompt: 'Suggest a few business ideas that fit my background and budget. Ask me for missing details.',
  },
  {
    label: 'Specialty Coffee Cafe (15 Lakh PKR)',
    prompt: 'Generate full business plan and CapEx for specialty coffee cafe with 15 lakh capital',
  },
  {
    label: 'Commercial Solar EPC (24 Lakh)',
    prompt: 'Calculate CapEx, net-metering and financial payback for Solar EPC installation business',
  },
  { label: 'D2C Modest Fashion Brand', prompt: 'Give me 90-day launch roadmap and unit economics for clothing brand' },
  {
    label: 'SECP & FBR Incorporation Guide',
    prompt: 'How do I register a Private Limited company with SECP and get an NTN?',
  },
]

export function AiAdvisorSandbox() {
  const { tr } = useI18n()
  const { language, setLanguage } = useAdvisorLanguage()
  const [query, setQuery] = useState(PRESET_DEMOS[0].prompt)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [activePrompt, setActivePrompt] = useState('Business Stress Test')

  async function triggerSandbox(promptText) {
    const text = tr(promptText || query)
    if (!text.trim() || loading) return
    setLoading(true)

    try {
      // api() honours VITE_API_URL, refreshes expired sessions and applies a timeout.
      const data = await api('/advisor/chat', { method: 'POST', body: { message: text, language }, timeoutMs: 60000 })
      setResult({ ...data, language })
    } catch (err) {
      setResult({
        text: `### Advisor Service Notice\n${err?.message || 'Advisor temporarily unavailable. Please try again shortly.'}`,
        suggestions: ['Calculate CapEx feasibility', '90-day launch roadmap'],
      })
    } finally {
      setLoading(false)
    }
  }

  // The listener below is registered once, so it calls the latest triggerSandbox through a ref
  // instead of the stale copy captured on the first render.
  const triggerRef = useRef(triggerSandbox)
  useEffect(() => {
    triggerRef.current = triggerSandbox
  })

  // Runs only when the visitor asks: an automatic demo query on every page load used one of the
  // guest's five daily advisor questions (and a paid provider call) before they typed anything.
  useEffect(() => {
    function handleSelectIdea(e) {
      if (e.detail) {
        setQuery(e.detail)
        setActivePrompt('')
        triggerRef.current(e.detail)
        const el = document.getElementById('ai-sandbox')
        if (el) el.scrollIntoView({ behavior: 'smooth' })
      }
    }
    window.addEventListener('select-business-idea', handleSelectIdea)
    return () => window.removeEventListener('select-business-idea', handleSelectIdea)
  }, [])

  return (
    <div className="overflow-hidden rounded-[32px] border border-line bg-paper shadow-2xl dark:border-white/10 dark:bg-white/5">
      <div className="flex flex-wrap items-center justify-between border-b border-line/70 bg-sand/60 px-6 py-4 dark:border-white/10 dark:bg-white/5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-pine text-sand dark:bg-moss">
            <Bot size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-pine dark:text-green-200">
              <span>{tr('AI Business Advisor')}</span>
            </div>
            <div className="text-[11px] text-ink/50 dark:text-sand/70">
              {tr('Practical planning support · Verify current legal and funding details with official sources')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {result?.provider && (
            <span className="hidden sm:inline-block rounded-full border border-pine/20 bg-pine/5 px-3 py-1 text-[11px] font-medium text-pine dark:border-moss/20 dark:bg-moss/10 dark:text-green-200">
              {result.provider}
            </span>
          )}
          <Link
            to="/register"
            className="rounded-full bg-pine px-4 py-1.5 text-xs font-semibold text-sand shadow-sm transition hover:bg-moss dark:bg-moss dark:hover:bg-pine"
          >
            {tr('Save Model')}
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto border-b border-line/60 bg-paper px-6 py-3 scrollbar-none dark:border-white/10 dark:bg-white/[0.02]">
        <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-ink/50 dark:text-sand/70">
          {tr('Try Live:')}
        </span>
        {PRESET_DEMOS.map((demo) => (
          <button
            key={demo.label}
            type="button"
            onClick={() => {
              setActivePrompt(demo.label)
              triggerSandbox(demo.prompt)
            }}
            disabled={loading}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
              activePrompt === demo.label
                ? 'border-pine bg-pine text-sand dark:border-moss dark:bg-moss'
                : 'border-line bg-white text-ink/75 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand dark:hover:border-green-300/60 dark:hover:bg-white/15'
            }`}
          >
            {tr(demo.label)}
          </button>
        ))}
      </div>

      <div className="relative min-h-[300px] max-h-[460px] overflow-y-auto p-6 text-xs leading-relaxed">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-green-200">
              <Bot size={24} className="animate-spin" />
            </div>
            <div className="mt-4 font-serif text-lg font-medium text-pine dark:text-sand">
              {tr('Preparing an answer…')}
            </div>
            <p className="mt-1 text-xs text-ink/50 dark:text-sand/70">
              {tr('The advisor will state when it needs more information or cannot verify a current fact.')}
            </p>
          </div>
        ) : result ? (
          <div className="space-y-4">
            <AdvisorText
              language={result.language}
              text={result?.text || (result?.message ? '### Advisor Notice\n' + result.message : '')}
            />

            {result.suggestions && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-line/60 pt-4 dark:border-white/10">
                <span className="text-[11px] font-semibold text-ink/50 dark:text-sand/70">
                  {tr('Follow-up inquiries:')}
                </span>
                {result.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={loading}
                    onClick={() => triggerSandbox(s)}
                    className="flex items-center gap-1 rounded-full border border-pine/30 bg-pine/5 px-3 py-1 text-[11px] font-medium text-pine transition hover:bg-pine hover:text-sand dark:border-moss/40 dark:bg-moss/10 dark:text-green-200 dark:hover:bg-moss dark:hover:text-white"
                  >
                    <ChevronRight size={11} className="rtl:rotate-180" /> {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-green-200">
              <Bot size={24} />
            </div>
            <p className="mt-4 max-w-sm text-xs text-ink/60 dark:text-sand/75">
              {tr("Pick a scenario above or type your own question, then press Analyze to see the advisor's answer.")}
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-line/70 bg-sand/40 p-4 dark:border-white/10 dark:bg-white/5">
        <LanguagePicker language={language} setLanguage={setLanguage} disabled={loading} />
        <div className="flex flex-col gap-2 min-[380px]:flex-row">
          <input
            dir="auto"
            aria-label={tr('Ask the AI Business Advisor')}
            value={tr(query)}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                triggerSandbox()
              }
            }}
            placeholder={tr(
              'Type your business idea, industry or capital (e.g. Solar installation firm with 40 lakh PKR)...'
            )}
            className="min-w-0 flex-1 rounded-2xl border border-line bg-white px-4 py-3 text-xs text-ink outline-none transition focus:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand dark:placeholder-sand/65 dark:focus:border-green-300/60"
          />
          <button
            type="button"
            onClick={() => triggerSandbox()}
            disabled={loading || !query.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-pine px-5 py-3 text-xs font-semibold text-sand shadow-sm transition hover:bg-moss disabled:opacity-50 dark:bg-moss dark:hover:bg-pine"
          >
            <span>{tr('Analyze')}</span>
            <Send size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}

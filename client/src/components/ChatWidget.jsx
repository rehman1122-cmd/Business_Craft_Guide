import { useI18n, UiText } from '../context/I18nContext'
import { api } from '../api'
import { useEffect, useRef, useState } from 'react'
import { Bot, Check, ChevronRight, Copy, Maximize2, MessageSquare, Minimize2, Minus, Send, X, Zap } from 'lucide-react'
import { useAdvisorLanguage, welcomeFor, advisorInput, providerLabel } from '../lib/advisorLanguage'
import { LanguagePicker } from './AdvisorLanguage'
import { AdvisorText } from './AdvisorText'
import { useAuth } from '../context/AuthContext'
import { formatChatHistory } from '../lib/format'

const WELCOME = {
  role: 'assistant',
  content:
    '### Welcome to Business Craft AI Advisor\nGet planning support for business ideas, financial assumptions, compliance questions, and roadmaps. Estimates and regulatory guidance should be checked against current official sources.\n\n• **90-Day Roadmaps:** Gated milestones from validation to launch\n• **CapEx planning:** Fixed costs, working capital, and payback estimates\n• **Business plans:** Executive summary, customer segments, pricing, and risks\n• **SECP & FBR questions:** Company incorporation and taxpayer registration\n• **Grants & loans:** Prepare questions and application materials\n\nAsk about your business or choose a prompt below.',
  suggestions: [
    'Suggest business ideas for my background and budget',
    'Help me outline a business plan',
    'Estimate startup costs for a tech business',
    '90-day launch roadmap',
    'How to register SECP company',
  ],
}

const POWER_TOOLS = [
  {
    label: 'All Business Ideas',
    prompt: 'List all high-viability business ideas across all sectors with CapEx and margins',
  },
  { label: 'Full Business Plan', prompt: 'Generate a full business plan with unit economics and risks' },
  {
    label: 'CapEx Feasibility',
    prompt: 'Help me estimate startup costs, working capital, and payback. Ask for missing inputs.',
  },
  { label: '90-Day Roadmap', prompt: 'Give me a week-by-week 90-day execution roadmap' },
  {
    label: 'SME Grants & Loans',
    prompt: 'How can I verify current SME grant and loan eligibility from official sources?',
  },
  { label: 'SECP Registration', prompt: 'How do I register a company with SECP and get an FBR NTN?' },
]

export function ChatWidget() {
  const { tr } = useI18n()
  const { token } = useAuth()
  const { language, setLanguage } = useAdvisorLanguage()
  const [open, setOpen] = useState(false)
  const [minimised, setMinimised] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [conversation, setMessages] = useState([WELCOME])
  const messages = [welcomeFor(language, WELCOME), ...conversation.slice(1)]
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedIndex, setCopiedIndex] = useState(null)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (open && !minimised) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [conversation, loading, open, minimised])

  useEffect(() => {
    if (open && !minimised) {
      setTimeout(() => inputRef.current?.focus(), 150)
    }
  }, [open, minimised])

  async function sendMessage(text) {
    const userText = (text || input).trim()
    if (!userText || loading) return

    setInput('')
    const history = formatChatHistory(messages, { skipInitialAssistant: true })

    setMessages((prev) => [...prev, { role: 'user', content: userText }])
    setLoading(true)

    try {
      const data = await api('/advisor/chat', {
        method: 'POST',
        body: { message: userText, history, language },
        token,
        timeoutMs: 60000,
      })

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.text || data.message || 'No response received.',
          suggestions: data.suggestions,
          provider: data.provider,
          language,
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.message || 'AI advice is unavailable. Check the configured provider and try again.',
          suggestions: ['90-day launch roadmap', 'Calculate CapEx feasibility'],
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  function copyMessage(text, idx) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedIndex(idx)
      setTimeout(() => setCopiedIndex(null), 2000)
    })
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="fixed bottom-5 end-5 z-50 flex flex-col items-end gap-3">
      {/* Chat panel */}
      {open && (
        <div
          className={`flex max-h-[calc(100dvh-6.5rem)] flex-col overflow-hidden rounded-[28px] border border-line bg-paper shadow-2xl transition-all duration-200 dark:border-white/15 dark:bg-[#111e16] ${
            minimised
              ? 'h-14 w-[320px]'
              : expanded
                ? 'h-[640px] w-[92vw] max-w-[560px]'
                : 'h-[520px] w-[90vw] max-w-[390px]'
          }`}
        >
          {/* Executive Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-pine px-4 py-3.5 text-sand dark:bg-[#0c271b]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-moss/30 text-green-200">
                <Bot size={16} />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide">
                  <span>{tr('AI Business Advisor')}</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <div className="text-[10px] text-sand/60">{tr('Business planning and costs')}</div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setExpanded((p) => !p)}
                className="hidden rounded-full p-1.5 text-sand/70 transition hover:bg-white/10 hover:text-sand sm:block"
                aria-label={tr(expanded ? 'Compress' : 'Expand')}
              >
                {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
              <button
                onClick={() => setMinimised((p) => !p)}
                className="rounded-full p-1.5 text-sand/70 transition hover:bg-white/10 hover:text-sand"
                aria-label={tr('Minimise')}
              >
                <Minus size={14} />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-sand/70 transition hover:bg-white/10 hover:text-sand"
                aria-label={tr('Close')}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {!minimised && (
            <>
              {/* Quick Power Tools Toolbar */}
              <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-line/60 bg-sand/60 px-3 py-2 scrollbar-none dark:border-white/10 dark:bg-white/5">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-pine dark:text-green-200 flex items-center gap-1">
                  <Zap size={11} /> {tr('Power:')}
                </span>
                {POWER_TOOLS.map((tool) => (
                  <button
                    key={tool.label}
                    onClick={() => sendMessage(tool.prompt)}
                    disabled={loading}
                    className="shrink-0 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-ink/75 transition hover:border-pine hover:text-pine disabled:opacity-50 dark:border-white/10 dark:bg-white/8 dark:text-sand/80 dark:hover:border-moss dark:hover:text-sand"
                  >
                    {tr(tool.label)}
                  </button>
                ))}
              </div>

              {/* Messages Flow */}
              <div className="flex-1 overflow-y-auto space-y-4 p-4 text-xs leading-relaxed">
                {messages.map((msg, i) => (
                  <div key={i} className="space-y-2">
                    <div className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          msg.role === 'user'
                            ? 'bg-pine text-sand dark:bg-moss'
                            : 'bg-brass/20 text-brass-ink dark:bg-brass/30 dark:text-yellow-200'
                        }`}
                      >
                        {msg.role === 'user' ? tr('You') : <Bot size={13} />}
                      </div>

                      <div className="group relative max-w-[85%]">
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 shadow-sm ${
                            msg.role === 'user'
                              ? 'bg-pine text-sand dark:bg-moss'
                              : 'border border-line bg-white dark:border-white/10 dark:bg-white/8 dark:text-sand'
                          }`}
                        >
                          {msg.role === 'user' ? (
                            <p dir="auto" className="whitespace-pre-wrap">
                              {msg.content}
                            </p>
                          ) : (
                            <AdvisorText text={msg.content} language={msg.language} />
                          )}
                          {msg.role === 'assistant' && msg.provider && (
                            <p className="mt-2 text-[9px] text-ink/40 dark:text-sand/40">{providerLabel(msg)}</p>
                          )}
                        </div>

                        {/* Copy Button for Assistant Responses */}
                        {msg.role === 'assistant' && (
                          <button
                            onClick={() => copyMessage(msg.content, i)}
                            className="absolute -bottom-2 end-2 rounded-full border border-line bg-paper p-1 text-ink/50 opacity-0 shadow-sm transition-all group-hover:opacity-100 hover:text-pine dark:border-white/15 dark:bg-[#1a2e22] dark:text-sand/50 dark:hover:text-sand"
                            title={tr('Copy response')}
                          >
                            {copiedIndex === i ? <Check size={11} className="text-green-500" /> : <Copy size={11} />}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Suggestions */}
                    {msg.role === 'assistant' && msg.suggestions && (
                      <div className="flex flex-wrap gap-1.5 pl-9">
                        {msg.suggestions.map((s) => (
                          <button
                            key={s}
                            onClick={() => sendMessage(s)}
                            disabled={loading}
                            className="flex items-center gap-1 rounded-full border border-pine/25 bg-pine/5 px-2.5 py-1 text-[10px] font-medium text-pine transition hover:bg-pine hover:text-sand disabled:opacity-50 dark:border-moss/30 dark:bg-moss/10 dark:text-green-200 dark:hover:bg-moss dark:hover:text-white"
                          >
                            <ChevronRight size={10} className="rtl:rotate-180" />
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Animated Typing Indicator */}
                {loading && (
                  <div className="flex gap-2.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brass/20 text-brass-ink dark:bg-brass/30 dark:text-yellow-200">
                      <Bot size={13} />
                    </div>
                    <div className="rounded-2xl border border-line bg-white px-3.5 py-2.5 shadow-sm dark:border-white/10 dark:bg-white/8">
                      <div className="flex items-center gap-1">
                        <span
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-pine"
                          style={{ animationDelay: '0ms' }}
                        />
                        <span
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-pine"
                          style={{ animationDelay: '150ms' }}
                        />
                        <span
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-pine"
                          style={{ animationDelay: '300ms' }}
                        />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input Area */}
              <div className="shrink-0 border-t border-line/70 p-3 dark:border-white/10">
                <LanguagePicker
                  language={language}
                  setLanguage={setLanguage}
                  label={tr('Chat language')}
                  disabled={loading}
                />
                <div className="flex gap-2">
                  <input
                    dir="auto"
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKey}
                    placeholder={advisorInput(language)}
                    maxLength={2000}
                    disabled={loading}
                    className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-ink outline-none transition focus:border-pine disabled:opacity-60 dark:border-white/15 dark:bg-white/8 dark:text-sand dark:placeholder-sand/30 dark:focus:border-moss"
                  />
                  <button
                    onClick={() => sendMessage()}
                    disabled={loading || !input.trim()}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine text-sand shadow-sm transition hover:bg-moss disabled:opacity-50 dark:bg-moss dark:hover:bg-pine"
                    aria-label={tr('Send')}
                  >
                    <Send size={14} />
                  </button>
                </div>
                <div className="mt-2 text-center text-[10px] text-ink/40 dark:text-sand/40">
                  {tr('Check estimates before making a decision.')}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Floating Action Trigger Button */}
      <button
        onClick={() => {
          setOpen((p) => !p)
          setMinimised(false)
        }}
        className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-pine text-sand shadow-2xl transition-all duration-300 hover:scale-105 hover:bg-moss active:scale-95 dark:bg-moss dark:hover:bg-pine"
        aria-label={tr('Open AI Business Advisor')}
      >
        {open ? <X size={22} /> : <MessageSquare size={22} />}

        {/* Subtle Online Pulse Ring */}
        {!open && (
          <span className="absolute -top-1 -end-1 flex h-4 w-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-4 w-4 rounded-full bg-emerald-500 text-[9px] font-bold text-white items-center justify-center"> <UiText text={"AI"} /> </span>
          </span>
        )}
      </button>
    </div>
  )
}

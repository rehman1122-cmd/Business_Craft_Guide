import { UiText, useI18n } from '../context/I18nContext'
import { useEffect, useRef, useState } from 'react'
import {
  Bot,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Lightbulb,
  Map,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'
import { Button, Panel } from '../components/ui'
import { Seo } from '../components/Seo'
import { useAdvisorLanguage, welcomeFor, advisorInput, providerLabel } from '../lib/advisorLanguage'
import { LanguagePicker } from '../components/AdvisorLanguage'
import { AdvisorText } from '../components/AdvisorText'
import { useAuth } from '../context/AuthContext'
import { api } from '../api'
import { formatChatHistory } from '../lib/format'

/* ─── constants ─────────────────────────────────────────────────────────── */

const WELCOME = {
  role: 'assistant',
  content:
    '### What are you trying to decide?\nTell me your city, budget and how much time you have. I can compare ideas, check your costs or help plan a first sale.\n\nWhen live advice is available, your question, recent messages and basic business details may go to an AI provider. Leave out private information.',
  suggestions: [
    'Suggest business ideas for my background and budget',
    'Help me outline an investor-ready business plan',
    'How much cash do I need before my first sale?',
    'What should I test in my first 90 days?',
    'How to register an SECP Pvt. Ltd. company and FBR NTN',
  ],
}

const QUICK_PROMPTS = [
  {
    label: 'Business Ideas',
    icon: Lightbulb,
    prompt: 'Suggest a few business ideas that fit my background and budget. Ask me for missing details.',
  },
  {
    label: 'Business Plan',
    icon: FileText,
    prompt: 'Help me outline an institutional business plan tailored to my venture profile.',
  },
  {
    label: 'Startup Costs',
    icon: TrendingUp,
    prompt: 'Help me estimate startup CapEx, monthly burn, and working capital buffer.',
  },
  { label: '90-Day Roadmap', icon: Map, prompt: 'Give me a week-by-week 90-day execution roadmap' },
  {
    label: 'SME Grants & Loans',
    icon: Sparkles,
    prompt: 'How can I verify current SME grant and loan eligibility from official sources?',
  },
  {
    label: 'SECP Registration',
    icon: ShieldCheck,
    prompt: 'How do I register a company with SECP and get an FBR Active NTN?',
  },
]

/* ─── helpers ────────────────────────────────────────────────────────────── */

function createFreshThread() {
  return {
    id: `thr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'New conversation',
    updatedAt: new Date().toISOString(),
    messages: [WELCOME],
  }
}

/* ─── sub-components ─────────────────────────────────────────────────────── */

function ChatBubble({ message }) {
  const { tr: translateStaticUi } = useI18n()
  const isUser = message.role === 'user'
  const [copied, setCopied] = useState(false)

  function copyText() {
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          isUser ? 'bg-pine text-sand dark:bg-moss' : 'bg-brass/20 text-brass-ink dark:bg-brass/30 dark:text-yellow-200'
        }`}
      >
        {isUser ? <UiText text={"You"} /> : <Bot size={16} />}
      </div>

      <div className="group relative min-w-0 max-w-[85%]">
        <div
          className={`rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
            isUser
              ? 'bg-pine text-sand dark:bg-moss'
              : 'border border-line bg-paper shadow-card dark:border-white/10 dark:bg-white/5 dark:text-sand'
          }`}
        >
          {isUser ? (
            <p dir="auto" className="whitespace-pre-wrap">
              {message.content}
            </p>
          ) : (
            <AdvisorText text={message.content} language={message.language} />
          )}
          {!isUser && message.provider && (
            <p className="mt-2 text-xs text-ink/75 dark:text-sand/75">{providerLabel(message)}</p>
          )}
        </div>

        {!isUser && (
          <button
            onClick={copyText}
            className="absolute -bottom-2 right-3 rounded-full border border-line bg-paper p-1 text-ink/40 opacity-0 shadow-sm transition-all group-hover:opacity-100 hover:text-pine dark:border-white/15 dark:bg-[#1a2e22] dark:text-sand/50 dark:hover:text-sand"
            title={translateStaticUi("Copy response")}
          >
            {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
          </button>
        )}
      </div>
    </div>
  )
}

function SuggestionChips({ suggestions, onSelect, disabled }) {
  if (!suggestions?.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2 pl-11">
      {suggestions.map((s) => (
        <button
          key={s}
          disabled={disabled}
          onClick={() => onSelect(s)}
          className="flex items-center gap-1 rounded-full border border-pine/30 bg-pine/5 px-3 py-1 text-xs text-pine transition hover:bg-pine hover:text-sand dark:border-moss/40 dark:bg-moss/10 dark:text-moss dark:hover:bg-moss dark:hover:text-white"
        >
          <ChevronRight size={11} />
          {s}
        </button>
      ))}
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brass/20 text-brass-ink dark:bg-brass/30 dark:text-yellow-200">
        <Bot size={16} />
      </div>
      <div className="rounded-3xl border border-line bg-paper px-4 py-3 shadow-card dark:border-white/10 dark:bg-white/5">
        <div className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 animate-bounce rounded-full bg-pine/50 dark:bg-moss/70"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="h-2 w-2 animate-bounce rounded-full bg-pine/50 dark:bg-moss/70"
            style={{ animationDelay: '150ms' }}
          />
          <span
            className="h-2 w-2 animate-bounce rounded-full bg-pine/50 dark:bg-moss/70"
            style={{ animationDelay: '300ms' }}
          />
        </div>
      </div>
    </div>
  )
}

/* ─── main component ─────────────────────────────────────────────────────── */

export function Advisor() {
  const { token, user } = useAuth()
  const storageKey = `bcg_advisor_threads_${user?.id || 'guest'}`

  const [threads, setThreads] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
      if (Array.isArray(saved) && saved.length > 0) return saved
    } catch {
      // Fallback to default
    }
    return [createFreshThread()]
  })
  const [activeThreadId, setActiveThreadId] = useState(() => threads[0]?.id)
  const [ventureContext, setVentureContext] = useState(null)
  const { language: responseLanguage, setLanguage: setResponseLanguage } = useAdvisorLanguage()
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0]
  const messages = (activeThread?.messages || [WELCOME]).map((m, i) =>
    i === 0 && m.role === 'assistant' ? welcomeFor(responseLanguage, WELCOME) : m
  )
  const lastQuestion = messages.findLast((m) => m.role === 'user')
  const lastAnswer = messages.at(-1)

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(threads.slice(0, 12)))
    } catch {
      // Ignore quota limits
    }
  }, [threads, storageKey])

  useEffect(() => {
    if (!token || user?.role === 'member') return
    api('/dashboard/venture-summary', { token })
      .then((res) => setVentureContext(res))
      .catch(() => {})
  }, [token, user?.role])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, loading, activeThreadId])

  function updateActiveThreadMessages(updater) {
    setThreads((prev) =>
      prev.map((thr) => {
        if (thr.id !== activeThread.id) return thr
        const nextMessages = typeof updater === 'function' ? updater(thr.messages) : updater
        const firstUserMsg = nextMessages.find((m) => m.role === 'user')
        const autoTitle = firstUserMsg
          ? firstUserMsg.content.length > 36
            ? `${firstUserMsg.content.slice(0, 34)}…`
            : firstUserMsg.content
          : thr.title
        return {
          ...thr,
          title: autoTitle,
          updatedAt: new Date().toISOString(),
          messages: nextMessages,
        }
      })
    )
  }

  async function sendMessage(text) {
    const userText = (text || input).trim()
    if (!userText || loading) return

    setInput('')
    setError('')
    const history = formatChatHistory(messages, { skipInitialAssistant: true })

    updateActiveThreadMessages((prev) => [...prev, { role: 'user', content: userText }])
    setLoading(true)

    try {
      const data = await api('/advisor/chat', {
        method: 'POST',
        body: {
          message: userText,
          language: responseLanguage,
          history,
        },
        token,
        timeoutMs: 60000,
      })

      updateActiveThreadMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.text || data.message || 'No response received.',
          language: responseLanguage,
          suggestions: data.suggestions,
          provider: data.provider,
        },
      ])
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  function startNewSession() {
    const fresh = createFreshThread()
    setThreads((prev) => [fresh, ...prev.slice(0, 11)])
    setActiveThreadId(fresh.id)
    setInput('')
    setError('')
    setTimeout(() => inputRef.current?.focus(), 100)
  }

  function deleteThread(id) {
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== id)
      if (remaining.length === 0) {
        const fresh = createFreshThread()
        setActiveThreadId(fresh.id)
        return [fresh]
      }
      if (activeThreadId === id) {
        setActiveThreadId(remaining[0].id)
      }
      return remaining
    })
  }

  function exportAdvisoryMemo() {
    const lines = [
      `# AI Advisory Memo — ${activeThread?.title || 'Session'}`,
      `- **Date:** ${new Date().toLocaleString('en-PK')}`,
      ventureContext?.profile
        ? `- **Venture Context:** ${ventureContext.profile.businessName} (${ventureContext.profile.industry} · ${ventureContext.profile.entityType})`
        : '',
      '',
      '---',
      '',
      ...messages.map((m) => `### ${m.role === 'user' ? 'Founder Query' : 'Advisory Analysis'}\n\n${m.content}\n`),
    ].filter(Boolean)

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `Advisory_Memo_${new Date().toISOString().slice(0, 10)}.md`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="mx-auto flex min-w-0 max-w-5xl flex-col gap-5">
      <Seo
        title="AI Business Advisor | Business Craft Guide"
        description="Interactive business planning and cost estimation assistant using your saved venture profile."
        path="/app/advisor"
        noindex
      />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brass/20 text-brass-ink dark:bg-brass/30 dark:text-yellow-200">
            <Bot size={23} />
          </div>
          <div>
            <h1 className="font-serif text-3xl text-pine dark:text-sand">
              <UiText text="AI Business Advisor" />
            </h1>
            <p className="text-xs text-ink/55 dark:text-sand/55">
              {ventureContext?.profile
                ? `${ventureContext.profile.businessName} · ${ventureContext.profile.industry} · Readiness ${ventureContext.readinessIndex}/100`
                : <UiText text={"Compare ideas, work out costs and plan your next step"} />}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportAdvisoryMemo}
            className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 py-2 text-xs font-medium text-ink/70 transition hover:border-pine hover:text-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70 dark:hover:border-moss"
          >
            <Download size={13} />
            <UiText text="Download notes" />
          </button>
          <button
            type="button"
            onClick={startNewSession}
            className="flex items-center gap-1.5 rounded-full bg-pine px-3.5 py-2 text-xs font-semibold text-sand transition hover:bg-moss dark:bg-moss"
          >
            <Plus size={13} />
            <UiText text="New chat" />
          </button>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {QUICK_PROMPTS.map(({ label, icon: Icon, prompt }) => (
          <button
            key={label}
            onClick={() => sendMessage(prompt)}
            disabled={loading}
            className="flex flex-col items-start gap-1.5 rounded-2xl border border-line bg-paper p-3 text-left transition hover:border-pine hover:shadow-card disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:hover:border-moss"
          >
            <Icon size={15} className="text-pine dark:text-moss" />
            <span className="text-xs font-medium text-ink/80 dark:text-sand/80">{label}</span>
          </button>
        ))}
      </div>

      {/* Workspace Grid: Saved Threads Sidebar + Active Chat */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Panel className="p-3.5 flex flex-col justify-between max-h-[540px]">
          <div className="overflow-y-auto space-y-1.5">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink/45 dark:text-sand/45"> <UiText text={"Conversations ("} />{threads.length})
            </div>
            {threads.map((thr) => {
              const isActive = thr.id === activeThread?.id
              return (
                <div
                  key={thr.id}
                  className={`group flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-xs transition ${
                    isActive
                      ? 'bg-pine text-sand dark:bg-moss'
                      : 'text-ink/75 hover:bg-sand dark:text-sand/75 dark:hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(thr.id)}
                    className="min-w-0 flex-1 truncate text-left font-medium"
                  >
                    {thr.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteThread(thr.id)}
                    title="Delete session"
                    className={`shrink-0 opacity-60 hover:opacity-100 ${isActive ? 'text-sand' : 'text-ink/40 dark:text-sand/40'}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )
            })}
          </div>

          <div className="mt-3 border-t border-line/60 pt-2.5 px-1 text-[10px] text-ink/45 dark:border-white/10 dark:text-sand/40">
            <UiText text="Threads persist locally in your browser across sessions." />
          </div>
        </Panel>

        <Panel className="min-w-0 flex flex-col overflow-hidden" style={{ height: '540px' }}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            {messages.map((msg, i) => (
              <div key={i} className="space-y-2">
                <ChatBubble message={msg} />
                {msg.role === 'assistant' && msg.suggestions && (
                  <SuggestionChips disabled={loading} suggestions={msg.suggestions} onSelect={(s) => sendMessage(s)} />
                )}
              </div>
            ))}
            {loading && <TypingIndicator />}
            {error && (
              <div className="flex justify-center">
                <div className="flex items-center gap-2 rounded-full border border-rust/30 bg-rust/10 px-4 py-2 text-xs text-rust dark:border-red-800/40 dark:bg-red-950/30 dark:text-red-300">
                  <X size={12} />
                  {error}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="shrink-0 border-t border-line p-4 dark:border-white/10">
            <LanguagePicker language={responseLanguage} setLanguage={setResponseLanguage} disabled={loading} />
            {lastQuestion &&
              lastAnswer?.role === 'assistant' &&
              responseLanguage !== 'Auto' &&
              lastAnswer.language !== responseLanguage &&
              !loading &&
              !input.trim() && (
                <button
                  type="button"
                  onClick={() => sendMessage(lastQuestion.content)}
                  className="mb-2 text-xs font-medium underline text-pine dark:text-sand"
                >
                  {responseLanguage === 'Urdu'
                    ? 'پچھلے سوال کا جواب اردو میں لیں'
                    : responseLanguage === 'Roman Urdu'
                      ? 'Pichla jawab Roman Urdu mein lein'
                      : 'Ask again in English'}
                </button>
              )}
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <MessageSquare
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/30 dark:text-sand/30"
                />
                <input
                  dir="auto"
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKey}
                  placeholder={advisorInput(responseLanguage)}
                  maxLength={1000}
                  disabled={loading}
                  className="w-full rounded-2xl border border-line bg-white py-2.5 pl-9 pr-4 text-sm text-ink outline-none transition focus:border-pine disabled:opacity-60 dark:border-white/15 dark:bg-[#192f25] dark:text-sand dark:placeholder-sand/70 dark:focus:border-moss"
                />
              </div>
              <Button onClick={() => sendMessage()} disabled={loading || !input.trim()} className="shrink-0">
                <Send size={15} />
                <UiText text="Send" />
              </Button>
            </div>
            <p className="mt-2 text-center text-xs text-ink/75 dark:text-sand/75">
              <UiText text="The advisor has no live web access. Verify current legal, tax, and funding details with official sources." />
            </p>
          </div>
        </Panel>
      </div>
    </div>
  )
}

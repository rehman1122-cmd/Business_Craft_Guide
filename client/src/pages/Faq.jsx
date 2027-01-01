import { LanguageToggle } from '../components/LanguageToggle'
import { UiText } from '../context/I18nContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ChevronUp, HelpCircle, Moon, Sun } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Seo } from '../components/Seo'
import { useTheme } from '../context/ThemeContext'

const FAQS = [
  {
    q: 'What is Business Craft Guide and how does the 4-stage roadmap work?',
    a: 'Business Craft Guide is an operating system designed for Pakistani startups and SME founders. Rather than generic advice, it guides you through four sequential stages: Validation, Legal & Tax, Financial Setup, and Go-To-Market. Each stage contains structured master tasks. Stages unlock progressively when you complete at least 80% of the previous stage’s mandatory tasks.',
  },
  {
    q: 'Is Business Craft Guide free to use?',
    a: 'Yes. Generating personalized 90-day execution roadmaps, calculating break-even points, modeling CapEx feasibility, and tracking SECP/FBR compliance deadlines is completely free for founders. The only paid service is booking 1-on-1 consultations with verified independent mentors.',
  },
  {
    q: 'How does mentor booking and payment work?',
    a: 'Founders can browse vetted mentors, select recurring availability slots, and book consultations. Payments are processed securely via JazzCash hosted checkout. Upon payment confirmation, an authenticated Zoom meeting room is provisioned and calendar invitations are dispatched.',
  },
  {
    q: 'What is the 24-hour pre-call brief?',
    a: 'To maximize consultation value, founders can opt-in to generate an executive one-page summary containing their business stage, industry sector, and completed sprint card answers. This brief is emailed to the mentor 24 hours prior to the call so they arrive prepared with targeted recommendations.',
  },
  {
    q: 'Does Business Craft Guide provide official legal or financial advice?',
    // TODO(legal): needs lawyer review before production launch
    a: 'No. The platform provides educational tools, statutory deadline trackers, and mathematical models based strictly on user inputs. Formal SECP corporate filings, FBR tax returns, and funding applications must be reviewed by licensed corporate lawyers or chartered accountants.',
  },
  {
    q: 'Can I export my business plan as a PDF?',
    a: 'Yes. On the Roadmap page, founders who have answered their sprint tasks can click "Download PDF" to stream a server-generated, formatted executive business plan combining company profile, stage progress, sprint answers, and CapEx totals.',
  },
  {
    q: 'How are mentor credentials verified?',
    a: 'Applicants submit their experience, areas of expertise, rates and professional biography. An administrator reviews the profile before it appears in the directory. Approval does not independently certify professional qualifications.',
  },
  {
    q: 'How do I cancel or reschedule a booked mentor consultation?',
    a: 'Cancellations made more than 24 hours prior to a session are eligible for a full refund (less payment provider fees). You can request cancellation or rescheduling through the Contact Support portal.',
  },
]

export function Faq() {
  const { dark, toggle } = useTheme()
  const [openIndex, setOpenIndex] = useState(0)

  return (
    <div className="min-h-screen bg-sand text-ink transition-colors duration-300 dark:bg-[#0d1710] dark:text-sand">
      <Seo
        title="Frequently Asked Questions (FAQ) | Business Craft Guide"
        description="Common questions about the 4-stage roadmap, mentor marketplace, compliance tracking, and financial calculators on Business Craft Guide."
        path="/faq"
      />

      <header className="border-b border-line/60 bg-sand/90 backdrop-blur-md dark:border-white/10 dark:bg-[#0d1710]/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-4">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <Logo size={32} />
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <LanguageToggle />
            <button
              onClick={toggle}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-full border border-line bg-paper p-2 text-ink/70 transition hover:border-pine dark:border-white/15 dark:bg-white/10 dark:text-sand/70"
            >
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-pine transition hover:text-moss dark:text-moss dark:hover:text-green-300"
            >
              <ArrowLeft size={14} />
              <UiText text="Back" />
              <span className="hidden min-[400px]:inline"> <UiText text={"to Platform"} /></span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="rounded-3xl border border-line bg-paper p-8 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-12">
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400">
            <HelpCircle size={16} /> <UiText text={"Knowledge Base"} /> </div>
          <h1 className="mt-2 font-serif text-3xl font-bold text-pine dark:text-green-100 sm:text-4xl"> <UiText text={"Frequently Asked Questions"} /> </h1>
          <p className="mt-2 text-xs text-ink/50 dark:text-sand/40"> <UiText text={"Find answers to common operational questions regarding our roadmaps, tools, and mentor marketplace."} /> </p>

          <div className="mt-8 space-y-4">
            {FAQS.map((faq, idx) => {
              const isOpen = openIndex === idx
              return (
                <div
                  key={faq.q}
                  className="overflow-hidden rounded-2xl border border-line bg-sand/40 transition dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <button
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between p-5 text-left font-serif text-base font-semibold text-pine dark:text-sand"
                  >
                    <span><UiText text={faq.q} /></span>
                    <span className="ml-4 shrink-0 text-ink/40 dark:text-sand/40">
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-line/60 px-5 pb-5 pt-3 text-xs leading-relaxed text-ink/75 dark:border-white/10 dark:text-sand/70">
                      <UiText text={faq.a} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="mt-10 rounded-2xl border border-line bg-sand p-6 text-center dark:border-white/10 dark:bg-white/5">
            <h3 className="font-serif text-base font-bold text-pine dark:text-sand"><UiText text={"Still have questions?"} /></h3>
            <p className="mt-1 text-xs text-ink/60 dark:text-sand/50"> <UiText text={"Our operations team is available to assist you with venture onboarding and mentor coordination."} /> </p>
            <div className="mt-4">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-full bg-pine px-5 py-2 text-xs font-semibold uppercase tracking-wider text-sand shadow-sm hover:bg-moss"
              > <UiText text={"Contact Support Desk"} /> </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

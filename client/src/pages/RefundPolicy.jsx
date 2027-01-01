import { LanguageToggle } from '../components/LanguageToggle'
import { UiText } from '../context/I18nContext'
import { Link } from 'react-router-dom'
import { ArrowLeft, CreditCard, Moon, Sun } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Seo } from '../components/Seo'
import { useTheme } from '../context/ThemeContext'
import { CONTACT_EMAILS } from '../config/site'

export function RefundPolicy() {
  const { dark, toggle } = useTheme()

  return (
    <div className="min-h-screen bg-sand text-ink transition-colors duration-300 dark:bg-[#0d1710] dark:text-sand">
      <Seo
        title="Refund & Cancellation Policy | Business Craft Guide"
        description="Official refund and cancellation rules for mentor advisory bookings on Business Craft Guide."
        path="/refund-policy"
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
            <CreditCard size={16} /> <UiText text={"Commercial Transparency"} /> </div>
          <h1 className="mt-2 font-serif text-3xl font-bold text-pine dark:text-green-100 sm:text-4xl"> <UiText text={"Refund & Cancellation Policy"} /> </h1>
          <p className="mt-2 text-xs text-ink/50 dark:text-sand/40">
            {/* TODO(legal): needs lawyer review before production launch */} <UiText text={"Last Updated: November 2026 · Commercial Protocol"} /> </p>

          <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
            <strong><UiText text={"Operational Advisory:"} /></strong> <UiText text={"Mentor advisory sessions on Business Craft Guide utilize hosted payment processing (JazzCash) and manual administrator refund settlement. This document must be verified against current banking guidelines, payment gateway merchant agreements, and provincial consumer protection statutes."} /> </div>

          <div className="prose prose-sm mt-8 max-w-none space-y-6 text-ink/80 dark:prose-invert dark:text-sand/80">
            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"> <UiText text={"1. Free Platform Features vs. Paid Mentorship"} /> </h2>
              <p className="text-sm leading-relaxed"> <UiText text={"Access to the core Business Craft Guide platform—including 90-day roadmap generation, standard CapEx feasibility modeling, break-even calculators, and regulatory deadline calendars—is provided without fee. Advisory consultation bookings with vetted independent mentors represent the sole paid service on the Platform."} /> </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"> <UiText text={"2. Cancellation by Founder (Client)"} /> </h2>
              <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
                <li>
                  <strong><UiText text={"More than 24 hours prior to scheduled session:"} /></strong> <UiText text={"The founder is eligible for a 100% full refund of the session advisory fee, less any non-refundable payment gateway transaction fees levied by JazzCash."} /> </li>
                <li>
                  <strong><UiText text={"Within 24 hours of scheduled session:"} /></strong> <UiText text={"Due to mentor reservation and schedule blocking, cancellations made within 24 hours of the meeting start time are eligible for a 50% refund, or the option to reschedule once with the mentor's mutual consent."} /> </li>
                <li>
                  <strong><UiText text={"No-show:"} /></strong> <UiText text={"If a founder fails to join the verified Zoom session within 15 minutes of the start time without prior notice, the session fee is non-refundable."} /> </li>
              </ul>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"> <UiText text={"3. Cancellation by Mentor or Technical Failure"} /> </h2>
              <p className="text-sm leading-relaxed"> <UiText text={"If an advisor cancels a confirmed session, or if verified platform technical issues prevent the Zoom room provisioning or video transmission, the founder will immediately receive either:"} /> </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                <li><UiText text={"A prompt 100% refund processed via their original payment method, or"} /></li>
                <li><UiText text={"Priority slot rescheduling with zero additional charges."} /></li>
              </ul>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"> <UiText text={"4. Refund Settlement Method & Timelines"} /> </h2>
              <p className="text-sm leading-relaxed"> <UiText text={"Refunds are not automated escrow transfers. Approved refunds are initiated by our operations team in the provider merchant portal (JazzCash) or via inter-bank transfer (IBFT), and recorded in the platform audit log. Once approved, funds typically reflect in the founder's JazzCash wallet or bank account within 3 to 7 business days, depending on issuing banking institutions."} /> </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"><UiText text={"5. Dispute Escalation"} /></h2>
              <p className="text-sm leading-relaxed"> <UiText text={"If you believe a consultation did not adhere to verified professional standards or experienced material unaddressed discrepancies, please open a dispute ticket within 48 hours of session conclusion via our"} />{' '}
                <Link to="/contact" className="text-pine underline dark:text-moss">
                  <UiText text="Support Desk" />
                </Link>{' '} <UiText text={"or email"} /> <span className="font-mono text-xs">{CONTACT_EMAILS.billing}</span>.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}

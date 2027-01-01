import { LanguageToggle } from '../components/LanguageToggle'
import { UiText } from '../context/I18nContext'
import { Link } from 'react-router-dom'
import { ArrowLeft, Lock, Moon, Sun } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Seo } from '../components/Seo'
import { useTheme } from '../context/ThemeContext'
import { CONTACT_EMAILS } from '../config/site'

export function Privacy() {
  const { dark, toggle } = useTheme()

  return (
    <div className="min-h-screen bg-sand text-ink transition-colors duration-300 dark:bg-[#0d1710] dark:text-sand">
      <Seo
        title="Privacy Policy | Business Craft Guide"
        description="Privacy policy and personal data protection standards for Business Craft Guide founders and mentors."
        path="/privacy"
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
            <Lock size={16} /> <UiText text={"Privacy & Data Governance"} /> </div>
          <h1 className="mt-2 font-serif text-3xl font-bold text-pine dark:text-green-100 sm:text-4xl">
            <UiText text="Privacy Policy" />
          </h1>
          <p className="mt-2 text-xs text-ink/50 dark:text-sand/40">
            {/* TODO(legal): needs lawyer review before production launch */} <UiText text={"Last Updated: November 2026 · Status: Operational Standard"} /> </p>

          <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
            <strong><UiText text={"Legal Counsel Verification:"} /></strong> <UiText text={"This policy delineates how personal information, venture models, and session histories are collected, stored, and exported. This draft must be harmonized with relevant Pakistani statutory frameworks including the Prevention of Electronic Crimes Act (PECA 2016) and applicable National Data Protection Bills."} /> </div>

          <div className="prose prose-sm mt-8 max-w-none space-y-6 text-ink/80 dark:prose-invert dark:text-sand/80">
            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"><UiText text={"1. Information We Collect"} /></h2>
              <p className="text-sm leading-relaxed"> <UiText text={"We collect information you explicitly provide when creating an account and configuring business roadmaps:"} /> </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                <li>
                  <strong><UiText text={"Identity Data:"} /></strong> <UiText text={"Full name, verified email address, contact telephone, and organizational affiliation."} /> </li>
                <li>
                  <strong><UiText text={"Venture Parameters:"} /></strong> <UiText text={"Business stage, industry sector, legal structure, budget brackets, and operational sprint answers."} /> </li>
                <li>
                  <strong><UiText text={"Transaction Records:"} /></strong> <UiText text={"Booking references, timestamps, and payment statuses via JazzCash integration (we do not store credit card or raw banking credentials)."} /> </li>
                <li>
                  <strong><UiText text={"Session Briefs:"} /></strong> <UiText text={"One-page summaries shared with selected mentors exclusively upon your affirmative consent."} /> </li>
              </ul>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"><UiText text={"2. How We Use Your Information"} /></h2>
              <p className="text-sm leading-relaxed"> <UiText text={"Your data is utilized solely for authorized platform functionality:"} /> </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                <li><UiText text={"Generating and sequencing stage-specific business milestones."} /></li>
                <li> <UiText text={"Facilitating scheduled advisory consultations and provisioning authenticated Zoom meeting rooms."} /> </li>
                <li> <UiText text={"Dispatching transactional email notifications, verification OTPs, and statutory compliance reminders."} /> </li>
                <li><UiText text={"Maintaining immutable audit logs for regulatory accountability."} /></li>
              </ul>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"> <UiText text={"3. Cookie & Storage Technologies"} /> </h2>
              <p className="text-sm leading-relaxed"> <UiText text={"The Platform uses local storage and strictly necessary session cookies to maintain your authenticated login state and preserve visual preference themes (light/dark mode). We do not employ third-party behavioral tracking cookies or sell your business parameters to external advertising exchanges."} /> </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"> <UiText text={"4. Data Portability & Account Deletion Rights"} /> </h2>
              <p className="text-sm leading-relaxed"> <UiText text={"We believe founders maintain fundamental ownership of their business artifacts. Under our Data Portability framework:"} /> </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                <li>
                  <strong><UiText text={"Export:"} /></strong> <UiText text={"You can download a complete, machine-readable JSON archive of your venture profile, sprint answers, and business plans at any time via Account Settings."} /> </li>
                <li>
                  <strong><UiText text={"Erasure:"} /></strong> <UiText text={"You can permanently delete your account, roadmap records, and profile data directly from the settings panel. Deletion removes records from active databases."} /> </li>
              </ul>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"><UiText text={"5. Data Security Standards"} /></h2>
              <p className="text-sm leading-relaxed"> <UiText text={"All communications are secured via HTTPS with TLS encryption. Database access is strictly role-gated, passwords are cryptographically salted and hashed, and sensitive access tokens are short-lived with server-side revocation capability."} /> </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"><UiText text={"6. Privacy Contacts"} /></h2>
              <p className="text-sm leading-relaxed"> <UiText text={"For questions regarding data processing, privacy requests, or data export assistance, please contact"} />{' '}
                <span className="font-mono text-xs">{CONTACT_EMAILS.privacy}</span> <UiText text={"or submit an inquiry through our"} />{' '}
                <Link to="/contact" className="text-pine underline dark:text-moss">
                  <UiText text="Support Desk" />
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}

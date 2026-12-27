import { Link } from 'react-router-dom'
import { ArrowLeft, Moon, Shield, Sun } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Seo } from '../components/Seo'
import { useTheme } from '../context/ThemeContext'
import { CONTACT_EMAILS } from '../config/site'

export function Terms() {
  const { dark, toggle } = useTheme()

  return (
    <div className="min-h-screen bg-sand text-ink transition-colors duration-300 dark:bg-[#0d1710] dark:text-sand">
      <Seo
        title="Terms of Service | Business Craft Guide"
        description="Terms of service and user agreements for the Business Craft Guide business advisory platform."
        path="/terms"
      />

      {/* Navigation Header */}
      <header className="border-b border-line/60 bg-sand/90 backdrop-blur-md dark:border-white/10 dark:bg-[#0d1710]/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-4">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <Logo size={32} />
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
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
              <ArrowLeft size={14} /> Back
              <span className="hidden min-[400px]:inline"> to Platform</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="rounded-3xl border border-line bg-paper p-8 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-12">
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400">
            <Shield size={16} /> Legal Documentation
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold text-pine dark:text-green-100 sm:text-4xl">
            Terms of Service
          </h1>
          <p className="mt-2 text-xs text-ink/50 dark:text-sand/40">
            {/* TODO(legal): needs lawyer review before production launch */}
            Last Updated: November 2026 · Status: Preliminary Standard Draft
          </p>

          <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
            <strong>Important Legal Notice:</strong> The terms and conditions set forth below represent an operational
            framework for the Business Craft Guide platform. Prior to deploying or conducting commercial activities
            under these terms in production, this entire agreement must be reviewed and customized by licensed legal
            counsel specializing in Pakistani corporate law, electronic transactions, and contract enforcement.
          </div>

          <div className="prose prose-sm mt-8 max-w-none space-y-6 text-ink/80 dark:prose-invert dark:text-sand/80">
            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">1. Acceptance of Terms</h2>
              <p className="text-sm leading-relaxed">
                By registering an account, accessing educational toolkits, generating custom business roadmaps, or
                engaging with verified advisors on Business Craft Guide (the &quot;Platform&quot;), you agree to be
                legally bound by these Terms of Service. If you do not agree to these terms, you must discontinue use of
                the Platform immediately.
              </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">
                2. Scope of Services &amp; Advisory Disclaimer
              </h2>
              <p className="text-sm leading-relaxed">
                Business Craft Guide provides digital workflow tools, financial simulation templates, regulatory filing
                deadlines, and a curated marketplace connecting founders with independent mentors.
              </p>
              <div className="mt-2 rounded-xl bg-sand p-4 dark:bg-white/5">
                <p className="text-xs font-medium text-ink/75 dark:text-sand/70">
                  {/* TODO(legal): needs lawyer review before production launch */}
                  <strong>Non-Reliance Representation:</strong> All outputs, including but not limited to CapEx
                  calculations, break-even analyses, burn rate estimates, 90-day task timelines, and SECP/FBR checklist
                  prompts, are intended strictly for educational, informational, and preliminary planning purposes. They
                  do NOT constitute formal legal, corporate, tax, investment, or banking advice. Official filings
                  require independent review by licensed advocates or chartered accountants.
                </p>
              </div>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">
                3. User Accounts and Verification
              </h2>
              <p className="text-sm leading-relaxed">
                You must provide accurate, current, and complete information during registration, including your genuine
                name and verifiable email address. You are solely responsible for maintaining the confidentiality of
                your account credentials and for all activities that occur under your account.
              </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">
                4. Mentor Consultations &amp; Engagements
              </h2>
              <p className="text-sm leading-relaxed">
                Mentors listed on the Platform are independent third-party advisors, not employees or direct agents of
                Business Craft Guide. While we verify credentials during onboarding, the Platform does not warrant the
                specific outcome, accuracy, or commercial success resulting from any mentorship consultation.
                Consultations booked through the Platform are subject to our Refund &amp; Cancellation Policy.
              </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">
                5. Intellectual Property &amp; Data Rights
              </h2>
              <p className="text-sm leading-relaxed">
                You retain complete ownership of all proprietary business concepts, financial figures, sprint answers,
                and strategic plans you enter into the Platform. Business Craft Guide retains full intellectual property
                rights to its proprietary roadmap engine, interface designs, template libraries, codebases, and brand
                marks.
              </p>
            </section>

            <section>
              {/* TODO(legal): needs lawyer review before production launch */}
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">6. Limitation of Liability</h2>
              <p className="text-sm leading-relaxed">
                To the maximum extent permitted by applicable law under the jurisdiction of Pakistan, Business Craft
                Guide and its operators shall not be liable for any indirect, incidental, special, consequential, or
                punitive damages, including loss of profits, data, goodwill, or commercial opportunities arising from
                your use of the Platform or reliance on its planning models.
              </p>
            </section>

            <section>
              {/* TODO(legal): needs lawyer review before production launch */}
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">
                7. Governing Law &amp; Dispute Resolution
              </h2>
              <p className="text-sm leading-relaxed">
                These Terms shall be governed by and construed in accordance with the laws of the Islamic Republic of
                Pakistan. Any dispute arising out of or in connection with these Terms shall be subject to the exclusive
                jurisdiction of the competent courts of Islamabad or Lahore, Pakistan.
              </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand">
                8. Inquiries &amp; Legal Notices
              </h2>
              <p className="text-sm leading-relaxed">
                For formal legal communications or questions regarding these Terms of Service, please contact our
                administrative team via our{' '}
                <Link to="/contact" className="text-pine underline dark:text-moss">
                  Contact Portal
                </Link>{' '}
                or by email at <span className="font-mono text-xs">{CONTACT_EMAILS.legal}</span>.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}

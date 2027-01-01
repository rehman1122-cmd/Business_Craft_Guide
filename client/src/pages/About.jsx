import { LanguageToggle } from '../components/LanguageToggle'
import { UiText } from '../context/I18nContext'
import { Link } from 'react-router-dom'
import { ArrowLeft, Compass, Moon, ShieldCheck, Sun, Target, Users } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Seo } from '../components/Seo'
import { useTheme } from '../context/ThemeContext'

export function About() {
  const { dark, toggle } = useTheme()

  return (
    <div className="min-h-screen bg-sand text-ink transition-colors duration-300 dark:bg-[#0d1710] dark:text-sand">
      <Seo
        title="About Business Craft Guide | Institutional Advisory OS"
        description="Learn about the mission, advisory methodology, and institutional governance powering Business Craft Guide for Pakistani SMEs."
        path="/about"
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
            <Compass size={16} /> <UiText text={"Institutional Mission"} /> </div>
          <h1 className="mt-2 font-serif text-3xl font-bold text-pine dark:text-green-100 sm:text-4xl"> <UiText text={"Democratizing Startup Governance for Pakistan"} /> </h1>
          <p className="mt-2 text-sm text-ink/70 dark:text-sand/60 leading-relaxed"> <UiText text={"Business Craft Guide was engineered to eliminate the high failure rate of early-stage Pakistani SMEs caused by fragmented advice, premature scaling, and opaque regulatory procedures."} /> </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-sand/60 p-5 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss">
                <Target size={20} />
              </div>
              <h3 className="mt-3 font-serif text-base font-bold text-pine dark:text-sand"><UiText text={"Sequenced Roadmaps"} /></h3>
              <p className="mt-1 text-xs text-ink/65 dark:text-sand/60"> <UiText text={"Rule-based milestones preventing founders from burning capital on incorporation before problem validation."} /> </p>
            </div>

            <div className="rounded-2xl border border-line bg-sand/60 p-5 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss">
                <Users size={20} />
              </div>
              <h3 className="mt-3 font-serif text-base font-bold text-pine dark:text-sand"><UiText text={"Vetted Mentors"} /></h3>
              <p className="mt-1 text-xs text-ink/65 dark:text-sand/60"> <UiText text={"Direct access to seasoned corporate counsels, fractional CFOs, and operators with transparent hourly rates."} /> </p>
            </div>

            <div className="rounded-2xl border border-line bg-sand/60 p-5 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss">
                <ShieldCheck size={20} />
              </div>
              <h3 className="mt-3 font-serif text-base font-bold text-pine dark:text-sand"><UiText text={"Compliance Radar"} /></h3>
              <p className="mt-1 text-xs text-ink/65 dark:text-sand/60"> <UiText text={"Automated statutory deadline schedules covering SECP filings, FBR withholding rules, and official grants."} /> </p>
            </div>
          </div>

          <div className="prose prose-sm mt-10 max-w-none space-y-6 text-ink/80 dark:prose-invert dark:text-sand/80">
            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"><UiText text={"Our Operating Standard"} /></h2>
              <p className="text-sm leading-relaxed"> <UiText text={"Most first-time founders in Pakistan face two unappealing options: retain expensive advisory firms ($150–$500/hr) or rely on unverified advice from informal social groups. Business Craft Guide replaces this friction with an institutional operating system. Every sprint deliverable comes with structured prompts, real templates, and verifiable mathematical equations."} /> </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"> <UiText text={"Commitment to Data Privacy & Founder Sovereignty"} /> </h2>
              <p className="text-sm leading-relaxed"> <UiText text={"We believe founders should always maintain absolute sovereignty over their proprietary business ideas and models. Your data is never sold, shared with unconsented third parties, or used to train public language models. Complete account data export and immediate account erasure are standard platform capabilities."} /> </p>
            </section>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line/60 pt-6 dark:border-white/10">
            <div className="text-xs text-ink/60 dark:text-sand/50"><UiText text={"Ready to structure your venture?"} /></div>
            <div className="flex gap-3">
              <Link
                to="/register"
                className="rounded-full bg-pine px-5 py-2 text-xs font-semibold uppercase tracking-wider text-sand shadow-sm hover:bg-moss dark:bg-moss dark:hover:bg-pine"
              > <UiText text={"Launch Roadmap Free"} /> </Link>
              <Link
                to="/toolkits"
                className="rounded-full border border-line bg-paper px-5 py-2 text-xs font-semibold uppercase tracking-wider text-ink transition hover:border-pine dark:border-white/15 dark:bg-white/5 dark:text-sand"
              > <UiText text={"Explore Calculators"} /> </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

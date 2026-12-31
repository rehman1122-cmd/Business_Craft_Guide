import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Seo } from '../components/Seo'
import { getSiteUrl } from '../config/site'
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Globe,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Users,
  Zap,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { Logo } from '../components/Logo'
import { ChatWidget } from '../components/ChatWidget'
import { Skeleton } from '../components/ui'
import { useI18n } from '../context/I18nContext'

const CapexSimulator = lazy(() =>
  import('../components/landing/CapexSimulator').then((m) => ({ default: m.CapexSimulator }))
)
const AiAdvisorSandbox = lazy(() =>
  import('../components/landing/AiAdvisorSandbox').then((m) => ({ default: m.AiAdvisorSandbox }))
)
const BusinessIdeasDirectory = lazy(() =>
  import('../components/landing/BusinessIdeasDirectory').then((m) => ({ default: m.BusinessIdeasDirectory }))
)

const roadmapStages = [
  {
    step: '01',
    title: 'Idea & Validation',
    time: 'Weeks 1–2',
    desc: 'Customer pain interviews and initial demand signals before capital deployment.',
  },
  {
    step: '02',
    title: 'Entity & Registration',
    time: 'Weeks 3–4',
    desc: 'FBR NTN, SECP incorporation, provincial revenue registration.',
  },
  {
    step: '03',
    title: 'MVP & Product Build',
    time: 'Weeks 5–8',
    desc: 'Core feature scope, wireframing, sprint-based rapid prototype.',
  },
  {
    step: '04',
    title: 'Go-To-Market & Traction',
    time: 'Weeks 9–12',
    desc: 'Initial 100 customer acquisition loops, unit economics testing.',
  },
  {
    step: '05',
    title: 'Financial Feasibility',
    time: 'Weeks 13–16',
    desc: 'CapEx modeling, 24-month runway forecasting, break-even validation.',
  },
  {
    step: '06',
    title: 'Mentor Advisory',
    time: 'Weeks 17–19',
    desc: '1-on-1 strategic advisory sprints with certified domain experts.',
  },
  {
    step: '07',
    title: 'Compliance & Grants',
    time: 'Weeks 20–22',
    desc: 'Statutory tax alerts, grant eligibility, government application guides.',
  },
  {
    step: '08',
    title: 'Scale & Capital Readiness',
    time: 'Weeks 23–26',
    desc: 'Pitch deck blueprints, data room readiness, investor syndicate intro.',
  },
]

const corePillars = [
  {
    icon: Target,
    title: 'Dynamic Roadmap Generator',
    subtitle: 'Step-by-Step Sequencing',
    copy: 'Interactive intake quiz generating a tailored, phased milestone roadmap from Ideation to Scale with progressive disclosure sprint cards.',
    tags: ['3-Min Sprints', 'Zero Jargon', 'PDF Blueprint'],
    badge: 'Core Engine',
  },
  {
    icon: Calculator,
    title: 'Feasibility Lab & Tools',
    subtitle: 'Validated Financial Modeling',
    copy: 'Live CapEx engine, break-even analysis, runway burn calculators, and downloadable legal agreements including mutual NDAs and equity vesting.',
    tags: ['Payback Engine', 'Working Capital', 'LTV:CAC Math'],
    badge: 'Financial Lab',
  },
  {
    icon: Users,
    title: 'Curated Mentor Directory',
    subtitle: 'Administrator-reviewed advisor profiles',
    copy: 'Searchable directory of legal, financial, and operational advisors. Booking is paused until payment and meeting providers are configured.',
    tags: ['Reviewed Profiles', 'Booking Paused', 'Provider Setup Needed'],
    badge: 'Human Touch',
  },
  {
    icon: ShieldCheck,
    title: 'Compliance & Grant Radar',
    subtitle: 'Statutory Tracking & Funding',
    copy: 'Source-reviewed deadlines with reminder scans when email is configured, plus a source-linked funding directory.',
    tags: ['FBR / SECP Alerts', 'Startup Grants', 'Deadline Radar'],
    badge: 'Radar Tracking',
  },
]

const founderComparisons = [
  {
    problemNum: '01',
    problemTitle: 'Unclear Launch Sequencing & Early Attrition',
    problemDesc:
      'First-time founders get buried under conflicting YouTube videos, generic blog advice, and zero clear sequencing on what to do next.',
    solutionTitle: 'Personalized Four-Stage Roadmap',
    solutionDesc: 'A bite-sized, rule-based operating plan tailored to your industry, business stage, and budget.',
  },
  {
    problemNum: '02',
    problemTitle: 'High Advisory Retainer Costs',
    problemDesc:
      'Traditional business consulting firms often charge steep upfront retainers before product-market fit or unit economics are validated.',
    solutionTitle: 'Mentor Directory',
    solutionDesc:
      'Browse administrator-reviewed advisor profiles. Session booking stays paused until payment, cancellation, and meeting providers are configured.',
  },
  {
    problemNum: '03',
    problemTitle: 'Spreadsheet Guesswork & Blind CapEx',
    problemDesc:
      'Invented revenue figures and untested initial equipment estimates lead to sudden cash shortages and premature venture distress.',
    solutionTitle: 'Interactive Feasibility Lab',
    solutionDesc:
      'CapEx calculators that model fixed vs working capital, payback velocity, monthly burn rate, and viability indicators from template assumptions.',
  },
  {
    problemNum: '04',
    problemTitle: 'Missed Grants & Avoidable Filing Penalties',
    problemDesc:
      'Early entrepreneurs frequently miss FBR/SECP statutory deadlines or overlook official government and institutional funding programs.',
    solutionTitle: 'Compliance & Grant Radar',
    solutionDesc:
      'Verified deadline countdowns, statutory reminders, and source-linked grant listings from official programs and regional bodies.',
  },
]

/* 3D Interactive Card Component with Smooth Physics */
function TiltCard({ children, className = '' }) {
  const [transform, setTransform] = useState('')

  function handleMouseMove(e) {
    if (window.matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left - rect.width / 2
    const y = e.clientY - rect.top - rect.height / 2
    const rotX = -(y / (rect.height / 2)) * 6
    const rotY = (x / (rect.width / 2)) * 6
    setTransform(`perspective(1000px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale3d(1.01, 1.01, 1.01)`)
  }

  function handleMouseLeave() {
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)')
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform,
        transition: transform ? 'transform 0.08s ease-out' : 'transform 0.4s ease-out',
      }}
      className={`landing-tilt-card ${className}`}
    >
      {children}
    </div>
  )
}

/* Fast Animated Counter */
function StatNumber({ value, suffix = '', duration = 1200, trigger = false }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!trigger) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(value)
      return
    }
    let startTime = null
    let frameId

    function step(timestamp) {
      if (!startTime) startTime = timestamp
      const progress = Math.min((timestamp - startTime) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.floor(eased * value))
      if (progress < 1) {
        frameId = requestAnimationFrame(step)
      } else {
        setCount(value)
      }
    }

    frameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameId)
  }, [value, duration, trigger])

  return (
    <span>
      {count.toLocaleString()}
      {suffix}
    </span>
  )
}

/* Frequently Asked Questions */
function FaqSection() {
  const { tr } = useI18n()
  const [openIdx, setOpenIdx] = useState(0)

  const faqs = [
    {
      q: 'How does Business Craft Guide differ from generic advice or ChatGPT?',
      a: 'Business Craft Guide provides a sequenced framework, CapEx estimates, and compliance checklists. Confirm statutory requirements with the relevant authority or a qualified professional.',
    },
    {
      q: 'Are the CapEx and financial models accepted by banks and investors?',
      a: 'The calculators are planning aids, not bank-certified models. Review their assumptions and confirm requirements with your lender before using them in an application.',
    },
    {
      q: 'How are advisors and mentors vetted on the marketplace?',
      a: 'Mentor profiles are reviewed by platform administrators. Booking is paused until payment, cancellation, and meeting providers are configured.',
    },
    {
      q: 'Can I start using the platform for free?',
      a: 'Yes! You can generate your initial roadmap, access calculators, and chat with the AI Advisor on the free tier. No credit card is required to begin.',
    },
  ]

  return (
    <div className="space-y-3 max-w-3xl mx-auto">
      {faqs.map((faq, i) => (
        <div
          key={faq.q}
          className="rounded-2xl border border-line bg-paper overflow-hidden transition-all dark:border-white/10 dark:bg-white/5"
        >
          <button
            type="button"
            onClick={() => setOpenIdx(openIdx === i ? -1 : i)}
            aria-expanded={openIdx === i}
            className="flex w-full items-center justify-between p-5 text-start text-sm font-medium text-ink transition hover:text-pine dark:text-sand dark:hover:text-green-200"
          >
            <span>{tr(faq.q)}</span>
            <ChevronDown
              size={16}
              className={`text-ink/40 transition-transform dark:text-sand/40 ${openIdx === i ? 'rotate-180 text-pine dark:text-green-200' : ''}`}
            />
          </button>
          {openIdx === i && (
            <div className="border-t border-line/60 p-5 pt-3 text-xs leading-relaxed text-ink/70 dark:border-white/10 dark:text-sand/65">
              {tr(faq.a)}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function Landing() {
  const { dark, toggle } = useTheme()
  const { toggleLang, t, tr } = useI18n()
  const [statsVisible, setStatsVisible] = useState(false)
  const statsRef = useRef(null)
  const landingRef = useRef(null)

  // Content remains visible when motion is reduced or observers are unavailable.
  useEffect(() => {
    const root = landingRef.current
    if (!root || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    const elements = root.querySelectorAll('.scroll-reveal')
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    )

    root.classList.add('motion-ready')
    elements.forEach((el) => observer.observe(el))
    return () => {
      observer.disconnect()
      root.classList.remove('motion-ready')
    }
  }, [])

  // Observer for stats countup
  useEffect(() => {
    const el = statsRef.current
    if (!el) return
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStatsVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setStatsVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.25 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={landingRef}
      className="landing-experience relative min-h-screen bg-sand text-ink transition-colors duration-300 dark:bg-[#0d1710] dark:text-sand"
    >
      <Seo
        title="Business Craft Guide — Digital Advisory & Startup Operating System"
        description="Structured business operating system for Pakistani founders. Dynamic 4-stage roadmaps, CapEx and feasibility models, verified mentors, and compliance guidance."
        path="/"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'Business Craft Guide',
          url: getSiteUrl(),
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          description:
            'Advisory, roadmap planning, CapEx feasibility modeling, and compliance tracking platform for Pakistani SMEs.',
          areaServed: 'PK',
        }}
      />
      {/* Top Floating Glass Navigation Bar */}
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-line/60 bg-sand/90 backdrop-blur-md transition-colors dark:border-white/10 dark:bg-[#0d1710]/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:px-5 sm:py-3.5">
          <Logo size={34} />

          <nav className="hidden items-center gap-6 text-xs font-medium tracking-wide uppercase text-ink/70 dark:text-sand/70 xl:flex">
            <a href="#hero" className="transition hover:text-pine dark:hover:text-sand">
              {tr('Overview')}
            </a>
            <a href="#ideas" className="transition hover:text-pine dark:hover:text-sand">
              {tr('Business Ideas')}
            </a>
            <a href="#pillars" className="transition hover:text-pine dark:hover:text-sand">
              {tr('Platform')}
            </a>
            <a href="#simulator" className="transition hover:text-pine dark:hover:text-sand">
              {tr('CapEx Simulator')}
            </a>
            <a href="#outcomes" className="transition hover:text-pine dark:hover:text-sand">
              {tr('Outcomes')}
            </a>
            <a href="#stages" className="transition hover:text-pine dark:hover:text-sand">
              {tr('Stages')}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={toggleLang}
              title={t('langSwitchTitle')}
              aria-label={t('langSwitchTitle')}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2 py-1.5 text-[11px] font-medium text-ink/75 transition hover:border-pine hover:text-pine sm:px-3 sm:text-xs dark:border-white/15 dark:bg-white/10 dark:text-sand/80 dark:hover:border-moss dark:hover:text-moss"
            >
              <Globe size={13} />
              <span className="hidden min-[400px]:inline">{t('langSwitchLabel')}</span>
            </button>
            <button
              onClick={toggle}
              aria-label={tr(dark ? 'Switch to light mode' : 'Switch to dark mode')}
              className="rounded-full border border-line bg-paper p-1.5 text-ink/70 transition hover:border-pine hover:text-pine sm:p-2 dark:border-white/15 dark:bg-white/10 dark:text-sand/70 dark:hover:border-moss dark:hover:text-moss"
            >
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <Link
              to="/login"
              className="whitespace-nowrap rounded-full px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/80 transition hover:text-pine sm:px-4 sm:py-2 sm:text-xs dark:text-sand/80 dark:hover:text-white"
            >
              {tr('Sign in')}
            </Link>
            <Link
              to="/register"
              className="whitespace-nowrap rounded-full bg-pine px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-sand shadow-sm transition hover:bg-moss hover:shadow active:scale-95 sm:px-4 sm:py-2 sm:text-xs dark:bg-moss dark:hover:bg-pine"
            >
              {tr('Start Free')}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="top" className="pt-20">
        {/* ─── ACT 1: HERO SECTION ─── */}
        <section id="hero" className="landing-hero relative overflow-hidden px-5 py-12 lg:py-20">
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-60 dark:opacity-25"
            style={{
              backgroundImage: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(12, 59, 46, 0.16), transparent 70%)',
            }}
          />

          <div aria-hidden="true" className="landing-hero-ambient" />

          <div className="relative z-10 mx-auto max-w-7xl">
            <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
              {/* Left Column: Hero Copy & Actions */}
              <div className="landing-hero-copy scroll-reveal flex flex-col items-start">
                <span className="inline-flex items-center gap-2 rounded-full border border-pine/20 bg-pine/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-pine dark:border-moss/30 dark:bg-moss/10 dark:text-green-200">
                  <Sparkles size={13} className="text-pine dark:text-green-200" />{' '}
                  {tr('Digital Advisory & Startup Mentorship')}
                </span>

                <h1 className="mt-5 font-serif text-4xl leading-[1.08] text-pine dark:text-green-100 sm:text-6xl sm:leading-[1.06]">
                  {tr('Plan the venture before the money moves.')}
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-ink/75 dark:text-sand/70 sm:text-lg">
                  {tr(
                    'Business Craft Guide provides structured roadmaps, interactive financial planning tools, and an administrator-reviewed advisor directory. Session booking is currently paused.'
                  )}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-full bg-pine px-6 py-3.5 text-sm font-medium text-sand shadow-md transition hover:bg-moss hover:shadow-lg active:scale-95 dark:bg-moss dark:hover:bg-pine"
                  >
                    {tr('Launch My Roadmap')} <ArrowRight size={16} className="rtl:rotate-180" />
                  </Link>
                  <a
                    href="#ai-sandbox"
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-5 py-3.5 text-sm font-medium text-ink/80 transition hover:border-pine hover:bg-white dark:border-white/15 dark:bg-white/10 dark:text-sand/80"
                  >
                    <Sparkles size={15} className="text-pine dark:text-green-200" /> {tr('Try Live AI Advisor')}
                  </a>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-5 text-xs text-ink/60 dark:text-sand/60">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-pine dark:text-green-200" /> {tr('Free Tier Available')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-pine dark:text-green-200" />{' '}
                    {tr('Administrator-reviewed profiles')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-pine dark:text-green-200" /> {tr('SECP & SBP Aligned')}
                  </span>
                </div>
              </div>

              {/* Right Column: 3D Interactive Operating Portal Card */}
              <div className="scroll-reveal relative flex justify-center">
                <TiltCard className="relative w-full max-w-lg rounded-[32px] border border-line bg-pine p-8 text-sand shadow-2xl dark:border-white/15 dark:bg-[#11241a]">
                  {/* Card Header */}
                  <div className="flex items-center justify-between border-b border-white/15 pb-4">
                    <div className="flex items-center gap-2.5 text-xs uppercase tracking-wider text-sand/80">
                      <span className="h-2.5 w-2.5 rounded-full bg-moss animate-pulse-glow" />
                      {tr('Live Operating Portal')}
                    </div>
                    <span className="rounded-full bg-sand/15 px-3 py-1 text-xs font-semibold text-sand">
                      {tr('Active Sprint')}
                    </span>
                  </div>

                  {/* Stage Headline */}
                  <div className="mt-6">
                    <div className="font-serif text-3xl font-medium text-sand">{tr('Stage 2: Validation')}</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-sand/75">
                      {tr('Structured milestone checklist with bite-sized sprint tasks and zero jargon.')}
                    </p>
                  </div>

                  {/* Metrics Box */}
                  <div className="mt-6 space-y-3.5 rounded-2xl bg-black/25 p-5 text-xs backdrop-blur-sm">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <span className="text-sand/70">{tr('Onboarding to Plan')}</span>
                      <span className="font-semibold text-sand">{tr('Illustrative target')}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <span className="text-sand/70">{tr('3-Month Active Retention')}</span>
                      <span className="font-semibold text-sand">{tr('Not yet measured')}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sand/70">{tr('Capital Runway Buffer')}</span>
                      <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-pine">
                        {tr('18 Months (Sample Target)')}
                      </span>
                    </div>
                  </div>

                  {/* Floating Sprint Card Badge */}
                  <div className="animate-float absolute -bottom-5 -start-5 hidden rounded-2xl border border-line bg-paper p-4 text-ink shadow-xl dark:border-white/15 dark:bg-[#1b2b21] dark:text-sand sm:block">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-pine/10 text-pine dark:bg-moss/20 dark:text-green-200">
                        <Zap size={16} />
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-pine dark:text-green-200">
                          {tr('Sprint Card · 3-Min Action')}
                        </div>
                        <div className="text-xs font-medium text-ink/80 dark:text-sand/80">
                          {tr('Validate pricing with 10 target buyers')}
                        </div>
                      </div>
                    </div>
                  </div>
                </TiltCard>
              </div>
            </div>
          </div>
        </section>

        {/* ─── ACT 2: INTERACTIVE AI BUSINESS ADVISOR LIVE SANDBOX ─── */}
        <section
          id="ai-sandbox"
          className="relative px-5 py-16 lg:py-24 bg-sand/60 border-t border-line/60 dark:bg-white/[0.01] dark:border-white/10"
        >
          <div className="mx-auto max-w-7xl">
            <div className="scroll-reveal max-w-3xl mb-10">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
                <Sparkles size={14} /> {tr('High-Power Artificial Intelligence')}
              </span>
              <h2 className="mt-3 font-serif text-3xl text-pine dark:text-green-100 sm:text-5xl">
                {tr('Test the AI Business Advisor Live')}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink/75 dark:text-sand/70">
                {tr(
                  'Type any business idea or choose an industry model below to watch the intelligence engine synthesize a full CapEx model, regulatory checklist, and 90-day launch roadmap in seconds.'
                )}
              </p>
            </div>

            <div className="scroll-reveal">
              <Suspense fallback={<Skeleton className="h-80 w-full rounded-[32px]" />}>
                <AiAdvisorSandbox />
              </Suspense>
            </div>
          </div>
        </section>

        {/* ─── ACT 2.5: CURATED HIGH-VIABILITY BUSINESS IDEAS DIRECTORY ─── */}
        <section
          id="ideas"
          className="relative px-5 py-16 lg:py-24 bg-paper/60 border-t border-line/60 dark:bg-white/[0.02] dark:border-white/10"
        >
          <div className="mx-auto max-w-7xl">
            <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
              <BusinessIdeasDirectory />
            </Suspense>
          </div>
        </section>

        {/* ─── ACT 3: THE REALITY VS THE BUSINESS CRAFT OS ─── */}
        <section
          id="reality"
          className="relative px-5 py-16 lg:py-24 bg-paper/60 border-t border-line/60 dark:bg-white/[0.02] dark:border-white/10"
        >
          <div className="mx-auto max-w-7xl">
            <div className="scroll-reveal max-w-3xl">
              <span className="text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
                {tr('The Reality vs The Solution')}
              </span>
              <h2 className="mt-3 font-serif text-3xl text-pine dark:text-green-100 sm:text-5xl">
                {tr('Why early-stage ventures fail, and how we fix it.')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-ink/75 dark:text-sand/70">
                {tr(
                  "Most founders don't fail from lack of hustle—they fail from flawed sequencing and exorbitant advisory costs. We replaced friction with an actionable operating OS."
                )}
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {founderComparisons.map((item) => (
                <div
                  key={item.problemNum}
                  className="scroll-reveal rounded-3xl border border-line bg-paper p-7 shadow-sm transition-all hover:border-pine/50 hover:shadow-card dark:border-white/10 dark:bg-white/5 dark:hover:border-moss/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-rust dark:text-red-400">
                      {tr('Problem')} {item.problemNum}
                    </span>
                    <span className="text-xs text-ink/40 dark:text-sand/40">{tr('· The Obstacle')}</span>
                  </div>

                  <h3 className="mt-2 font-serif text-xl font-medium text-ink dark:text-sand">
                    {tr(item.problemTitle)}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-ink/70 dark:text-sand/60">{tr(item.problemDesc)}</p>

                  <div className="mt-5 border-t border-line/70 pt-4 dark:border-white/10">
                    <div className="flex items-center gap-2 text-xs font-semibold text-pine dark:text-green-200">
                      <CheckCircle2 size={15} />
                      <span>{tr('Business Craft Guide Solution')}</span>
                    </div>
                    <div className="mt-1 font-serif text-lg font-medium text-pine dark:text-green-200">
                      {tr(item.solutionTitle)}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink/70 dark:text-sand/65">
                      {tr(item.solutionDesc)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── ACT 4: THE 4 CORE OPERATING PILLARS ─── */}
        <section id="pillars" className="relative px-5 py-16 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="scroll-reveal max-w-3xl">
              <span className="text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
                {tr('Platform Architecture')}
              </span>
              <h2 className="mt-3 font-serif text-3xl text-pine dark:text-green-100 sm:text-5xl">
                {tr('The Four Operating Pillars')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-ink/75 dark:text-sand/70">
                {tr(
                  'Four integrated toolkits engineered to answer every crucial question across feasibility, legal readiness, mentorship, and statutory compliance.'
                )}
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {corePillars.map((pillar) => {
                const Icon = pillar.icon
                return (
                  <article
                    key={pillar.title}
                    className="landing-feature-card scroll-reveal group flex flex-col justify-between rounded-3xl border border-line bg-paper p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-pine hover:shadow-card dark:border-white/10 dark:bg-white/5 dark:hover:border-moss"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pine/10 text-pine transition-transform duration-300 group-hover:scale-110 dark:bg-moss/20 dark:text-green-200">
                          <Icon size={24} />
                        </div>
                        <span className="rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-semibold text-pine dark:bg-white/10 dark:text-sand">
                          {tr(pillar.badge)}
                        </span>
                      </div>

                      <div className="mt-6">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-brass-ink dark:text-yellow-400/80">
                          {tr(pillar.subtitle)}
                        </span>
                        <h3 className="mt-1 font-serif text-2xl text-pine dark:text-sand">{tr(pillar.title)}</h3>
                        <p className="mt-3 text-xs leading-relaxed text-ink/70 dark:text-sand/65">{tr(pillar.copy)}</p>
                      </div>
                    </div>

                    <div className="mt-8 border-t border-line/60 pt-4 dark:border-white/10">
                      <div className="flex flex-wrap gap-1.5">
                        {pillar.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[10px] font-medium text-ink/75 dark:border-white/10 dark:bg-white/10 dark:text-sand/75"
                          >
                            {tr(tag)}
                          </span>
                        ))}
                      </div>

                      <Link
                        to="/login"
                        className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-pine transition hover:text-moss dark:text-green-200 dark:hover:text-green-300"
                      >
                        {tr('Explore Toolkit')}{' '}
                        <ChevronRight size={14} className="transition-transform group-hover:translate-x-1" />
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* ─── ACT 5: INTERACTIVE CAPEX SIMULATOR ─── */}
        <section
          id="simulator"
          className="relative px-5 py-16 lg:py-24 bg-sand/60 border-t border-line/60 dark:bg-white/[0.01] dark:border-white/10"
        >
          <div className="mx-auto max-w-7xl">
            <div className="scroll-reveal max-w-3xl mb-10">
              <span className="text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
                {tr('Financial Modeling Simulator')}
              </span>
              <h2 className="mt-3 font-serif text-3xl text-pine dark:text-green-100 sm:text-5xl">
                {tr('Simulate Your Capital Feasibility')}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink/75 dark:text-sand/70">
                {tr(
                  'Adjust your capital allocation and sector to see fixed asset investment vs working capital buffers modeled in real time.'
                )}
              </p>
            </div>

            <div className="scroll-reveal">
              <Suspense fallback={<Skeleton className="h-72 w-full rounded-3xl" />}>
                <CapexSimulator />
              </Suspense>
            </div>
          </div>
        </section>

        {/* ─── ACT 6: ILLUSTRATIVE OUTCOME TARGETS ─── */}
        <section
          ref={statsRef}
          id="outcomes"
          className="relative px-5 py-16 lg:py-24 bg-paper/60 border-t border-line/60 dark:bg-white/[0.02] dark:border-white/10"
        >
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
                  {tr('Illustrative Planning Targets')}
                </span>
                <h2 className="mt-2 font-serif text-3xl text-pine dark:text-green-100">
                  {tr('Long-Horizon Ecosystem Targets')}
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink/65 dark:text-sand/60">
                  {tr(
                    'Figures below are illustrative product planning benchmarks rather than verified historical metrics. Live platform counts are computed from database activity inside the Administrator console.'
                  )}
                </p>
              </div>
              <span className="self-start rounded-full border border-line bg-sand px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink/70 dark:border-white/15 dark:bg-white/10 dark:text-sand/80">
                {tr('Illustrative Targets Only')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="scroll-reveal rounded-3xl border border-line bg-paper p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
                <div className="font-mono text-3xl font-bold text-pine dark:text-green-200 sm:text-5xl">
                  <StatNumber value={14500} suffix="+" trigger={statsVisible} />
                </div>
                <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  {tr('Illustrative founder target')}
                </div>
              </div>

              <div className="scroll-reveal rounded-3xl border border-line bg-paper p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
                <div className="font-mono text-3xl font-bold text-pine dark:text-green-200 sm:text-5xl">
                  <StatNumber value={42} suffix="%" trigger={statsVisible} />
                </div>
                <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  {tr('Illustrative time-to-market target')}
                </div>
              </div>

              <div className="scroll-reveal rounded-3xl border border-line bg-paper p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
                <div className="font-mono text-3xl font-bold text-pine dark:text-green-200 sm:text-5xl">
                  <StatNumber value={68} suffix="%" trigger={statsVisible} />
                </div>
                <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  {tr('Illustrative retention target')}
                </div>
              </div>

              <div className="scroll-reveal rounded-3xl border border-line bg-paper p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
                <div className="font-mono text-3xl font-bold text-pine dark:text-green-200 sm:text-5xl">
                  <StatNumber value={22} suffix="%" trigger={statsVisible} />
                </div>
                <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/60">
                  {tr('Illustrative mentor conversion target')}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── ACT 7: THE 8-STAGE OPERATING HIGHWAY ─── */}
        <section id="stages" className="relative px-5 py-16 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="scroll-reveal max-w-3xl">
              <span className="text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
                {tr('Execution Highway')}
              </span>
              <h2 className="mt-3 font-serif text-3xl text-pine dark:text-green-100 sm:text-5xl">
                {tr('End-to-End Operating Stages')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-ink/75 dark:text-sand/70">
                {tr(
                  'A structured, unhurried progression that prevents founders from jumping to code or marketing before unit economics are solved.'
                )}
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {roadmapStages.map((stage) => (
                <div
                  key={stage.step}
                  className="scroll-reveal group rounded-3xl border border-line bg-paper p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-pine dark:border-white/10 dark:bg-white/5 dark:hover:border-moss"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-brass-ink dark:text-yellow-400/80">
                      {tr('Stage')} {stage.step}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-ink/50 dark:text-sand/50">
                      <Clock size={12} /> {tr(stage.time)}
                    </span>
                  </div>

                  <h4 className="mt-3 font-serif text-xl font-medium text-pine dark:text-sand">{tr(stage.title)}</h4>

                  <p className="mt-2 text-xs leading-relaxed text-ink/65 dark:text-sand/60">{tr(stage.desc)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── ACT 8: FREQUENTLY ASKED QUESTIONS ─── */}
        <section
          id="faq"
          className="relative px-5 py-16 lg:py-24 bg-paper/60 border-t border-line/60 dark:bg-white/[0.02] dark:border-white/10"
        >
          <div className="mx-auto max-w-7xl">
            <div className="scroll-reveal max-w-3xl text-center mx-auto mb-12">
              <span className="text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
                {tr('Founder FAQ')}
              </span>
              <h2 className="mt-3 font-serif text-3xl text-pine dark:text-green-100 sm:text-4xl">
                {tr('Frequently Asked Questions')}
              </h2>
              <p className="mt-3 text-sm text-ink/70 dark:text-sand/60">
                {tr('Answers about the platform, its planning tools, and the advisor directory.')}
              </p>
            </div>

            <div className="scroll-reveal">
              <FaqSection />
            </div>
          </div>
        </section>

        {/* ─── ACT 9: FINAL COMMITMENT & CTA ─── */}
        <section id="join" className="relative overflow-hidden px-5 py-20 bg-pine text-sand dark:bg-[#11241a]">
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-30"
            style={{
              backgroundImage: 'radial-gradient(ellipse 60% 50% at 50% 50%, rgba(176, 141, 74, 0.3), transparent 70%)',
            }}
          />

          <div className="mx-auto max-w-4xl text-center">
            <span className="inline-block rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-sand/90">
              {tr('Zero-Risk Start')}
            </span>

            <h2 className="mt-6 font-serif text-3xl font-medium text-sand sm:text-5xl leading-tight">
              {tr('Plan your venture with clarity today.')}
            </h2>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-sand/80 sm:text-base">
              {tr(
                'Build your roadmap, explore financial planning tools, and browse administrator-reviewed advisor profiles.'
              )}
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3.5">
              <Link
                to="/register"
                className="rounded-full bg-sand px-7 py-3.5 text-sm font-semibold uppercase tracking-wider text-pine shadow-lg transition hover:bg-white active:scale-95"
              >
                {tr('Launch My Free Roadmap')}
              </Link>
              <Link
                to="/login"
                className="rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-medium text-sand transition hover:bg-white/20"
              >
                {tr('Sign In With Demo Account')}
              </Link>
            </div>
          </div>

          <footer className="mx-auto mt-20 max-w-6xl border-t border-white/15 pt-12 text-xs text-sand/65">
            <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4 pb-8 border-b border-white/10">
              <div className="space-y-3">
                <div className="font-serif text-base font-bold text-sand">{tr('Business Craft Guide')}</div>
                <p className="text-[11px] leading-relaxed text-sand/60">
                  {tr('Institutional advisory operating system for Pakistani SME founders and startup operators.')}
                </p>
                <div className="text-[11px] text-green-200">{tr('Islamabad, Pakistan')}</div>
              </div>

              <div>
                <div className="font-semibold uppercase tracking-wider text-sand/80 mb-3 text-[11px]">
                  {tr('Platform')}
                </div>
                <ul className="space-y-2 text-[11px]">
                  <li>
                    <a href="#hero" className="transition hover:text-sand">
                      {tr('Overview')}
                    </a>
                  </li>
                  <li>
                    <a href="#ideas" className="transition hover:text-sand">
                      {tr('Business Ideas')}
                    </a>
                  </li>
                  <li>
                    <a href="#pillars" className="transition hover:text-sand">
                      {tr('Pillars & OS')}
                    </a>
                  </li>
                  <li>
                    <a href="#simulator" className="transition hover:text-sand">
                      {tr('CapEx Simulator')}
                    </a>
                  </li>
                  <li>
                    <Link to="/toolkits" className="transition hover:text-sand">
                      {tr('Free Financial Calculators')}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="font-semibold uppercase tracking-wider text-sand/80 mb-3 text-[11px]">
                  {tr('Company & Help')}
                </div>
                <ul className="space-y-2 text-[11px]">
                  <li>
                    <Link to="/about" className="transition hover:text-sand">
                      {tr('About Platform')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/faq" className="transition hover:text-sand">
                      {tr('Frequently Asked Questions')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="transition hover:text-sand">
                      {tr('Contact Support Desk')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="transition hover:text-sand">
                      {tr('Sign In to Workspace')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="transition hover:text-sand">
                      {tr('Create Founder Account')}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="font-semibold uppercase tracking-wider text-sand/80 mb-3 text-[11px]">
                  {tr('Legal & Trust')}
                </div>
                <ul className="space-y-2 text-[11px]">
                  <li>
                    <Link to="/terms" className="transition hover:text-sand">
                      {tr('Terms of Service')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/privacy" className="transition hover:text-sand">
                      {tr('Privacy Policy')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/refund-policy" className="transition hover:text-sand">
                      {tr('Refund & Cancellation Policy')}
                    </Link>
                  </li>
                  <li className="pt-2 text-[10px] text-sand/80">
                    {/* TODO(legal): needs lawyer review before production launch */}
                    {tr('Regulatory notice: Not legal or financial advice.')}
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-[11px]">
              <div>
                &copy; {new Date().getFullYear()} {tr('Business Craft Guide. All rights reserved.')}
              </div>
              <div className="text-sand/80">
                {tr('Planning models and feasibility tools are guidance, not credit determinations.')}
              </div>
            </div>
          </footer>
        </section>
      </main>

      {/* Floating AI Business Advisor Widget Available on Landing Page */}
      <ChatWidget />
    </div>
  )
}

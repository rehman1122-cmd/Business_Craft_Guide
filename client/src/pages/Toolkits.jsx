import { LanguageToggle } from '../components/LanguageToggle'
import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  Copy,
  Download,
  FileDown,
  FileText,
  Flame,
  Moon,
  Percent,
  Printer,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, downloadWithAuth } from '../api'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useI18n, UiText } from '../context/I18nContext'
import { Logo } from '../components/Logo'
import { Seo } from '../components/Seo'
import { Button, Field, Panel, inputClass } from '../components/ui'
import { analyzeBreakEven, analyzeRunway, analyzeUnitEconomics } from '../lib/finance'
import { formatDomainLabel, formatExactPKR, formatPKR, humanizeQuestionKey } from '../lib/format'

export function Toolkits({ publicView = false }) {
  const { tr: translateStaticUi } = useI18n()
  const { token, user } = useAuth()
  const canUsePlan = user?.role !== 'member'
  const { dark, toggle } = useTheme()
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState('calculators')

  // Calculator 1: Break-even
  const [fixedCosts, setFixedCosts] = useState(250000)
  const [unitPrice, setUnitPrice] = useState(1500)
  const [variableCost, setVariableCost] = useState(600)

  // Calculator 2: Burn & Runway
  const [cashBalance, setCashBalance] = useState(3000000)
  const [monthlyRevenue, setMonthlyRevenue] = useState(400000)
  const [monthlyExpenses, setMonthlyExpenses] = useState(850000)

  // Calculator 3: Unit Economics
  const [marketingSpend, setMarketingSpend] = useState(150000)
  const [customersAcquired, setCustomersAcquired] = useState(30)
  const [avgOrderValue, setAvgOrderValue] = useState(12000)
  const [purchaseFrequency, setPurchaseFrequency] = useState(3.5)
  const [grossMarginPct, setGrossMarginPct] = useState(65)
  const [plannedUnits, setPlannedUnits] = useState(800)
  const [targetProfit, setTargetProfit] = useState(100000)

  // Live Business Plan Compiler
  const [compiledPlan, setCompiledPlan] = useState(null)
  const [planDownloadError, setPlanDownloadError] = useState('')
  const [loadingPlan, setLoadingPlan] = useState(false)

  // Copy notification state
  const [copiedKey, setCopiedKey] = useState('')

  const breakEven = analyzeBreakEven({ fixedCosts, unitPrice, variableCost, plannedUnits, targetProfit })
  const contributionMargin = breakEven.contribution
  const cmRatio = breakEven.contributionMarginPct
  const breakEvenUnits = breakEven.breakEvenUnits
  const breakEvenRevenue = breakEven.breakEvenRevenue || 0
  const safeFixedCosts = Math.max(0, Number(fixedCosts) || 0)
  const safeUnitPrice = Math.max(1, Number(unitPrice) || 1)
  const safeVarCost = Math.max(0, Number(variableCost) || 0)

  // SVG Chart geometry for Break-even
  const chartUnits = breakEven.viable ? breakEvenUnits : 100
  const qMax = Math.max(100, chartUnits * 2)
  const revMax = qMax * safeUnitPrice
  const costMax = safeFixedCosts + qMax * safeVarCost
  const yMax = Math.max(revMax, costMax, 1000) * 1.15

  const chartW = 540
  const chartH = 240
  const padLeft = 60
  const padBottom = 30
  const padTop = 20
  const padRight = 30
  const plotW = chartW - padLeft - padRight
  const plotH = chartH - padTop - padBottom

  const scaleX = (q) => padLeft + (q / qMax) * plotW
  const scaleY = (val) => padTop + plotH - (val / yMax) * plotH

  const xBe = breakEven.viable ? scaleX(breakEvenUnits) : padLeft
  const yBe = breakEven.viable ? scaleY(breakEvenRevenue) : scaleY(0)
  const xEnd = scaleX(qMax)
  const yFixed = scaleY(safeFixedCosts)
  const yCostEnd = scaleY(costMax)
  const yRevEnd = scaleY(revMax)
  const yZero = scaleY(0)

  const runway = analyzeRunway({ cashBalance, monthlyRevenue, monthlyExpenses })
  const netBurn = runway.netBurn
  const runwayMonths = runway.runwayLabel
  const runwayNum = runway.profitable ? 999 : (runway.runwayMonths ?? 6)

  const economics = analyzeUnitEconomics({
    marketingSpend,
    customersAcquired,
    avgOrderValue,
    purchaseFrequency,
    grossMarginPct,
  })
  const cac = economics.cac
  const ltv = economics.ltv
  const ltvToCac = economics.ltvToCac === null ? 'N/A' : `${economics.ltvToCacLabel}x`
  const ltvRatioNum = economics.ltvToCac
  const payback = economics.paybackMonths === null ? 'N/A' : cac === 0 ? 'Immediate' : `${economics.paybackLabel} Mo`

  function copyText(key, text) {
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(''), 2000)
  }

  async function loadBusinessPlan() {
    setLoadingPlan(true)
    try {
      if (token) {
        const res = await api('/roadmap/business-plan', { token })
        if (res.plan) {
          setCompiledPlan(res.plan)
        } else if (res.sections || res.businessName) {
          setCompiledPlan(res)
        }
      } else {
        // Fallback default structure
        setCompiledPlan({
          ventureName: "Founder's Enterprise Blueprint",
          industry: 'Multi-Sector SME',
          stage: 'Validation',
          entityType: 'Private Limited (Pvt Ltd)',
          executiveSummary:
            'A structured enterprise combining disciplined unit economics, compliance roadmaps, and verified advisor checkpoints.',
          stages: [
            {
              stageNumber: 1,
              title: 'Validation & Problem-Solution Fit',
              tasks: [
                {
                  taskTitle: 'Identify & Verify Core ICP Problem',
                  answers: {
                    Primary_Buyer: 'SME owners and commercial facility managers',
                    Pain_Point: 'High operational churn and lack of reliable vendor sequencing',
                    Willingness_to_Pay: 'PKR 15,000 to PKR 50,000 monthly retainer',
                  },
                },
                {
                  taskTitle: 'Conduct 20 Customer Discovery Interviews',
                  answers: {
                    Key_Pattern: '80% of respondents experience multi-week procurement delays',
                    Surprise_Finding: 'Willingness to pay upfront if delivery SLA is guaranteed',
                    Validation_Decision: 'Validated ICP with signed Letters of Intent',
                  },
                },
              ],
            },
            {
              stageNumber: 2,
              title: 'Legal, Corporate Structuring & Tax',
              tasks: [
                {
                  taskTitle: 'Determine Statutory Entity Structure',
                  answers: {
                    Entity_Type: 'Private Limited Company (SECP)',
                    Founders_Equity_Split: '60% Lead Founder / 40% Co-Founder with 4-year vesting',
                    Corporate_Bank: 'Corporate commercial bank account with digital payroll integration',
                  },
                },
              ],
            },
          ],
        })
      }
    } catch {
      // Fallback
    } finally {
      setLoadingPlan(false)
    }
  }

  async function handleDownloadPlan() {
    setPlanDownloadError('')
    const baseName = (compiledPlan?.ventureName || compiledPlan?.businessName || 'Business-Plan').replace(/\s+/g, '-')
    try {
      await downloadWithAuth('/roadmap/business-plan/export', `${baseName}-Blueprint.pdf`, { token })
    } catch (err) {
      setPlanDownloadError(err.message || 'Could not download the business plan. Please try again.')
    }
  }

  // Load the compiled business plan the first time its tab is opened
  useEffect(() => {
    if (canUsePlan && activeTab === 'plan' && !compiledPlan) {
      loadBusinessPlan()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the tab or session changes
  }, [activeTab, token, canUsePlan])

  return (
    <div className={`space-y-6 ${publicView ? 'mx-auto max-w-6xl px-4 py-8' : ''}`}>
      <Seo
        title="Free SME Financial Calculators — Break-Even, Runway, Unit Economics"
        description="Interactive, free financial calculators for Pakistani SMEs: break-even point, cash runway burn, CAC, and LTV:CAC ratios."
        path={publicView ? '/toolkits' : '/app/toolkits'}
        noindex={!publicView}
      />

      {publicView && (
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4 dark:border-white/10">
          <Link to="/" className="flex items-center gap-2">
            <Logo />
          </Link>
          <nav className="flex flex-wrap items-center gap-3">
            <LanguageToggle />
            <Link
              to="/"
              className="text-xs font-semibold text-ink/70 hover:text-pine dark:text-sand/70 dark:hover:text-green-300"
            >
              <UiText text="Home" />
            </Link>
            <Link to="/toolkits" className="text-xs font-semibold text-pine dark:text-green-300">
              <UiText text="Calculators" />
            </Link>
            <Link
              to="/login"
              className="text-xs font-semibold text-ink/70 hover:text-pine dark:text-sand/70 dark:hover:text-green-300"
            >
              <UiText text="Sign In" />
            </Link>
            <Link
              to="/register"
              className="rounded-full bg-pine px-3 py-1.5 text-xs font-medium text-sand hover:bg-moss dark:bg-moss dark:hover:bg-pine"
            >
              <UiText text="Get Started" />
            </Link>
            <button
              onClick={toggle}
              aria-label={translateStaticUi("Toggle visual theme")}
              className="rounded-full border border-line p-2 text-ink/70 hover:text-pine dark:border-white/20 dark:text-sand/70"
            >
              {dark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </nav>
        </header>
      )}

      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80">
            <UiText text="Financial Toolkits & Blueprints" />
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pine/30 bg-pine/5 px-2.5 py-0.5 text-[11px] font-semibold text-pine dark:border-moss/40 dark:bg-moss/10 dark:text-moss">
            <Sparkles size={11} /> {t('calculatorsOfflineBadge')}
          </span>
        </div>
        <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100">
          <UiText text="Calculators & Starter Templates" />
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60"> <UiText text={"Precision financial instruments, dynamic break-even curve models, unit economics threshold analyzers, and the live Sprint Cards Business Plan compiler."} /> </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3 dark:border-white/10">
        <button
          onClick={() => setActiveTab('calculators')}
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
            activeTab === 'calculators'
              ? 'bg-pine text-sand dark:bg-moss'
              : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
          }`}
        >
          <Calculator size={16} />
          <UiText text="Interactive Calculators" />
        </button>
        {canUsePlan && (
          <button
            onClick={() => setActiveTab('plan')}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === 'plan'
                ? 'bg-pine text-sand dark:bg-moss'
                : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
            }`}
          >
            <Sparkles size={16} /> <UiText text={"Sprint Cards Business Plan Compiler"} /> </button>
        )}
        <button
          onClick={() => setActiveTab('templates')}
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
            activeTab === 'templates'
              ? 'bg-pine text-sand dark:bg-moss'
              : 'border border-line bg-paper text-ink/70 hover:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand/70'
          }`}
        >
          <FileText size={16} />
          <UiText text="Document Starter Templates" />
        </button>
      </div>

      {/* Financial Modeling & Feasibility Disclaimer */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:border-amber-500/20 dark:bg-amber-950/20 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="space-y-1">
            <strong><UiText text={"Financial Modeling Disclaimer [REVIEW WITH A FINANCIAL ADVISOR]:"} /></strong>
            <p className="leading-relaxed"> <UiText text={"These calculators (Break-Even Units, CAC & LTV Thresholds, and Cash Runway Buffer) compute mathematical estimations based solely on user-supplied variables. They do not constitute formal financial advice, audit certifications, banking underwriting, or commercial feasibility guarantees. Real-world financial results depend on customer acquisition costs, churn rates, and operating discipline."} /> </p>
          </div>
        </div>
      </div>

      {activeTab === 'calculators' && (
        <div className="space-y-6">
          {/* Calculator 1: Break-even with Dynamic SVG Curve */}
          <Panel className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-pine/10 text-pine dark:bg-moss/20 dark:text-moss">
                  <TrendingUp size={18} />
                </div>
                <div>
                  <h2 className="font-serif text-xl dark:text-sand">
                    <UiText text="Break-Even & Unit Economics Engine" />
                  </h2>
                  <p className="text-xs text-ink/50 dark:text-sand/40"> <UiText text={"Live SVG cost-revenue curve showing the exact volume crossover threshold"} /> </p>
                </div>
              </div>
              <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-pine dark:bg-white/10 dark:text-sand">
                <UiText text="Contribution Margin:" />
                {cmRatio.toFixed(1)}%
              </span>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <Field
                  label="Total Monthly Fixed Costs (PKR)"
                  hint="Rent, executive payroll, SaaS, insurance"
                  htmlFor="be-fixed-costs"
                >
                  <input
                    id="be-fixed-costs"
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputClass}
                    value={fixedCosts}
                    aria-label={translateStaticUi("Total monthly fixed costs in PKR")}
                    onChange={(e) => setFixedCosts(Number(e.target.value))}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Selling Price / Unit (PKR)" htmlFor="be-unit-price">
                    <input
                      id="be-unit-price"
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputClass}
                      value={unitPrice}
                      aria-label={translateStaticUi("Selling price per unit in PKR")}
                      onChange={(e) => setUnitPrice(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="Variable Cost / Unit (PKR)" hint="COGS, packaging, delivery" htmlFor="be-variable-cost">
                    <input
                      id="be-variable-cost"
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputClass}
                      value={variableCost}
                      aria-label={translateStaticUi("Variable cost per unit in PKR")}
                      onChange={(e) => setVariableCost(Number(e.target.value))}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Planned Monthly Units" hint="Used for margin of safety" htmlFor="be-planned-units">
                    <input
                      id="be-planned-units"
                      type="number"
                      min="0"
                      step="1"
                      className={inputClass}
                      value={plannedUnits}
                      aria-label={translateStaticUi("Planned monthly units")}
                      onChange={(e) => setPlannedUnits(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="Target Monthly Profit (PKR)" htmlFor="be-target-profit">
                    <input
                      id="be-target-profit"
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputClass}
                      value={targetProfit}
                      aria-label={translateStaticUi("Target monthly profit in PKR")}
                      onChange={(e) => setTargetProfit(Number(e.target.value))}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="rounded-xl border border-line bg-sand/60 p-3 text-xs dark:border-white/10 dark:bg-white/5">
                    <span className="text-ink/50 dark:text-sand/40">
                      <UiText text="Break-Even Units:" />
                    </span>
                    <p className="mt-1 font-serif text-2xl font-bold text-pine dark:text-green-200">
                      {breakEven.viable ? `${breakEvenUnits.toLocaleString()} units` : <UiText text={"No break-even"} />}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-sand/60 p-3 text-xs dark:border-white/10 dark:bg-white/5">
                    <span className="text-ink/50 dark:text-sand/40">
                      <UiText text="Required Revenue:" />
                    </span>
                    <p className="mt-1 font-serif text-xl font-bold text-pine dark:text-green-200">
                      {breakEven.viable ? formatExactPKR(breakEvenRevenue, 2) : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-sand/60 p-3 text-xs dark:border-white/10 dark:bg-white/5">
                    <span className="text-ink/50 dark:text-sand/40">
                      <UiText text="Units for Target Profit:" />
                    </span>
                    <p className="mt-1 font-serif text-xl font-bold text-pine dark:text-green-200">
                      {breakEven.viable ? breakEven.unitsForTargetProfit.toLocaleString() : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-sand/60 p-3 text-xs dark:border-white/10 dark:bg-white/5">
                    <span className="text-ink/50 dark:text-sand/40">
                      <UiText text="Margin of Safety:" />
                    </span>
                    <p className="mt-1 font-serif text-xl font-bold text-pine dark:text-green-200">
                      {breakEven.marginOfSafetyPct === null ? '—' : `${breakEven.marginOfSafetyPct.toFixed(1)}%`}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-ink/70 dark:text-sand/60">{breakEven.diagnosis}</p>
              </div>

              {/* Dynamic SVG Break-Even Chart */}
              <div className="flex flex-col justify-between rounded-2xl bg-sand p-4 dark:bg-white/5">
                <div>
                  <div className="flex items-center justify-between text-xs text-ink/60 dark:text-sand/50">
                    <span className="font-semibold uppercase tracking-wider">
                      <UiText text="Dynamic Cost-Revenue Model" />
                    </span>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-rust" />
                        <UiText text="Total Cost" />
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-moss" />
                        <UiText text="Total Revenue" />
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 overflow-hidden rounded-xl border border-line bg-paper p-2 dark:border-white/10 dark:bg-[#0c160f]">
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto">
                      {/* Grid Lines */}
                      <line
                        x1={padLeft}
                        y1={yZero}
                        x2={chartW - padRight}
                        y2={yZero}
                        stroke="currentColor"
                        strokeOpacity="0.15"
                      />
                      <line
                        x1={padLeft}
                        y1={padTop}
                        x2={padLeft}
                        y2={yZero}
                        stroke="currentColor"
                        strokeOpacity="0.15"
                      />

                      {/* Fixed Cost Line (Dashed Slate) */}
                      <line
                        x1={padLeft}
                        y1={yFixed}
                        x2={xEnd}
                        y2={yFixed}
                        stroke="#8b949e"
                        strokeDasharray="4 4"
                        strokeWidth="1.5"
                      />

                      {/* Total Cost Line (Rust / Orange) */}
                      <line x1={padLeft} y1={yFixed} x2={xEnd} y2={yCostEnd} stroke="#c85a32" strokeWidth="2.5" />

                      {/* Total Revenue Line (Moss / Green) */}
                      <line x1={padLeft} y1={yZero} x2={xEnd} y2={yRevEnd} stroke="#2e6f40" strokeWidth="2.5" />

                      {breakEven.viable ? (
                        <line
                          x1={xBe}
                          y1={yZero}
                          x2={xBe}
                          y2={yBe}
                          stroke="#134e3f"
                          strokeDasharray="3 3"
                          strokeWidth="1.5"
                        />
                      ) : null}

                      {/* Break-Even Intersection Marker */}
                      {breakEven.viable ? (
                        <circle cx={xBe} cy={yBe} r="6" fill="#134e3f" stroke="#ffffff" strokeWidth="2" />
                      ) : null}

                      {/* Labels on SVG */}
                      <text
                        x={breakEven.viable ? xBe + 8 : padLeft + 8}
                        y={breakEven.viable ? yBe - 8 : padTop + 16}
                        fontSize="11"
                        fontWeight="bold"
                        fill="#134e3f"
                      >
                        {breakEven.viable
                          ? `Break-Even: ${breakEvenUnits.toLocaleString()} units`
                          : <UiText text={"No break-even at this price"} />}
                      </text>
                      <text x={padLeft + 4} y={yFixed - 5} fontSize="9" fill="#8b949e">
                        <UiText text="Fixed Overhead" />
                      </text>
                      <text x={padLeft} y={chartH - 8} fontSize="10" fill="currentColor" opacity="0.6"> <UiText text={"0 Units"} /> </text>
                      <text x={chartW - padRight - 55} y={chartH - 8} fontSize="10" fill="currentColor" opacity="0.6">
                        {qMax.toLocaleString()}
                        <UiText text="Units" />
                      </text>
                    </svg>
                  </div>
                </div>

                <div className="mt-3 text-xs text-ink/65 dark:text-sand/60">
                  {breakEven.viable ? (
                    <> <UiText text={"Every additional unit beyond"} /> <strong>{breakEvenUnits.toLocaleString()}</strong> <UiText text={"contributes"} />{' '}
                      <strong className="text-pine dark:text-moss">{formatExactPKR(contributionMargin)}</strong> <UiText text={"toward profit. Planned volume earns"} /> <strong>{formatExactPKR(breakEven.plannedProfit, 2)}</strong> <UiText text={"after fixed costs."} /> </>
                  ) : (
                    <> <UiText text={"Contribution per unit is"} /> <strong>{formatExactPKR(contributionMargin)}</strong><UiText text={". Volume cannot recover fixed costs until price exceeds variable cost."} /> </>
                  )}
                </div>
              </div>
            </div>
          </Panel>

          {/* Calculator 2: Unit Economics & CAC vs LTV Threshold Analyzer */}
          <Panel className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brass/20 text-brass-ink dark:bg-yellow-950/40 dark:text-yellow-300">
                  <Percent size={18} />
                </div>
                <div>
                  <h2 className="font-serif text-xl dark:text-sand"><UiText text={"Unit Economics CAC vs. LTV Threshold Analyzer"} /></h2>
                  <p className="text-xs text-ink/50 dark:text-sand/40"> <UiText text={"Verify whether lifetime customer value exceeds acquisition burn across venture benchmarks"} /> </p>
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  ltvRatioNum === null
                    ? 'bg-ink/5 text-ink dark:bg-white/10 dark:text-sand'
                    : ltvRatioNum >= 3.0
                      ? 'bg-moss/20 text-moss'
                      : ltvRatioNum >= 1.0
                        ? 'bg-brass/20 text-brass-ink dark:text-yellow-300'
                        : 'bg-rust/20 text-rust dark:text-red-300'
                }`}
              > <UiText text={"LTV : CAC ="} /> {ltvToCac}
              </span>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field
                    label="Total Marketing Spend (PKR)"
                    hint="Ads, sales salaries, content"
                    htmlFor="ue-marketing-spend"
                  >
                    <input
                      id="ue-marketing-spend"
                      type="number"
                      className={inputClass}
                      value={marketingSpend}
                      onChange={(e) => setMarketingSpend(Number(e.target.value))}
                      aria-label={translateStaticUi("Total marketing spend in PKR")}
                    />
                  </Field>
                  <Field label="New Customers Acquired" htmlFor="ue-customers-acquired">
                    <input
                      id="ue-customers-acquired"
                      type="number"
                      className={inputClass}
                      value={customersAcquired}
                      onChange={(e) => setCustomersAcquired(Number(e.target.value))}
                      aria-label={translateStaticUi("New customers acquired count")}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <Field label="Avg Order Value (PKR)" htmlFor="ue-avg-order-value">
                    <input
                      id="ue-avg-order-value"
                      type="number"
                      className={inputClass}
                      value={avgOrderValue}
                      onChange={(e) => setAvgOrderValue(Number(e.target.value))}
                      aria-label={translateStaticUi("Average order value in PKR")}
                    />
                  </Field>
                  <Field label="Purchases / Year" htmlFor="ue-purchases-year">
                    <input
                      id="ue-purchases-year"
                      type="number"
                      step="0.1"
                      className={inputClass}
                      value={purchaseFrequency}
                      onChange={(e) => setPurchaseFrequency(Number(e.target.value))}
                      aria-label={translateStaticUi("Purchases per year frequency")}
                    />
                  </Field>
                  <Field label="Gross Margin %" htmlFor="ue-gross-margin">
                    <input
                      id="ue-gross-margin"
                      type="number"
                      className={inputClass}
                      value={grossMarginPct}
                      onChange={(e) => setGrossMarginPct(Number(e.target.value))}
                      aria-label={translateStaticUi("Gross margin percentage")}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-xl bg-sand p-2.5 text-xs dark:bg-white/5">
                    <span className="text-[10px] text-ink/50 dark:text-sand/40">
                      <UiText text="Blended CAC" />
                    </span>
                    <p className="font-serif font-bold text-pine dark:text-sand">
                      {cac === null ? 'N/A' : cac > 0 && cac < 1 ? '< PKR 1' : formatPKR(cac)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-sand p-2.5 text-xs dark:bg-white/5">
                    <span className="text-[10px] text-ink/50 dark:text-sand/40">
                      <UiText text="Lifetime Value" />
                    </span>
                    <p className="font-serif font-bold text-moss">{formatPKR(ltv)}</p>
                  </div>
                  <div className="rounded-xl bg-sand p-2.5 text-xs dark:bg-white/5">
                    <span className="text-[10px] text-ink/50 dark:text-sand/40">
                      <UiText text="CAC Payback" />
                    </span>
                    <p className="font-serif font-bold text-ink dark:text-sand">{payback}</p>
                  </div>
                </div>
              </div>

              {/* Visual Benchmark Gauge */}
              <div className="flex flex-col justify-between rounded-2xl bg-sand p-5 dark:bg-white/5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/40"> <UiText text={"SaaS & Venture Capital Benchmark Scale"} /> </span>

                  {/* Benchmark Meter Bar */}
                  <div className="mt-4">
                    <div className="flex h-5 w-full overflow-hidden rounded-full border border-line text-[9px] font-bold text-white dark:border-white/10">
                      <div
                        className="flex w-1/5 items-center justify-center bg-rust/80"
                        title={translateStaticUi("< 1.0x (Value Destroying)")}
                      >
                        &lt;1x
                      </div>
                      <div
                        className="flex w-2/5 items-center justify-center bg-brass/80 text-ink"
                        title={translateStaticUi("1.0x - 2.9x (Sub-optimal)")}
                      >
                        1x - 3x
                      </div>
                      <div
                        className="flex w-2/5 items-center justify-center bg-moss"
                        title={translateStaticUi("3.0x - 5.0x (Healthy Venture Benchmark)")}
                      >
                        3x - 5x
                      </div>
                      <div className="flex w-1/5 items-center justify-center bg-pine" title={translateStaticUi("> 5.0x (Hyper Efficient)")}>
                        &gt;5x
                      </div>
                    </div>

                    <div className="mt-2 flex justify-between text-[10px] text-ink/50 dark:text-sand/40">
                      <span><UiText text={"Loss-Making"} /></span>
                      <span><UiText text={"Struggling"} /></span>
                      <span><UiText text={"Venture Benchmark"} /></span>
                      <span><UiText text={"Scale Capital"} /></span>
                    </div>
                  </div>

                  {/* Diagnostic Card */}
                  <div className="mt-5 rounded-xl border border-line bg-paper p-3 text-xs dark:border-white/10 dark:bg-white/5 space-y-1">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-ink dark:text-sand">
                        <UiText text="Diagnostic Analysis:" />
                      </span>
                      <span className="text-pine dark:text-moss">{ltvToCac} <UiText text={"Ratio"} /></span>
                    </div>
                    <p className="text-ink/70 dark:text-sand/60 text-[11px] leading-relaxed">{economics.diagnosis}</p>
                  </div>
                </div>

                <div className="mt-4 border-t border-line/60 pt-3 text-xs text-ink/50 dark:border-white/10 dark:text-sand/40"> <UiText text={"Standard payback period threshold:"} /> <strong><UiText text={"< 12 months"} /></strong> <UiText text={"for capital-efficient growth."} /> </div>
              </div>
            </div>
          </Panel>

          {/* Calculator 3: Burn Rate & Survival Runway */}
          <Panel className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rust/10 text-rust dark:bg-red-950/40 dark:text-red-300">
                  <Flame size={18} />
                </div>
                <div>
                  <h2 className="font-serif text-xl dark:text-sand">
                    <UiText text="Burn Rate & Runway Calculator" />
                  </h2>
                  <p className="text-xs text-ink/50 dark:text-sand/40"> <UiText text={"Determine remaining survival window before additional cash flow is required"} /> </p>
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  runwayNum >= 12
                    ? 'bg-moss/20 text-moss'
                    : runwayNum >= 6
                      ? 'bg-brass/20 text-brass-ink dark:text-yellow-300'
                      : 'bg-rust/20 text-rust dark:text-red-300'
                }`}
              >
                {runwayNum >= 12 ? <UiText text={"Healthy Buffer"} /> : runwayNum >= 6 ? 'Caution' : 'Critical Action'}
              </span>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <Field label="Cash in Bank (PKR)" htmlFor="burn-cash-balance">
                  <input
                    id="burn-cash-balance"
                    type="number"
                    className={inputClass}
                    value={cashBalance}
                    onChange={(e) => setCashBalance(Number(e.target.value))}
                    aria-label={translateStaticUi("Cash in bank in PKR")}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Monthly Inflow / Revenue (PKR)" htmlFor="burn-monthly-revenue">
                    <input
                      id="burn-monthly-revenue"
                      type="number"
                      className={inputClass}
                      value={monthlyRevenue}
                      onChange={(e) => setMonthlyRevenue(Number(e.target.value))}
                      aria-label={translateStaticUi("Monthly inflow or revenue in PKR")}
                    />
                  </Field>
                  <Field label="Total Monthly Outflows (PKR)" htmlFor="burn-monthly-expenses">
                    <input
                      id="burn-monthly-expenses"
                      type="number"
                      className={inputClass}
                      value={monthlyExpenses}
                      onChange={(e) => setMonthlyExpenses(Number(e.target.value))}
                      aria-label={translateStaticUi("Total monthly outflows in PKR")}
                    />
                  </Field>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl bg-sand p-5 dark:bg-white/5">
                <div>
                  <div className="text-xs uppercase tracking-wider text-ink/50 dark:text-sand/40">
                    <UiText text="Survival Runway" />
                  </div>
                  <div className="mt-2 font-serif text-3xl text-pine dark:text-green-200">
                    {runwayMonths} {runway.runwayMonths !== null && runway.runwayMonths <= 1200 ? <UiText text={"Months"} /> : ''}
                  </div>
                  <div className="text-sm text-ink/65 dark:text-sand/60">
                    <UiText text="Monthly net burn:" />
                    {formatPKR(netBurn)}
                    {runway.monthlySurplus > 0 ? ` · Surplus ${formatPKR(runway.monthlySurplus)}` : ''}
                  </div>
                  <div className="mt-2 text-xs text-ink/60 dark:text-sand/55">
                    <UiText text="Gross burn" />
                    {formatPKR(runway.grossBurn)} <UiText text={"· 20% revenue drop:"} /> <strong>{runway.stressRunwayLabel}</strong>
                    {runway.stressRunwayMonths !== null && runway.stressRunwayMonths <= 1200 ? ' months' : ''}
                    {runway.cashOutDate ? ` · Cash-out ${runway.cashOutDate}` : ''}
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-line/60 dark:border-white/10 text-xs text-ink/60 dark:text-sand/50">
                  {runway.diagnosis}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* Tab 2: Live Sprint Cards Business Plan Compiler */}
      {canUsePlan && activeTab === 'plan' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-line bg-sand/60 p-5 dark:border-white/10 dark:bg-white/5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-pine dark:text-moss"> <UiText text={"Modular 3-Question Sprint Architecture"} /> </span>
              <h3 className="mt-1 font-serif text-xl font-semibold dark:text-sand">
                <UiText text="Compiled Executive Business Plan" />
              </h3>
              <p className="mt-1 text-xs text-ink/65 dark:text-sand/60 max-w-xl"> <UiText text={"Instead of a daunting 20-page blank document, each roadmap task contains a 3-question micro-form. Your answers are dynamically unified below into a complete business plan."} /> </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPlan}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-pine dark:border-white/15 dark:bg-white/10 dark:text-sand"
              >
                <Download size={14} />
                <UiText text="Download Styled Plan" />
              </button>
              <Button variant="ghost" size="sm" onClick={() => window.print()}>
                <Printer size={14} />
                <UiText text="Print" />
              </Button>
              <Link to="/app/roadmap">
                <Button size="sm">
                  <UiText text="Edit Roadmap Sprint Cards" />
                  <ArrowRight size={14} />
                </Button>
              </Link>
            </div>
            {planDownloadError && (
              <p role="alert" className="w-full text-xs font-medium text-red-700 dark:text-red-300">
                {planDownloadError}
              </p>
            )}
          </div>

          {loadingPlan ? (
            <Panel className="p-12 text-center text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Compiling live Sprint Cards into structured business plan..."} /> </Panel>
          ) : compiledPlan ? (
            <div className="space-y-6">
              {/* Executive Header Card */}
              <Panel className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4 dark:border-white/10">
                  <div>
                    <span className="rounded-full bg-pine/10 px-2.5 py-0.5 text-xs font-semibold text-pine dark:bg-moss/20 dark:text-moss">
                      {formatDomainLabel('entity', compiledPlan.entityType) || 'SECP Private Limited (Pvt. Ltd.)'}
                    </span>
                    <h2 className="mt-2 font-serif text-3xl font-bold dark:text-sand">{compiledPlan.ventureName}</h2>
                    <p className="text-xs text-ink/60 dark:text-sand/60"> <UiText text={"Sector:"} /> {formatDomainLabel('industry', compiledPlan.industry)} <UiText text={"• Current Phase:"} />{' '}
                      {formatDomainLabel('stage', compiledPlan.stage)}
                    </p>
                  </div>
                  <div className="text-right text-xs text-ink/50 dark:text-sand/40"> <UiText text={"Generated via Business Craft Guide OS"} /> </div>
                </div>

                <div className="mt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/40">
                    <UiText text="Executive Summary" />
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink/80 dark:text-sand/80">
                    {compiledPlan.executiveSummary}
                  </p>
                </div>
              </Panel>

              {/* Sequenced Stages */}
              {(compiledPlan.stages || []).map((stg) => (
                <Panel key={stg.stageNumber} className="p-6 space-y-4">
                  <div className="flex items-center gap-2 border-b border-line pb-3 dark:border-white/10">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pine text-xs font-bold text-sand dark:bg-moss">
                      {stg.stageNumber}
                    </span>
                    <h3 className="font-serif text-lg font-semibold dark:text-sand">
                      <UiText text="Stage" />
                      {stg.stageNumber}: <UiText text={stg.title} />
                    </h3>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {(stg.tasks || []).map((t, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-line bg-paper p-4 text-xs dark:border-white/10 dark:bg-white/5"
                      >
                        <h4 className="font-semibold text-pine dark:text-moss">{t.taskTitle}</h4>
                        <div className="mt-3 space-y-2">
                          {Object.entries(t.answers || {}).map(([qKey, qVal]) => (
                            <div key={qKey} className="text-[11px]">
                              <span className="font-medium text-ink/60 dark:text-sand/60">
                                {t.questionLabels?.[qKey] || humanizeQuestionKey(qKey)}:
                              </span>
                              <p className="mt-0.5 text-ink dark:text-sand">{String(qVal)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Tab 3: Document Starter Templates */}
      {activeTab === 'templates' && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Template 1: NDA */}
          <Panel className="p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-pine/10 px-2.5 py-0.5 text-xs font-semibold text-pine dark:bg-moss/20 dark:text-moss">
                  <UiText text="Legal" />
                </span>
                <button
                  onClick={() =>
                    copyText(
                      'nda',
                      `MUTUAL NON-DISCLOSURE AGREEMENT (NDA)\n\nThis Mutual Non-Disclosure Agreement is entered into by and between the Disclosing Party and the Receiving Party.\n1. Purpose: Evaluation of potential commercial partnership and investment.\n2. Confidential Information: Includes proprietary technology, customer lists, financial models, and code.\n3. Obligations: The recipient agrees to hold all confidential information in strict trust for a term of 2 years.\n4. Governing Law: In accordance with standard commercial arbitration statutes.`
                    )
                  }
                  className="flex items-center gap-1 text-xs text-pine dark:text-moss"
                >
                  {copiedKey === 'nda' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'nda' ? <UiText text={"Copied"} /> : <UiText text={"Copy Text"} />}
                </button>
              </div>
              <h3 className="mt-3 font-serif text-2xl dark:text-sand"><UiText text={"Mutual Non-Disclosure Agreement (NDA)"} /></h3>
              <p className="mt-2 text-xs leading-relaxed text-ink/65 dark:text-sand/55"> <UiText text={"Standard mutual NDA covering confidential technical details, financial records, and proprietary business roadmaps during advisor or investor discussions."} /> </p>
              <div className="mt-4 rounded-xl bg-sand p-3 text-[11px] font-mono text-ink/75 dark:bg-white/5 dark:text-sand/70"> <UiText text={"Term: 2-year mutual confidentiality • Protection for IP, roadmaps, and financials."} /> </div>
            </div>
            <div className="mt-6 flex items-center justify-between pt-4 border-t border-line dark:border-white/10">
              <span className="text-xs text-ink/50 dark:text-sand/40"><UiText text={"Markdown / Plaintext"} /></span>
              <Button
                variant="ghost"
                onClick={() => {
                  const blob = new Blob(
                    [
                      `MUTUAL NON-DISCLOSURE AGREEMENT (NDA)\n\n1. Purpose: Evaluation of potential commercial partnership.\n2. Term: Two (2) years.\n3. Signatories: Founder & Counterparty.`,
                    ],
                    { type: 'text/plain' }
                  )
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'mutual-nda-template.txt'
                  a.click()
                }}
              >
                <FileDown size={14} />
                <UiText text="Download" />
              </Button>
            </div>
          </Panel>

          {/* Template 2: Pitch Deck Framework */}
          <Panel className="p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-brass/20 px-2.5 py-0.5 text-xs font-semibold text-brass-ink dark:bg-yellow-950/40 dark:text-yellow-300">
                  <UiText text="Fundraising" />
                </span>
                <button
                  onClick={() =>
                    copyText(
                      'pitch',
                      `10-SLIDE INVESTOR PITCH DECK STRUCTURE\n\nSlide 1: Problem (Pain points of target audience)\nSlide 2: Solution & Value Proposition\nSlide 3: Product Demo & Screenshots\nSlide 4: Market Size (TAM, SAM, SOM)\nSlide 5: Business Model & Pricing\nSlide 6: Traction & Key Metrics\nSlide 7: Competition & Moat\nSlide 8: Go-to-Market Distribution\nSlide 9: Team & Advisors\nSlide 10: The Ask & Use of Funds`
                    )
                  }
                  className="flex items-center gap-1 text-xs text-pine dark:text-moss"
                >
                  {copiedKey === 'pitch' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'pitch' ? <UiText text={"Copied"} /> : <UiText text={"Copy Text"} />}
                </button>
              </div>
              <h3 className="mt-3 font-serif text-2xl dark:text-sand"><UiText text={"10-Slide Investor Deck Blueprint"} /></h3>
              <p className="mt-2 text-xs leading-relaxed text-ink/65 dark:text-sand/55"> <UiText text={"The institutional standard outline used by top venture incubators to pitch angel investors and seed syndicates."} /> </p>
              <div className="mt-4 rounded-xl bg-sand p-3 text-[11px] font-mono text-ink/75 dark:bg-white/5 dark:text-sand/70"> <UiText text={"10 Slides • Problem, Solution, Market, Unit Economics, Team, and The Ask."} /> </div>
            </div>
            <div className="mt-6 flex items-center justify-between pt-4 border-t border-line dark:border-white/10">
              <span className="text-xs text-ink/50 dark:text-sand/40"><UiText text={"Presentation Outline"} /></span>
              <Button
                variant="ghost"
                onClick={() => {
                  const blob = new Blob(
                    [
                      `10-SLIDE INVESTOR PITCH DECK STRUCTURE\n\nSlide 1: Problem\nSlide 2: Solution\nSlide 3: Product\nSlide 4: Market Size\nSlide 5: Business Model\nSlide 6: Traction\nSlide 7: Moat\nSlide 8: GTM\nSlide 9: Team\nSlide 10: The Ask`,
                    ],
                    { type: 'text/plain' }
                  )
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'pitch-deck-blueprint.txt'
                  a.click()
                }}
              >
                <FileDown size={14} />
                <UiText text="Download" />
              </Button>
            </div>
          </Panel>

          {/* Template 3: Lean Business Plan */}
          <Panel className="p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-moss/20 px-2.5 py-0.5 text-xs font-semibold text-moss">
                  <UiText text="Strategy" />
                </span>
                <button
                  onClick={() =>
                    copyText(
                      'canvas',
                      `1-PAGE LEAN BUSINESS CANVAS\n\n1. Problem: Top 3 user problems.\n2. Customer Segments: Target demographics & ICP.\n3. Unique Value Proposition: Single clear message.\n4. Solution: 3 key features.\n5. Channels: Path to customers.\n6. Revenue Streams: Pricing, margins, lifetime value.\n7. Cost Structure: Fixed & variable burn.\n8. Key Metrics: Activation, retention, payback.`
                    )
                  }
                  className="flex items-center gap-1 text-xs text-pine dark:text-moss"
                >
                  {copiedKey === 'canvas' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'canvas' ? <UiText text={"Copied"} /> : <UiText text={"Copy Text"} />}
                </button>
              </div>
              <h3 className="mt-3 font-serif text-2xl dark:text-sand"><UiText text={"1-Page Lean Startup Canvas"} /></h3>
              <p className="mt-2 text-xs leading-relaxed text-ink/65 dark:text-sand/55"> <UiText text={"Replaces bulky 30-page business plans with an agile 9-box operational canvas."} /> </p>
              <div className="mt-4 rounded-xl bg-sand p-3 text-[11px] font-mono text-ink/75 dark:bg-white/5 dark:text-sand/70"> <UiText text={"Agile format • Fits onto single page • Updated weekly as hypotheses are validated."} /> </div>
            </div>
            <div className="mt-6 flex items-center justify-between pt-4 border-t border-line dark:border-white/10">
              <span className="text-xs text-ink/50 dark:text-sand/40"><UiText text={"Markdown Template"} /></span>
              <Button
                variant="ghost"
                onClick={() => {
                  const blob = new Blob(
                    [`1-PAGE LEAN CANVAS\n\nProblem | Solution | Value Prop | Channels | Revenue | Costs`],
                    { type: 'text/plain' }
                  )
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'lean-canvas.txt'
                  a.click()
                }}
              >
                <FileDown size={14} />
                <UiText text="Download" />
              </Button>
            </div>
          </Panel>

          {/* Template 4: Co-Founder Equity Vesting */}
          <Panel className="p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-rust/20 px-2.5 py-0.5 text-xs font-semibold text-rust dark:text-red-300">
                  <UiText text="Governance" />
                </span>
                <button
                  onClick={() =>
                    copyText(
                      'vesting',
                      `CO-FOUNDER EQUITY VESTING AGREEMENT\n\n1. Equity Allocation: Agreed equity percentage per founder.\n2. Vesting Schedule: 4-year vesting with a 1-year cliff.\n3. Acceleration: Single or double-trigger on acquisition.\n4. Role Expectations & Minimum Time Commitment: 40 hrs/week.\n5. Intellectual Property Assignment: All work belongs to the entity.`
                    )
                  }
                  className="flex items-center gap-1 text-xs text-pine dark:text-moss"
                >
                  {copiedKey === 'vesting' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'vesting' ? <UiText text={"Copied"} /> : <UiText text={"Copy Text"} />}
                </button>
              </div>
              <h3 className="mt-3 font-serif text-2xl dark:text-sand"><UiText text={"Co-Founder Equity Vesting Agreement"} /></h3>
              <p className="mt-2 text-xs leading-relaxed text-ink/65 dark:text-sand/55"> <UiText text={"Protects early founders from deadlock with 4-year vesting schedules, 1-year cliff, and IP assignment clauses."} /> </p>
              <div className="mt-4 rounded-xl bg-sand p-3 text-[11px] font-mono text-ink/75 dark:bg-white/5 dark:text-sand/70"> <UiText text={"Standard 4-yr vesting • 1-yr cliff • Critical for institutional equity rounds."} /> </div>
            </div>
            <div className="mt-6 flex items-center justify-between pt-4 border-t border-line dark:border-white/10">
              <span className="text-xs text-ink/50 dark:text-sand/40"><UiText text={"Legal Framework"} /></span>
              <Button
                variant="ghost"
                onClick={() => {
                  const blob = new Blob(
                    [`CO-FOUNDER EQUITY VESTING AGREEMENT\n\n4-Year Vesting | 1-Year Cliff | IP Assignment`],
                    { type: 'text/plain' }
                  )
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'founder-vesting-agreement.txt'
                  a.click()
                }}
              >
                <FileDown size={14} />
                <UiText text="Download" />
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </div>
  )
}

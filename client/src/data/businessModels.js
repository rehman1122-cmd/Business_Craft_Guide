export const BUSINESS_LEVEL_ORDER = ['micro', 'small', 'medium', 'large']

export const BUSINESS_LEVEL_PROFILES = {
  micro: {
    key: 'micro',
    label: 'Micro Enterprise',
    shortLabel: 'Micro',
    tierTag: 'Level 1 · Lean Launch (0.55×)',
    scaleMultiplier: 0.55,
    summary:
      'Founder-operated lean unit designed to validate demand, tighten cash conversion, and reach break-even with minimal fixed overhead.',
    recommendedLegalEntity: 'Sole Proprietorship + FBR Active NTN (or Single-Member Company for B2B contracts)',
    teamBand: '2–7 FTE (Founder-led sales, operations, and quality sign-off)',
    capitalBracket: 'PKR 1.2M – 3.5M total capital employed (sector-dependent)',
    financingMix: '70–100% founder equity / family capital; avoid fixed-rate debt until unit economics stabilize',
    governanceAndControls:
      'Daily cashbook & digital POS/ledger, weekly unit-margin audit, founder approval on every credit sale >15 days',
    complianceFocus:
      'FBR NTN registration, provincial sales tax registration (PRA/SRB/KPRA) where applicable, municipal trade licence',
    kpiTargets: {
      minUtilizationPct: 60,
      recommendedWcMonths: 3,
      targetPaybackMonths: 24,
    },
  },
  small: {
    key: 'small',
    label: 'Small Business',
    shortLabel: 'Small',
    tierTag: 'Level 2 · Reference SME (1.0×)',
    scaleMultiplier: 1,
    summary:
      'Reference single-site commercial operation with dedicated production/delivery staff, documented SOPs, and repeatable monthly customer contracts.',
    recommendedLegalEntity: 'Single-Member Company (SMC-Pvt) or Private Limited (Pvt. Ltd.) via SECP',
    teamBand: '4–15 FTE (Supervisor layer + specialized technicians/delivery staff)',
    capitalBracket: 'PKR 2.5M – 7.5M total capital employed (sector-dependent)',
    financingMix: '60–75% equity + 25–40% supplier trade credit or SBP SME working-capital facility',
    governanceAndControls:
      'Monthly P&L and cashflow reconciliation, inventory reorder points, formal vendor SLAs, dual-control bank payments',
    complianceFocus:
      'SECP annual returns, FBR active filer status & withholding statements, EOBI / provincial social security (PESSI/SESSI) above headcount threshold',
    kpiTargets: {
      minUtilizationPct: 68,
      recommendedWcMonths: 3,
      targetPaybackMonths: 30,
    },
  },
  medium: {
    key: 'medium',
    label: 'Medium Enterprise',
    shortLabel: 'Medium',
    tierTag: 'Level 3 · Scaling Unit (1.75×)',
    scaleMultiplier: 1.75,
    summary:
      'Multi-line or multi-shift commercial enterprise with middle management, formal QA/compliance, and institutional B2B/export distribution.',
    recommendedLegalEntity: 'SECP Private Limited (Pvt. Ltd.) with external Chartered Accountant / audit review',
    teamBand: '8–28 FTE (Department leads across operations, sales, finance, and QA)',
    capitalBracket: 'PKR 4.5M – 14M total capital employed (sector-dependent)',
    financingMix: '50–60% equity + 40–50% SME term/machinery lease (e.g., SBP LTFF/SME Asaan) & revolving credit',
    governanceAndControls:
      'ERP/accounting software, weekly variance & receivables aging (DSO < 21 days), documented HR policies and batch QA logs',
    complianceFocus:
      'Full SECP statutory filings, FBR Sales Tax / Tier-1 POS integration, PSQCA/PFA/sector licensing, labour & environmental inspections',
    kpiTargets: {
      minUtilizationPct: 72,
      recommendedWcMonths: 4,
      targetPaybackMonths: 33,
    },
  },
  large: {
    key: 'large',
    label: 'Large Commercial',
    shortLabel: 'Large',
    tierTag: 'Level 4 · Industrial / Multi-Branch (3.0×)',
    scaleMultiplier: 3,
    summary:
      'High-throughput commercial facility built for national retail chains, corporate SLAs, or direct export contracts with institutional governance.',
    recommendedLegalEntity: 'SECP Private Limited (Pvt. Ltd.) with audited financial statements & board reporting',
    teamBand: '12–50+ FTE (Functional directors, dedicated compliance, QA lab, and regional sales)',
    capitalBracket: 'PKR 8M – 25M+ total capital employed (sector-dependent)',
    financingMix: '45–55% institutional/promoter equity + 45–55% bank project finance, export refinance, or leasing',
    governanceAndControls:
      'Audited monthly management accounts, ISO/HACCP quality systems, automated inventory & receivables limits, multi-shift OEE tracking',
    complianceFocus:
      'Mandatory statutory audit, full FBR/provincial tax integration, export/chamber registrations (TDAP/PSEB/PSQCA), full labour & EHS compliance',
    kpiTargets: {
      minUtilizationPct: 75,
      recommendedWcMonths: 4,
      targetPaybackMonths: 36,
    },
  },
}

export function getLevelProfile(facilitySize = 'small') {
  return BUSINESS_LEVEL_PROFILES[facilitySize] || BUSINESS_LEVEL_PROFILES.small
}

export const CAPITAL_TIER_TO_LEVEL = {
  under5: 'micro',
  '5to15': 'small',
  '15to30': 'medium',
  above30: 'large',
}

export function getIdeaBusinessLevelKey(idea) {
  if (!idea) return 'small'
  if (idea.capitalTier && CAPITAL_TIER_TO_LEVEL[idea.capitalTier]) {
    return CAPITAL_TIER_TO_LEVEL[idea.capitalTier]
  }
  const capex = Number(idea.capexNum) || 0
  if (capex < 500000) return 'micro'
  if (capex <= 1500000) return 'small'
  if (capex <= 3000000) return 'medium'
  return 'large'
}

export function getIdeaBusinessLevel(idea) {
  return getLevelProfile(getIdeaBusinessLevelKey(idea))
}

const SECTOR_MODEL_FRAMEWORKS = {
  tech: {
    archetype: 'B2B Recurring SaaS & Managed Digital Services',
    revenueModelType: 'Monthly Subscription (MRR) + Setup Fee + Annual Enterprise Contracts',
    valueProposition:
      'Automates manual distributor/SME workflows in Urdu/English with zero enterprise IT overhead and rapid 14-day onboarding.',
    customerSegments: [
      'Pakistani SMEs, clinics, and distributors seeking mobile-first operational visibility',
      'GCC / US / UK mid-market clients buying dedicated remote digital execution',
      'Multi-branch retailers needing centralized cloud POS & automated reconciliation',
    ],
    revenueMechanics: [
      {
        stream: 'Recurring Retainer / SaaS MRR',
        share: '65%',
        note: 'Annual pre-pay discount improves negative working capital.',
      },
      {
        stream: 'Implementation & Onboarding Fee',
        share: '20%',
        note: 'Covers setup, data migration, and staff training.',
      },
      {
        stream: 'Usage Add-ons / Premium SLA',
        share: '15%',
        note: 'Extra API volume, WhatsApp templates, or priority support.',
      },
    ],
    channels: [
      'Founder-led LinkedIn outbound & vertical WhatsApp product demos',
      'Vertical channel partners (POS resellers, chartered accountants, clinic suppliers)',
      'Referral incentives across active business associations & co-working hubs',
    ],
    costDrivers: [
      'Engineering payroll, non-billable project time, training and recruitment',
      'Cloud hosting, backups, API usage, CRM seats and recurring software subscriptions',
    ],
    riskControls: [
      'PSEB IT company/freelancer registration for 0.25% export tax & inward remittance',
      'Lock 6–12 month annual contracts early to cap churn below 3%/month',
      'Collect 50% milestone deposit on custom integrations before sprint start',
    ],
    scaleFocus: {
      micro: 'Validate with 5–10 pilot accounts, productize onboarding, maintain <3 month CAC payback.',
      small: 'Hire dedicated Customer Success + SDR pair; standardize pricing tiers and SLA docs.',
      medium: 'Expand to GCC export billing via Payoneer/wire; launch partner reseller channel.',
      large: 'SOC-2 / ISO-27001 readiness, enterprise SSO, and multi-region account executives.',
    },
  },
  food: {
    archetype: 'Standardized Culinary Production & Multi-Channel Fulfillment',
    revenueModelType: 'Direct Dine-In/Takeaway + Aggregator Delivery + Corporate Catering',
    valueProposition:
      'Consistent taste, strict cold-chain & PFA hygiene standards, and tight portion costing delivering reliable food margin under peak loads.',
    customerSegments: [
      'Urban office workers, students, and families in high-density commercial zones',
      'Corporate offices & tech parks ordering recurring lunch/event catering',
      'Late-evening delivery aggregator customers within a 5 km rider radius',
    ],
    revenueMechanics: [
      {
        stream: 'Direct Walk-In / Own Ordering Channel',
        share: '50%',
        note: 'Highest contribution margin with zero aggregator commission.',
      },
      {
        stream: 'Foodpanda / Aggregator Delivery',
        share: '30%',
        note: 'Customer acquisition funnel with menu bundles protecting 25%+ net.',
      },
      {
        stream: 'Corporate / Subscription Meal Contracts',
        share: '20%',
        note: 'Predictable weekday base load stabilizing kitchen utilization.',
      },
    ],
    channels: [
      'High-visibility corner storefront or delivery-optimized dark kitchen hub',
      'WhatsApp VIP broadcast menu + QR table/packaging re-order links',
      'Corporate HR & office admin tasting boxes for recurring meal agreements',
    ],
    costDrivers: [
      'Food & packaging COGS (target 38–44% via weighted portion recipes)',
      'Kitchen energy (gas/electricity backup), prime rent, and aggregator commissions',
    ],
    riskControls: [
      'Provincial Food Authority (PFA/SFA) licensing, medical fitness cards & FIFO cold-storage logs',
      'Daily food-cost variance check against digital POS recipe consumption',
      'Negotiate direct wholesale poultry/dairy/grain supply rather than daily spot buying',
    ],
    scaleFocus: {
      micro: 'Master 6–8 hero SKUs to eliminate spoilage; drive direct WhatsApp repeat orders.',
      small: 'Document standardized spice/sauce commissary prep and shift-level POS waste control.',
      medium: 'Centralize prep kitchen feeding 2–3 express takeaway kiosks across city clusters.',
      large: 'Multi-city brand outlets + B2B corporate commissary with HACCP certification.',
    },
  },
  retail: {
    archetype: 'Omnichannel D2C Brand & Curated Physical Merchandising',
    revenueModelType: 'Online Storefront (COD & Digital Pay) + Flagship Retail + Wholesale',
    valueProposition:
      'High-trust curated product quality backed by transparent sizing/specs, fast 48-hour courier dispatch, and hassle-free exchange.',
    customerSegments: [
      'Tier-1 & Tier-2 digital shoppers aged 20–45 buying via Meta/TikTok discovery',
      'Repeat loyalty buyers ordering seasonal drops and bundled kits',
      'Boutique multi-brand stockists seeking reliable wholesale replenishment',
    ],
    revenueMechanics: [
      {
        stream: 'Direct D2C Ecommerce & Social Commerce',
        share: '55%',
        note: 'Owned customer data + higher gross margin.',
      },
      {
        stream: 'Studio / Flagship Experience Store',
        share: '30%',
        note: 'Higher AOV and lower return rate via in-person inspection.',
      },
      {
        stream: 'Curated B2B Stockist / Corporate Gifting',
        share: '15%',
        note: 'Bulk lot clearance stabilizing seasonal working capital.',
      },
    ],
    channels: [
      'Performance video ads (Meta, Instagram, TikTok) + Shopify/custom storefront',
      'WhatsApp concierge confirmation reducing COD return-to-origin (RTO) below 8%',
      'Pop-up kiosks in premier malls before committing to long-term leases',
    ],
    costDrivers: [
      'Finished inventory replenishment & safety stock (45–52% COGS)',
      'Digital ROAS / customer acquisition, packaging, and COD courier settlement float',
    ],
    riskControls: [
      'Strictly monitor COD return-to-origin (RTO) by city and pre-verify high-ticket orders',
      'Pre-negotiate 7–14 day COD settlement cycles (TCS/Leopards/PostEx) to protect working capital',
      'Keep slow-moving SKUs capped under 15% of stock via rapid flash bundles',
    ],
    scaleFocus: {
      micro: 'Launch hero capsule SKU (8–15 items) online with lean home/studio fulfillment.',
      small: 'Add showroom pick-up counter, ERP inventory sync, and automated WhatsApp order tracking.',
      medium: 'Open 2–3 city flagship stores plus private-label contract manufacturing runs.',
      large: 'National omnichannel retail chain + GCC/UK cross-border D2C fulfillment.',
    },
  },
  agri: {
    archetype: 'Precision Agri-Value Chain, Cold Storage & Farm-to-B2B Processing',
    revenueModelType: 'B2B Institutional Lots + Graded Retail Packs + Recurring Supply Contracts',
    valueProposition:
      'Reduces post-harvest farm spoilage and delivers graded, traceable, adulteration-free agricultural output year-round.',
    customerSegments: [
      'Urban supermarket chains, restaurants, and corporate buyers demanding steady grades',
      'Regional food processors & feed mills buying contract lots on specification',
      'Direct urban households paying a 15–25% quality premium for traceable produce/protein',
    ],
    revenueMechanics: [
      {
        stream: 'Grade-A Contracted B2B Supply',
        share: '60%',
        note: 'Lock weekly volumes with hotels, marts, and processors.',
      },
      {
        stream: 'Branded Retail Packs / Direct Subscriptions',
        share: '25%',
        note: 'Captures downstream value-add beyond raw commodity prices.',
      },
      {
        stream: 'By-product / Secondary Grade Valorization',
        share: '15%',
        note: 'Monetizes Grade-B produce, compost, or agri-waste.',
      },
    ],
    channels: [
      'Direct procurement agreements with supermarket produce buyers & HoReCa chefs',
      'Refrigerated farm-gate-to-city cold van milk runs',
      'Co-branded mandi/distributor wholesale relationships for surplus yield',
    ],
    costDrivers: [
      'Feed, seed/inputs, cold-chain diesel/solar backup, and shrink/mortality risk (55–68% COGS)',
      'Rural-to-urban refrigerated freight and working capital during harvest cycles',
    ],
    riskControls: [
      'Biosecurity, veterinary vaccination, or gap-certified agronomy protocols',
      'Diversify energy with hybrid solar-grid cold storage to avoid tariff spikes',
      'Forward-contract at least 40% of peak output before cycle stocking',
    ],
    scaleFocus: {
      micro: 'High-value niche crop/nursery or micro-flock selling direct to nearby urban buyers.',
      small: 'Standardize grading/cold-holding room and secure 5–10 recurring commercial buyers.',
      medium: 'Expand own processing/grading line plus contracted out-grower satellite farms.',
      large: 'Integrated commercial agro-industrial estate with export phytosanitary certification.',
    },
  },
  services: {
    archetype: 'Asset-Light Specialized Service Studio & SLA Contracting',
    revenueModelType: 'Project Fees + Annual Maintenance Contracts (AMC) + Retainers',
    valueProposition:
      'Delivers certified technician/specialist quality, transparent SLA turnaround, and reliable accountability missing in informal local trades.',
    customerSegments: [
      'Corporate offices, SMEs, and multi-site commercial buildings needing reliable vendors',
      'Affluent residential societies (DHA/Bahria/Model Town) seeking vetted home/auto care',
      'Foreign/SME clients outsourcing specialized compliance, design, or operational workflows',
    ],
    revenueMechanics: [
      {
        stream: 'Recurring AMC / Monthly Retainer Contracts',
        share: '55%',
        note: 'Smooths technician utilization across slow seasons.',
      },
      {
        stream: 'Diagnostic / Project Execution Fees',
        share: '35%',
        note: 'High-margin specialized work priced by value, not hourly labour.',
      },
      {
        stream: 'Parts / Consumables & Priority Dispatch',
        share: '10%',
        note: 'Curated OEM consumables bundled with service warranty.',
      },
    ],
    channels: [
      'Google Business Profile (local Maps SEO) + gated community resident directories',
      'Direct B2B facility-manager outreach and commercial vendor empanelment',
      'Before/after proof reels + referral credits for repeat facility bookings',
    ],
    costDrivers: [
      'Skilled technician/consultant salaries & certification training',
      'Service van fuel, specialized diagnostic tools, and digital dispatch coordination',
    ],
    riskControls: [
      'Strict job-sheet sign-offs, technician background verification, and digital invoicing',
      '30–50% advance on custom projects; milestone billing to prevent B2B receivable bloat',
      'Clear warranty terms separating labour SLA from OEM parts liability',
    ],
    scaleFocus: {
      micro: 'Founder-led specialist crew delivering flawless execution for initial 20 SLA accounts.',
      small: 'Formalize dispatch SOPs, branded service kits, and dedicated sales coordinator.',
      medium: 'Operate multi-zone service teams across city districts with cloud CRM & QA audits.',
      large: 'Multi-city B2B facilities management / national enterprise service contracting.',
    },
  },
  manufacturing: {
    archetype: 'Precision Light Industrial Fabrication & B2B Component Supply',
    revenueModelType: 'B2B Custom Lots + Private Label Manufacturing + Catalog Wholesale',
    valueProposition:
      'Consistent dimensional tolerances, shorter 14-day domestic lead times vs imports, and competitive PKR unit economics for SMEs.',
    customerSegments: [
      'Pakistani D2C brands and exporters seeking reliable local OEM/CMT partners',
      'Construction contractors, industrial plants, and packaging buyers replacing imports',
      'Regional wholesale distributors buying standardized fast-moving specs',
    ],
    revenueMechanics: [
      {
        stream: 'Contract / OEM Custom Production Runs',
        share: '65%',
        note: 'Molds/specs locked with 40–50% advance deposit.',
      },
      {
        stream: 'Standard Catalog Wholesale Lots',
        share: '25%',
        note: 'Fills off-peak machine hours between custom orders.',
      },
      {
        stream: 'Tooling / Prototyping & Scrap Recovery',
        share: '10%',
        note: 'Monetizes setup engineering and trimmed material.',
      },
    ],
    channels: [
      'Direct factory-visit sampling for procurement managers & brand founders',
      'Industrial cluster trade networks (Sundar, SIALKOT, Korangi, Faisalabad, Hattar)',
      'Digital spec catalogs distributed via WhatsApp Business & B2B directories',
    ],
    costDrivers: [
      'Raw industrial inputs (polymers, yarn, alloy, chemicals) at 55–68% of revenue',
      '3-phase WAPDA/DISCO industrial power & scheduled machine preventive maintenance',
    ],
    riskControls: [
      'First-article QA inspection before full batch run to eliminate costly rework',
      'Raw-material price escalation clauses on contracts >30 days',
      'Dual-shift scheduling + solar offset to protect margin against industrial power tariffs',
    ],
    scaleFocus: {
      micro: 'Focused job-shop capturing niche custom lots with high labor value-add.',
      small: 'Balanced semi-automated production line with dedicated floor supervisor and QA.',
      medium: 'Multi-line industrial shed targeting national brand contracts and Tier-1 suppliers.',
      large: 'Export-compliant ISO manufacturing facility supplying multinational/GCC buyers.',
    },
  },
  green: {
    archetype: 'Turnkey Clean-Energy Engineering, EPC & Circular Recycling',
    revenueModelType: 'EPC Turnkey Margin + O&M Subscriptions + Carbon/Scrap Offtake',
    valueProposition:
      'Quantifiable 18–36 month utility bill payback and bankable Tier-1 components mitigating grid tariff inflation and outages.',
    customerSegments: [
      'SME factories, cold storages, and poultry farms crippled by daytime DISCO tariffs',
      '5–20 Marla urban homeowners seeking net-metering or hybrid battery resilience',
      'Industrial buyers purchasing recycled pellets, briquettes, or EV fleet charging',
    ],
    revenueMechanics: [
      {
        stream: 'Turnkey EPC / Commodity Offtake Sales',
        share: '75%',
        note: 'Structured 50% advance / 40% delivery / 10% commissioning.',
      },
      {
        stream: 'Annual O&M, Cleaning & Monitoring SLA',
        share: '15%',
        note: 'Predictable recurring margin + upsell opportunity.',
      },
      {
        stream: 'Financing Origination / Energy Audit Fees',
        share: '10%',
        note: 'Assisting SMEs with SBP green financing documentation.',
      },
    ],
    channels: [
      'Direct commercial energy audits showing verified kWh savings vs DISCO bills',
      'AEDB/PEC engineering credentials + financing partnerships with commercial banks',
      'Housing-society solar clinics & industrial estate demonstrations',
    ],
    costDrivers: [
      'Tier-1 imported hardware / raw feedstock inventory (65–75% of project cost)',
      'Certified electrical/mechanical installation crews & AEDB net-metering coordination',
    ],
    riskControls: [
      'Lock FX / supplier quotes on receipt of 50% customer advance to eliminate currency exposure',
      'Verify AEDB / PEC licensing and structural earthing/surge compliance on every site',
      'Pre-qualify industrial offtakers for circular feedstock/pellet output before plant commissioning',
    ],
    scaleFocus: {
      micro: 'Focused audit/cleaning/micro-installation unit building verified local case studies.',
      small: 'AEDB-certified residential & SME EPC team executing 4–8 installations/month.',
      medium: 'Commercial & industrial C&I solar/recycling contractor with in-house engineering.',
      large: 'Multi-MW commercial EPC & industrial PPA/recycling utility operator.',
    },
  },
  health: {
    archetype: 'High-Trust Clinical Care, Diagnostics & Recurring Wellness',
    revenueModelType: 'Procedure/Scan Fees + Care Packages + B2B Corporate Panels',
    valueProposition:
      'Accessible neighbourhood specialist diagnostics and hygienic outpatient protocols with rapid digital reporting and transparent fees.',
    customerSegments: [
      'Middle-income urban families avoiding overcrowded tertiary hospital waits',
      'Referring local general physicians & specialists needing reliable diagnostics',
      'Corporate HR departments purchasing annual staff wellness & preventive screening',
    ],
    revenueMechanics: [
      {
        stream: 'Consultations, Scans & Core Procedures',
        share: '65%',
        note: 'High asset-utilization clinical room hours.',
      },
      {
        stream: 'Preventive Wellness & Multi-Visit Packages',
        share: '20%',
        note: 'Improves patient adherence and cash upfront.',
      },
      {
        stream: 'Corporate / Insurance Panel Billing',
        share: '15%',
        note: 'Steady weekday patient volume for diagnostics.',
      },
    ],
    channels: [
      'Doctor referral relationships within a 3 km medical catchment radius',
      'Google Maps local healthcare search + patient WhatsApp digital report delivery',
      'Residential community health camps & corporate screening drives',
    ],
    costDrivers: [
      'PMDC-licensed clinicians, nursing/paramedic staff, and medical consumables',
      'Medical equipment calibration/AMCs and sterile biomedical waste disposal',
    ],
    riskControls: [
      'Provincial Healthcare Commission (PHC/SHC) registration, PMDC licenses & DRAP-approved devices',
      'Strict patient consent forms, infection-control SOPs, and dual-verification lab QA',
      'Monitor diagnostic machine utilization daily to recover fixed lease/CapEx smoothly',
    ],
    scaleFocus: {
      micro: 'Asset-light home nursing, tele-health, or single-practitioner specialist setup.',
      small: 'Single-site primary clinic or collection/diagnostic center with 2–3 clinical rooms.',
      medium: 'Multi-specialty day-care clinic + in-house pathology & imaging suite.',
      large: 'Multi-branch diagnostic network or specialized flagship surgical/dental hospital.',
    },
  },
}

export function deriveIdeaBusinessModel(idea) {
  const level = getIdeaBusinessLevel(idea)
  const sectorKey = SECTOR_MODEL_FRAMEWORKS[idea?.sector] ? idea.sector : 'services'
  const base = SECTOR_MODEL_FRAMEWORKS[sectorKey]

  return {
    ideaId: idea?.id,
    title: idea?.title,
    sectorName: idea?.sectorName,
    level,
    archetype: base.archetype,
    revenueModelType: base.revenueModelType,
    valueProposition: `${idea?.summary || ''} — ${base.valueProposition}`,
    customerSegments: base.customerSegments,
    revenueMechanics: base.revenueMechanics,
    channels: base.channels,
    costDrivers: [
      ...base.costDrivers,
      'Social media content, photography and community management outside staff salaries',
      'Paid marketing, lead generation, sales visits and commissions on completed sales',
      'Consultancy, accounting, insurance and licence renewals. Separate setup fees from recurring bills.',
      'Include routine maintenance, backup power, staff benefits and contingency where applicable.',
      idea?.burn ? `Estimated monthly operating burn benchmark: ${idea.burn}` : null,
    ].filter(Boolean),
    riskControls: base.riskControls,
    scalePath: BUSINESS_LEVEL_ORDER.map((lvlKey) => {
      const prof = BUSINESS_LEVEL_PROFILES[lvlKey]
      return {
        key: lvlKey,
        shortLabel: prof.shortLabel,
        tierTag: prof.tierTag,
        legalEntity: prof.recommendedLegalEntity,
        focus: base.scaleFocus[lvlKey],
        isCurrentTarget: lvlKey === level.key,
      }
    }),
  }
}

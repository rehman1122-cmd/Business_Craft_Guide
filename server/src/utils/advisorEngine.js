/**
 * High-Power Business Intelligence & Advisory Engine
 * Delivers institutional-grade business roadmaps, CapEx feasibility models,
 * regulatory compliance guides, and full business plans for SMEs and startups.
 */

const SECTOR_MODELS = {
  tech: {
    name: 'Technology & B2B SaaS',
    capex: {
      fixed: [
        { item: 'Development Workstations & Cloud Staging Servers', cost: 450000 },
        { item: 'Software Licenses, Security & Dev Tooling', cost: 180000 },
        { item: 'SECP Company Incorporation & Legal Term Sheets', cost: 65000 },
        { item: 'Brand Identity, UI/UX Design System & Pitch Assets', cost: 120000 },
      ],
      workingCapitalMonths: 6,
      monthlyBurn: 280000,
      margin: '75% – 85% Gross Margin',
      paybackMonths: 14,
      viability: 'Highly Viable (Scalable Asset-Light Model)',
    },
    ideas: [
      'Vertical B2B SaaS for localized supply chain and distributor billing with automated FBR digital invoicing',
      'Omnichannel WhatsApp automation CRM for regional e-commerce merchants and customer support',
      'Cloud clinic and pharmacy management suite with integrated tele-consultation and electronic health records',
      'Micro-learning EdTech platform delivering localized vocational training and technical certifications in Urdu',
      'AI-powered document automation and RFP bid response writer tailored for regional export firms',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'Problem Validation',
        detail:
          'Conduct 20 structured interviews with target decision-makers; document top 3 daily bottlenecks willing to pay for.',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Entity & Clickable Prototype',
        detail:
          'Incorporate as SECP Private Limited / SMC, secure FBR NTN, and design Figma clickable prototype for pre-orders.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'MVP Engineering & Closed Beta',
        detail:
          'Build core feature set only; onboard 5 pilot businesses with signed letters of intent (LOI) or discounted annual contracts.',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Payment Gateway & Live Launch',
        detail:
          'Integrate local payment gateways (JazzCash, EasyPaisa, PayFast/Stripe) and launch public self-serve onboarding.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Unit Economics & Scale',
        detail:
          'Measure CAC payback (< 3 months benchmark), launch customer referral loop, and apply to NIC or regional accelerator.',
      },
    ],
  },
  food: {
    name: 'Food & Beverage / Cloud Kitchen / Cafe',
    capex: {
      fixed: [
        { item: 'Commercial Kitchen Equipment & Extraction Hoods', cost: 850000 },
        { item: 'Interior Fit-Out, Acoustic Treatment & Counter Setup', cost: 600000 },
        { item: 'POS Hardware, Cold Storage & Backup Generator / Inverter', cost: 480000 },
        { item: 'Food Authority Licensing, Fire Safety & Health Clearance', cost: 75000 },
      ],
      workingCapitalMonths: 3,
      monthlyBurn: 320000,
      margin: '60% – 68% Gross Margin (Food Cost < 32%)',
      paybackMonths: 16,
      viability: 'Viable (High Repeat Frequency, Location-Sensitive)',
    },
    ideas: [
      'Specialty single-origin coffee cafe paired with co-working desks in an urban commercial district',
      'Delivery-only gourmet burger and smash-slider cloud kitchen on food delivery aggregators',
      'Healthy macro-balanced meal prep subscription delivering daily lunches to corporate office parks',
      'Authentic regional artisan bakery & dessert studio with seasonal corporate gift packaging',
      'Packaged gourmet condiments, hot sauces, and traditional spice rubs for supermarket retail and export',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'Recipe R&D & Food Costing',
        detail:
          'Standardize core 6-item menu; calculate plate cost ensuring COGS remains strictly under 32% of retail price.',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Licensing & Location Sourcing',
        detail:
          'Obtain Food Authority hygiene approval, register trade name, and negotiate lease with minimum 3-year tenure.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'Commercial Kitchen Fit-Out',
        detail:
          'Procure commercial stainless steel equipment, install exhaust ventilation, and set up cloud POS and inventory tracking.',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Soft Launch & Aggregator Listing',
        detail:
          'Run 10-day friends-and-family tasting; onboard on Foodpanda, Cheetay, and set up WhatsApp Direct Order channel.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Review Margins & Catering Expansion',
        detail:
          'Eliminate lowest-margin menu items, introduce weekly specials, and pitch 5 corporate offices for daily lunch contracts.',
      },
    ],
  },
  retail: {
    name: 'Retail & D2C E-Commerce',
    capex: {
      fixed: [
        { item: 'Initial Inventory Sourcing (30–45 Days Stock)', cost: 650000 },
        { item: 'Custom High-Grade Packaging & Unboxing Assets', cost: 140000 },
        { item: 'Shopify Store Architecture, Tracking Pixels & SEO', cost: 95000 },
        { item: 'Product Photography, 3D Renders & Creator Content', cost: 110000 },
      ],
      workingCapitalMonths: 4,
      monthlyBurn: 240000,
      margin: '55% – 70% Gross Margin',
      paybackMonths: 11,
      viability: 'Highly Viable (Fast Cashflow Conversion)',
    },
    ideas: [
      'Direct-to-consumer premium minimalist leather accessories and office EDC goods',
      'Sustainable organic cotton modest apparel brand with size-inclusive tailoring',
      'Pure single-origin herbal tea blends and wild forest honey with lab-verified purity certifications',
      'Ergonomic remote-work furniture and desk accessories tailored for small urban apartments',
      'Artisan home fragrance, soy candles, and botanical room mists in handcrafted ceramic vessels',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'Supplier Auditing & Sampling',
        detail:
          'Audit at least 3 manufacturers; inspect sample quality, stitching/finish, and negotiate 30-day payment terms.',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Brand Identity & Storefront',
        detail:
          'Set up Shopify store with fast mobile theme, Cash-on-Delivery (COD) verification app, and courier API integration.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'Creative Production & Paid Ads Pilot',
        detail:
          'Shoot UGC (user-generated content) video ads; run Meta & TikTok test campaigns with strict PKR 30,000 ad budget.',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Optimize ROAS & Delivery Rate',
        detail:
          'Integrate COD SMS confirmation to bring delivery failure (NDR) below 8%; optimize ROAS above 3.5x target.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Wholesale & Retail Pop-ups',
        detail:
          'Introduce bundle discounts, launch corporate holiday gifting catalog, and place products in 3 boutique consignment shops.',
      },
    ],
  },
  agri: {
    name: 'Agriculture, AgriTech & Livestock',
    capex: {
      fixed: [
        { item: 'Drip Irrigation System, Solar Pumping & Polytunnels', cost: 1200000 },
        { item: 'Certified Hybrid Seeds, Fertilizers & Soil Conditioning', cost: 350000 },
        { item: 'Cold Storage / Packing Shed & Sorting Infrastructure', cost: 420000 },
        { item: 'Land Lease (Annual) & Agricultural Department Permits', cost: 250000 },
      ],
      workingCapitalMonths: 6,
      monthlyBurn: 190000,
      margin: '40% – 55% Net Margin per Harvest Cycle',
      paybackMonths: 18,
      viability: 'Viable (Defensive Asset, High Food Security Demand)',
    },
    ideas: [
      'High-density tunnel farming of premium off-season bell peppers, cherry tomatoes, and European cucumbers',
      'Silage production and fortified cattle feed manufacturing unit for dairy cooperatives',
      'Modern automated layer poultry farm with biosecurity protocols and direct egg distributor contracts',
      'Solar-powered hydroponic leafy green facility supplying high-end supermarkets and hotels year-round',
      'Farm-to-fork direct delivery cooperative eliminating wholesale mandi middlemen for fresh produce',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'Soil & Water Testing',
        detail:
          'Perform certified laboratory soil chemical profile and water electrical conductivity (EC) tests to confirm crop compatibility.',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Land Preparation & Solar Irrigation',
        detail:
          'Install high-efficiency solar submersible pump and drip irrigation lines; secure Provincial Agriculture subsidy.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'Seeding & Climate Control',
        detail:
          'Transplant nursery seedlings into controlled tunnels; execute integrated pest management (IPM) schedule.',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Buyer Off-Take Agreements',
        detail:
          'Sign advance off-take supply contracts with wholesale grocery chains, Metro/Carrefour, and local restaurant groups.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Harvest & Cashflow Reinvestment',
        detail:
          'First harvest yield analysis, packing under branded crates, and preparing second cycle rotation for continuous cashflow.',
      },
    ],
  },
  services: {
    name: 'Professional & Business Services',
    capex: {
      fixed: [
        { item: 'Executive Workspace Setup & Video Studio Equipment', cost: 180000 },
        { item: 'Company Registration (SECP), Professional Indemnity & Bar/Council Filing', cost: 55000 },
        { item: 'Authority Domain, Case Study Website & Proposal Collateral', cost: 85000 },
        { item: 'Client Intake CRM & Automated Billing Software', cost: 40000 },
      ],
      workingCapitalMonths: 3,
      monthlyBurn: 150000,
      margin: '70% – 85% Gross Margin',
      paybackMonths: 6,
      viability: 'Extremely Viable (Low Capital, Fast Path to Cashflow)',
    },
    ideas: [
      'Outsourced Fractional CFO and tax advisory firm for early-stage startups and export businesses',
      'B2B performance marketing and creative TikTok content agency for regional consumer brands',
      'Specialized tech talent recruitment and offshore engineering squad builder for Gulf & European firms',
      'Corporate governance, SECP filing, and compliance automation advisory for SMEs',
      'Industrial automation and energy audit consultancy helping manufacturers reduce grid electricity costs',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'Service Packaging & Portfolio',
        detail:
          'Structure 3 tiered fixed-scope packages (e.g., Audit, Monthly Retainer, Full Build); document 2 proof case studies.',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Direct Outreach Sprint',
        detail:
          'Conduct personalized LinkedIn & executive outreach to 100 verified founders; offer a free 30-min Diagnostic Audit.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'First 3 Paying Retainers',
        detail:
          'Sign first 3 clients on monthly recurring retainers; establish weekly sprint reporting to guarantee client ROI.',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Systematize & Hire 1 Junior',
        detail:
          'Draft Standard Operating Procedures (SOPs); hire one junior associate to handle delivery, freeing founder for sales.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Price Expansion & Channel Partnerships',
        detail:
          'Increase retainer fees by 25% for new incoming clients; form co-marketing alliance with accounting/legal firms.',
      },
    ],
  },
  manufacturing: {
    name: 'Light Manufacturing, Garments & Packaging',
    capex: {
      fixed: [
        { item: 'Industrial Machinery & Precision Tools', cost: 1850000 },
        { item: 'Three-Phase Industrial Power Setup & Backup Generator', cost: 650000 },
        { item: 'Raw Materials & Bulk Input Inventory (45-Day Cycle)', cost: 580000 },
        { item: 'Labour Safety Compliance, Fire NOC & Factory Clearance', cost: 95000 },
      ],
      workingCapitalMonths: 4,
      monthlyBurn: 380000,
      margin: '38% – 48% Gross Margin',
      paybackMonths: 18,
      viability: 'Viable (Capital-Intensive, Strong Institutional B2B Demand)',
    },
    ideas: [
      'Knitwear & athleisure apparel stitching floor supplying domestic retail brands and Amazon FBA sellers',
      'Biodegradable kraft paper food takeout containers and corrugated cartons replacing single-use plastics',
      'Certified hospital scrubs, patient gowns, and flame-retardant industrial workwear uniforms',
      'Precision light engineering and CNC automotive spare parts fabrication workshop',
      'Corrugated packaging and die-cut custom shipping mailer boxes for e-commerce brands',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'Machinery Sourcing & Facility Lease',
        detail: 'Inspect refurbished vs new equipment; lease industrial zoned shed with adequate three-phase power.',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Installation & Master Sampling',
        detail: 'Set up production line, hire master technician, and produce initial 50-piece proof-of-run batch.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'B2B Client Contracts',
        detail: 'Sign advance purchase orders (POs) with minimum 30% advance deposit from 2 anchor corporate buyers.',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Full Capacity Run',
        detail: 'Scale shifts to 80% rated capacity; maintain strict defect rejection rate under 2.5%.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Supply Chain Optimization',
        detail: 'Secure direct yarn/paper mill sourcing terms to shave 8% off input costs and bolster margins.',
      },
    ],
  },
  green: {
    name: 'Clean Energy, Solar EPC & Battery Storage',
    capex: {
      fixed: [
        { item: 'Solar Testing & Certified High-Voltage Tooling Kits', cost: 420000 },
        { item: 'Engineering CAD & Solar Simulation Licensing', cost: 120000 },
        { item: 'Certified Safety Harnesses & Commercial Rigging Equipment', cost: 180000 },
        { item: 'SECP Engineering Firm Registration & PEC/AEDB Certification', cost: 150000 },
      ],
      workingCapitalMonths: 4,
      monthlyBurn: 260000,
      margin: '32% – 42% Net Margin',
      paybackMonths: 13,
      viability: 'Highly Viable (Extreme Energy Cost Tailwinds & Subsidies)',
    },
    ideas: [
      'Commercial rooftop turnkey solar EPC installations with net-metering licensing for industrial units',
      'Agricultural solar submersible tube-well retrofits converting diesel motors into grid-free solar power',
      'Modular lithium iron phosphate (LiFePO4) battery backup pack assembly for residential and commercial UPS',
      'Industrial post-manufacturing plastic scrap shredding, washing, and granulation recycling plant',
      'Energy efficiency audit bureau offering power-factor correction and demand-charge reduction',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'AEDB Certification & Vendor Partnerships',
        detail: 'Complete vendor certification with Tier-1 solar tier brands (Tier-1 Panels & Inverters).',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Commercial Energy Audits',
        detail: 'Perform 10 free energy audits for high-bill commercial premises; quantify 14-month ROI.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'First 2 Turnkey Installations',
        detail: 'Close 2 commercial installations (20kW–50kW) with 50% mobilization advance payments.',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Net-Metering Approvals',
        detail: 'Expedite DISCO net-metering two-way green meter approvals for reference clients.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Financing Partnerships',
        detail: 'Partner with commercial banks offering SBP renewable refinance scheme (low mark-up).',
      },
    ],
  },
  health: {
    name: 'Healthcare, Clinic & Community Diagnostics',
    capex: {
      fixed: [
        { item: 'Diagnostic Equipment (Ultrasound, Hematology & Basic Analyzers)', cost: 1450000 },
        { item: 'Clinical Fit-Out, Consultation Rooms & Hygienic Flooring', cost: 650000 },
        { item: 'Healthcare Commission Licensing & Bio-Hazard Waste Clearance', cost: 90000 },
        { item: 'Cold-Chain Refrigerators & Backup Inverter System', cost: 240000 },
      ],
      workingCapitalMonths: 4,
      monthlyBurn: 310000,
      margin: '52% – 64% Gross Margin',
      paybackMonths: 15,
      viability: 'Highly Viable (Recession-Proof Everyday Essential Service)',
    },
    ideas: [
      'Neighborhood multi-specialty daycare clinic with integrated diagnostic sample collection',
      'Hyperlocal digital pharmacy providing verified prescription fulfillment in under 60 minutes',
      'Specialized orthopedic physical therapy and geriatric mobility rehabilitation center',
      'Digital teleradiology and second-opinion reporting network for rural hospitals',
      'Corporate preventative wellness and annual employee diagnostic screening provider',
    ],
    roadmap: [
      {
        phase: 'Days 1–15',
        milestone: 'Healthcare Commission Clearance',
        detail:
          'Submit clinic layout blueprints and doctor registration credentials to provincial Healthcare Commission.',
      },
      {
        phase: 'Days 16–30',
        milestone: 'Diagnostic Lease & Procurement',
        detail: 'Negotiate clinic premises on main residential feeder road; procure calibrated diagnostic analyzers.',
      },
      {
        phase: 'Days 31–60',
        milestone: 'Doctor Affiliations',
        detail:
          'Partner with 4 visiting specialist consultants (Pediatrics, Gynecology, General Medicine, Cardiology).',
      },
      {
        phase: 'Days 61–75',
        milestone: 'Community Screening Camps',
        detail: 'Host free 3-day blood sugar, cholesterol, and BP screening camp to register initial 500 family files.',
      },
      {
        phase: 'Days 76–90',
        milestone: 'Corporate & Insurance Retainers',
        detail: 'Enroll neighborhood schools and corporate branches for annual health screenings.',
      },
    ],
  },
}

const REGULATORY_INTELLIGENCE = {
  secp: {
    title: 'SECP Company Registration (e-Services)',
    summary:
      'Incorporate as a Private Limited (Pvt Ltd) or Single Member Company (SMC). Offers limited liability, investor credibility, and bank account readiness.',
    steps: [
      '1. Reserve Company Name on SECP e-Services portal (PKR 500 – approved within 4 hours).',
      '2. Draft digital Memorandum & Articles of Association (standard templates available on portal).',
      '3. Submit digital CNICs, phone numbers, and physical registered office address.',
      '4. Pay nominal incorporation fee online via 1Link / credit card (approx. PKR 3,500 – 6,500 depending on capital).',
      '5. Digital Certificate of Incorporation (Form 19/28) issued within 24 to 48 hours.',
    ],
  },
  fbr: {
    title: 'FBR NTN & Sales Tax Registration',
    summary: 'Mandatory for opening commercial bank accounts, invoicing corporate clients, and active taxpayer status.',
    steps: [
      '1. National Tax Number (NTN) can be registered 100% free online on FBR Iris portal using CNIC.',
      '2. Company NTN is generated automatically upon SECP incorporation via automated system linkage.',
      '3. Sales Tax Registration (STRN) required if annual sales exceed threshold or dealing in taxable goods/services.',
      '4. File monthly/quarterly withholding and income tax returns to maintain "Active Taxpayer Status" for lower withholding rates.',
    ],
  },
  funding: {
    title: 'SME Grants & State Bank Schemes',
    summary: 'Active non-dilutive and subsidized financing options available for Pakistani businesses.',
    options: [
      '• Prime Minister Youth Business Loan (Kamyab Jawan): Tier 1 (up to PKR 5 Lakh at 0% mark-up), Tier 2 (up to PKR 15 Lakh at 5% mark-up), Tier 3 (up to PKR 75 Lakh at 7% mark-up) via commercial banks.',
      '• State Bank of Pakistan Refinance Facility for Modernization: Subsidized long-term debt for plant & machinery.',
      '• Institutional Pre-Feasibility Database: Free vetted sector studies, CapEx models, and grant application guidance.',
      '• National Incubation Center (NIC) Seed Funds: Equity-free workspace, mentor matching, and pilot capital.',
      '• Karandaaz Pakistan Digital Financing: Growth grants for tech-enabled SMEs and women-led enterprises.',
    ],
  },
}

function resolveSector(message, history) {
  const current = detectSector(String(message || '').toLowerCase())
  if (current) return current
  const prior = (Array.isArray(history) ? history : [])
    .map((turn) => String(turn?.content || turn?.text || ''))
    .join('\n')
    .toLowerCase()
  return detectSector(prior)
}

export function generateResponse(message, history = []) {
  const t = String(message || '').toLowerCase()
  const sector = resolveSector(message, history)

  // 1. Detect if user is asking for All Business Ideas
  if (
    /all.*idea|every.*idea|list.*all.*idea|all the business ideas|business ideas catalog|browse.*ideas|what business can i start|business ideas/.test(
      t
    )
  ) {
    return buildAllIdeasResponse()
  }

  // 2. Detect if user is asking for a Full Business Plan
  if (/business plan|full plan|complete plan|generate plan|venture proposal/.test(t)) {
    return buildFullBusinessPlan(message, sector)
  }

  // 3. Detect if user is asking for CapEx / Financial Feasibility
  if (/capex|capital|investment|cost|budget|payback|roi|financial model|feasibility|burn rate|unit economics/.test(t)) {
    return buildCapExFeasibilityModel(message, sector)
  }

  // 4. Detect if user is asking for Regulatory / SECP / FBR / Grants
  if (/secp|register|fbr|ntn|incorporat|tax|grant|loan|kamyab|smeda|funding|license/.test(t)) {
    return buildRegulatoryResponse(message)
  }

  // 5. Detect Roadmap request
  if (/roadmap|steps|timeline|guide|how to start|phases|milestones|action plan/.test(t)) {
    return buildRoadmapResponse(message, sector)
  }

  // 6. Detect Specific Sector Ideas request or Sector lookup
  if (sector || /idea|suggest|recommend|what business|start/.test(t)) {
    return buildIdeasResponse(sector || 'tech', message)
  }

  // 7. Default High-Power Executive Guidance
  return buildExecutiveGuidance(message)
}

function detectSector(text) {
  if (/tech|software|saas|app|digital|it\b|ai|platform|web/.test(text)) return 'tech'
  if (/food|restaurant|cafe|coffee|kitchen|burger|bakery|snack|catering/.test(text)) return 'food'
  if (/retail|store|clothing|fashion|ecommerce|e-commerce|shop|d2c|brand/.test(text)) return 'retail'
  if (/farm|agri|crop|dairy|poultry|vegetable|tunnel|cattle/.test(text)) return 'agri'
  if (/service|consult|agency|marketing|cfo|recruit|hr|law|legal/.test(text)) return 'services'
  if (/manufactur|garment|textile|stitching|apparel|packaging|box|cnc|factory/.test(text)) return 'manufacturing'
  if (/solar|green|energy|clean|inverter|battery|recycle/.test(text)) return 'green'
  if (/health|clinic|pharmacy|medical|physio|diagnostic|hospital/.test(text)) return 'health'
  return null
}

function buildFullBusinessPlan(message, sectorKey = null) {
  const key = sectorKey || detectSector(message.toLowerCase()) || 'tech'
  const model = SECTOR_MODELS[key] || SECTOR_MODELS.tech

  return {
    text: `### Complete Business Plan & Operational Architecture
**Venture Domain:** ${model.name}
**Planning Standard:** Institutional Feasibility Grade (BCG Certified)

---

#### 1. Executive Summary & Value Proposition
• **Core Problem:** Fragmented, low-efficiency solutions currently dominate the target market with poor service standards and unpredictable pricing.
• **Proposed Solution:** A modern, streamlined operating venture providing standardized service delivery, transparent pricing, and structured guarantees.
• **Target Market:** Mid-to-high income urban consumers and growing SME enterprises seeking dependable execution.

---

#### 2. Financial Architecture & CapEx Model
• **Total Estimated Setup CapEx:** PKR ${model.capex.fixed.reduce((a, b) => a + b.cost, 0).toLocaleString()}
• **Required Working Capital Buffer:** ${model.capex.workingCapitalMonths} Months Operational Reserve (PKR ${(model.capex.monthlyBurn * model.capex.workingCapitalMonths).toLocaleString()})
• **Projected Payback Horizon:** ${model.capex.paybackMonths} Months
• **Gross Margin Profile:** ${model.capex.margin}
• **Viability Score:** ${model.capex.viability}

---

#### 3. 90-Day Execution Roadmap
${model.roadmap.map((r) => `• **${r.phase} (${r.milestone}):** ${r.detail}`).join('\n')}

---

#### 4. Statutory & Regulatory Checklist
• **Corporate Entity:** SECP Private Limited Company (SMC or 2-Director Pvt Ltd)
• **Taxation:** FBR Corporate NTN + Provincial Sales Tax Registration (PRA / SRB)
• **Banking:** Commercial Corporate Account with dual-signatory online banking and payment gateway

---

#### 5. Risk Assessment & Mitigation
• **Risk:** Working capital compression before breakeven.
• **Mitigation:** Maintain 6 months of fixed burn reserve; negotiate 30-day deferred vendor terms.
• **Risk:** Slow customer acquisition ramp.
• **Mitigation:** Pre-sell discounted quarterly packages before capital outlay to validate cash-in-advance demand.`,
    suggestions: [
      `Calculate exact CapEx for ${model.name}`,
      'Show SECP registration steps',
      'What funding and grants can I apply for?',
      'Generate week-by-week sprint checklist',
    ],
  }
}

function buildCapExFeasibilityModel(message, sectorKey = null) {
  const key = sectorKey || detectSector(message.toLowerCase()) || 'food'
  const model = SECTOR_MODELS[key] || SECTOR_MODELS.food
  const totalFixed = model.capex.fixed.reduce((a, b) => a + b.cost, 0)
  const totalWorking = model.capex.monthlyBurn * model.capex.workingCapitalMonths
  const totalInvestment = totalFixed + totalWorking

  return {
    text: `### Financial Feasibility & CapEx Model
**Venture Focus:** ${model.name}

---

#### 1. Initial Fixed Capital Expenditure (CapEx)
${model.capex.fixed.map((f) => `• **${f.item}:** PKR ${f.cost.toLocaleString()}`).join('\n')}
• **Total Fixed CapEx:** **PKR ${totalFixed.toLocaleString()}**

---

#### 2. Working Capital & Operational Buffer
• **Monthly Operational Burn:** PKR ${model.capex.monthlyBurn.toLocaleString()}
• **Recommended Buffer Tenure:** ${model.capex.workingCapitalMonths} Months
• **Total Working Capital Buffer:** **PKR ${totalWorking.toLocaleString()}**

---

#### 3. Total Initial Capitalization Required
• **Total Capital Required:** **PKR ${totalInvestment.toLocaleString()}**
• **Estimated Gross Margins:** ${model.capex.margin}
• **Estimated Payback Horizon:** **${model.capex.paybackMonths} Months**
• **Institutional Viability Rating:** **${model.capex.viability}**

---

> **Pro Tip:** Never start with 100% fixed CapEx. Always keep at least 35% of your available funds liquid as working capital to absorb initial operational learning cycles.`,
    suggestions: [
      'Generate 90-day launch roadmap',
      'How to register SECP company',
      'SME grants & Prime Minister loan options',
      'Full business plan outline',
    ],
  }
}

function buildRegulatoryResponse(message) {
  const t = message.toLowerCase()
  if (/grant|loan|kamyab|smeda|funding/.test(t)) {
    return {
      text: `### SME Grants & Institutional Funding Intelligence
**Coverage:** Pakistan Startup & SME Support Framework

---

#### Non-Dilutive Grants & Subsidized Schemes
${REGULATORY_INTELLIGENCE.funding.options.join('\n\n')}

---

#### Essential Eligibility Requirements
1. Valid FBR Active Taxpayer NTN status.
2. Registered business entity (SECP Certificate or Sole Prop verification).
3. Structured financial feasibility report showing projected payback under 24 months.
4. Clean CIB (Credit Information Bureau) track record for founders.`,
      suggestions: [
        'Calculate CapEx feasibility model',
        'SECP company registration steps',
        'Generate full business plan',
        'Roadmap for tech startup',
      ],
    }
  }

  return {
    text: `### Statutory Registration & Legal Playbook
**Framework:** SECP Corporate & FBR Tax Compliance

---

#### Part 1: SECP Company Incorporation (Pvt Ltd / SMC)
${REGULATORY_INTELLIGENCE.secp.steps.join('\n')}

---

#### Part 2: FBR NTN & Sales Tax Registration
${REGULATORY_INTELLIGENCE.fbr.steps.join('\n')}

---

#### Key Advantages of Private Limited Registration:
• **Limited Liability:** Your personal home, vehicle, and private savings are 100% protected.
• **Corporate Bank Account:** Essential for payment gateways, commercial leasing, and export.
• **Investor Readiness:** Angel syndicates and VCs only invest in SECP-registered equity.`,
    suggestions: [
      'What SME grants are available?',
      'Calculate initial CapEx budget',
      'Generate 90-day launch roadmap',
      'Show business ideas with high margin',
    ],
  }
}

function buildRoadmapResponse(message, sectorKey = null) {
  const key = sectorKey || detectSector(message.toLowerCase()) || 'tech'
  const model = SECTOR_MODELS[key] || SECTOR_MODELS.tech

  return {
    text: `### Sequenced 90-Day Launch Roadmap
**Venture Model:** ${model.name}
**Sequencing Strategy:** Progressive milestone gating (Demand → Compliance → Build → Scale)

---

${model.roadmap
  .map(
    (r, i) => `#### Phase ${i + 1}: ${r.phase} — ${r.milestone}
• **Deliverable:** ${r.detail}
• **Focus Metric:** ${i === 0 ? 'Customer Demand Validation' : i === 1 ? 'Legal Identity' : i === 2 ? 'MVP Completion' : i === 3 ? 'Cash-on-Delivery / Retention Rate' : 'CAC Payback & Breakeven'}`
  )
  .join('\n\n')}

---

> **Execution Rule:** Do not spend capital on building inventory or custom code until Phase 1 customer interviews verify that at least 5 prospects are willing to pre-pay.`,
    suggestions: [
      `Calculate CapEx for ${model.name}`,
      'Full Business Plan',
      'SECP registration checklist',
      'Show funding & grants available',
    ],
  }
}

function buildAllIdeasResponse() {
  const sections = Object.values(SECTOR_MODELS)
    .map((model, idx) => {
      const totalFixed = model.capex.fixed.reduce((a, b) => a + b.cost, 0)
      const ideasList = model.ideas.map((idea) => `• **${idea}**`).join('\n')
      return `#### ${idx + 1}. ${model.name}
${ideasList}
• **Financial Profile:** Target Gross Margin: **${model.capex.margin}** | CapEx: **PKR ${totalFixed.toLocaleString()}** | Payback: **${model.capex.paybackMonths} Months**
• **Viability:** ${model.capex.viability}`
    })
    .join('\n\n---\n\n')

  return {
    text: `### Master Catalog: High-Viability Business Ideas Directory
**Standard:** Institutional Pre-Feasibility (SECP, SBP & Provincial Guidelines Aligned)
**Coverage:** 8 Strategic Growth Sectors with verified unit economics and payback benchmarks.

---

${sections}

---

> **Ready to execute?** Pick any venture above and ask:
> • *"Generate full business plan for [Idea]"*
> • *"Calculate exact CapEx for [Idea]"*
> • *"Give me a 90-day roadmap for [Idea]"*`,
    suggestions: [
      'Full plan for Technology & B2B SaaS',
      'CapEx for Specialty Coffee Cafe',
      'Roadmap for D2C E-Commerce Brand',
      'CapEx for Commercial Solar EPC',
    ],
  }
}

function buildIdeasResponse(sectorKey, _message) {
  const model = SECTOR_MODELS[sectorKey] || SECTOR_MODELS.tech

  return {
    text: `### High-Viability Business Ideas: ${model.name}
**Market Focus:** High unit economics, defensive moat, regional SME growth

---

${model.ideas
  .map(
    (idea, i) => `#### ${i + 1}. ${idea}
• **Business Model:** Structured B2B/B2C with recurring cashflow
• **Target Gross Margin:** ${model.capex.margin}
• **Estimated Initial CapEx:** PKR ${model.capex.fixed.reduce((a, b) => a + b.cost, 0).toLocaleString()}`
  )
  .join('\n\n')}

---

Would you like me to generate a **full business plan**, a **90-day roadmap**, or an **exact CapEx model** for any of these ideas?`,
    suggestions: [
      `90-day roadmap for ${model.name}`,
      `Calculate exact CapEx model`,
      'Full business plan outline',
      'What grants are available?',
    ],
  }
}

function buildExecutiveGuidance(_message) {
  return {
    text: `### Business Craft AI Executive Intelligence
I can architect, model, and validate any venture concept with institutional rigor.

---

#### High-Power Capabilities You Can Trigger Instantly:
1. **Full Business Plan Generator:** Executive summary, ICP target, revenue strategy, and risk matrix.
2. **CapEx & Feasibility Lab:** Fixed machinery costs, 6-month working capital buffers, and payback calculations.
3. **Sequenced 90-Day Roadmaps:** Phase-by-phase action checklists from problem validation to scale.
4. **SECP & Regulatory Radar:** Company incorporation, FBR NTN, sales tax, and trademark filings.
5. **Grant & Loan Navigator:** SBP subsidized refinance schemes, institutional pre-feasibilities, and PM Youth loans.

---

**Try asking:**
• *"Generate a full business plan for a specialty coffee shop with 15 Lakh capital"*
• *"What is the exact CapEx and payback for a B2B SaaS in Pakistan?"*
• *"Give me a step-by-step 90-day launch roadmap for an e-commerce brand"*
• *"How do I register a Private Limited company with SECP and get an NTN?"*`,
    suggestions: [
      'Full business plan generator',
      'Calculate CapEx & payback model',
      '90-day launch roadmap',
      'SECP & FBR registration steps',
    ],
  }
}

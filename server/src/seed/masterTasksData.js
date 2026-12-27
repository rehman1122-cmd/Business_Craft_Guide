export const masterTasksSeed = [
  // ── Stage 1: Validation ──
  {
    taskId: 'val-01',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'Conduct 15 Problem-Discovery Customer Interviews',
    description:
      'Interview target prospects to identify their top 3 recurring headaches and quantify willingness-to-pay without pitching.',
    tooltip: 'Focus on past behavior and current spent workarounds rather than hypothetical promises.',
    isMandatory: true,
    prerequisites: [],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_buyer',
        question: 'Who is your exact primary buyer (job title, industry, or consumer profile)?',
        placeholder: 'e.g. Operations managers at 10-50 person logistics firms in Lahore',
      },
      {
        id: 'q_pain',
        question: 'What is their #1 daily bottleneck they currently spend time or money fixing?',
        placeholder: 'e.g. Manual invoice matching and delayed driver delivery reconciliations',
      },
      {
        id: 'q_current_spend',
        question: 'How much time or money do they currently lose each month to this issue?',
        placeholder: 'e.g. 15 hours/week of bookkeeping and PKR 80,000 in delayed reconciliations',
      },
    ],
    order: 1,
  },
  {
    taskId: 'val-02',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'Map Value Proposition Canvas & ICP Matrix',
    description:
      'Structure your product features specifically around verified pain relievers and gain creators for your target segment.',
    tooltip: 'A structured framework aligning customer jobs-to-be-done with your core product offering.',
    isMandatory: true,
    prerequisites: ['val-01'],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_core_promise',
        question: 'What is your single most important measurable outcome promise to the buyer?',
        placeholder: 'e.g. Cut reconciliation time from 3 days to under 15 minutes',
      },
      {
        id: 'q_killer_feature',
        question: 'What single feature delivers 80% of that promised value?',
        placeholder: 'e.g. Automated WhatsApp OCR receipt scanner and real-time dashboard ledger',
      },
      {
        id: 'q_alternative',
        question: 'Why will they switch from their current spreadsheet or manual workaround?',
        placeholder: 'e.g. Zero training needed, works natively inside WhatsApp with 100% FBR compliance',
      },
    ],
    order: 2,
  },
  {
    taskId: 'val-03',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'Benchmark Competitor Feature & Pricing Matrix',
    description:
      'Map 4 direct and indirect competitors on price, implementation speed, and service quality to pinpoint market white space.',
    tooltip: 'Identifies unaddressed niches where incumbent solutions are too expensive, bloated, or non-localized.',
    isMandatory: false,
    prerequisites: ['val-01'],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_top_competitors',
        question: 'Name 3 existing alternatives your customers currently choose between:',
        placeholder: 'e.g. Excel spreadsheets, legacy desktop ERPs, custom agency software',
      },
      {
        id: 'q_competitor_flaw',
        question: 'What is the biggest user complaint about these existing solutions?',
        placeholder: 'e.g. Cost $200+/mo, require dedicated IT staff, no localized Urdu support',
      },
      {
        id: 'q_defensible_wedge',
        question: 'What is your unfair wedge or localized distribution advantage?',
        placeholder: 'e.g. Direct integration with local bank accounts and 1/3rd the software footprint',
      },
    ],
    order: 3,
  },
  {
    taskId: 'val-04',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'Formulate Minimum Viable Offer & Pricing Hypothesis',
    description:
      'Set your initial pricing model and secure at least 3 non-binding Letters of Intent (LOIs) or advance deposits.',
    tooltip: 'Early cash or signed pilot letters represent the only genuine test of customer demand.',
    isMandatory: true,
    prerequisites: ['val-02'],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_pricing_model',
        question:
          'What is your initial unit pricing structure (monthly subscription, per-order fee, or flat retainer)?',
        placeholder: 'e.g. PKR 15,000/month flat fee per warehouse location',
      },
      {
        id: 'q_loi_target',
        question: 'How many pilot prospects have agreed to test or pre-order this offer?',
        placeholder: 'e.g. 5 pilot logistics companies signed trial agreements',
      },
      {
        id: 'q_breakeven_target',
        question: 'How many paying customers are required to cover your monthly operational burn?',
        placeholder: 'e.g. 18 active accounts to achieve cashflow positive',
      },
    ],
    order: 4,
  },
  {
    taskId: 'val-05',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'TAM, SAM, and SOM Market Sizing for Pakistan SME Sector',
    description:
      'Calculate bottom-up addressable market sizing across top commercial hubs and validate initial niche serviceable capture.',
    tooltip: 'Investors and lenders require a bottom-up methodology rather than top-down speculative figures.',
    isMandatory: false,
    prerequisites: ['val-01'],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_tam',
        question: 'What is the total theoretical addressable market in Pakistan for your category?',
        placeholder: 'e.g. 5.2 million SMEs generating $12B in trade',
      },
      {
        id: 'q_sam',
        question: 'What segment can your product realistically reach given language and geography?',
        placeholder: 'e.g. 85,000 registered commercial entities across tier-1 cities',
      },
      {
        id: 'q_som',
        question: 'What serviceable obtainable market share is targeted in year one?',
        placeholder: 'e.g. 500 active paying businesses within 12 months',
      },
    ],
    order: 5,
  },
  {
    taskId: 'val-06',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'Technical Architecture & Core Stack Feasibility Spike',
    description:
      'Construct a proof-of-concept prototype verifying core algorithmic or workflow mechanics before committing capital.',
    tooltip: 'De-risk critical technical bottlenecks before investing engineering hours into secondary UI.',
    isMandatory: true,
    prerequisites: ['val-02'],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_tech_stack',
        question: 'What core runtime, database, and infrastructure stack will power the MVP?',
        placeholder: 'e.g. Node.js, PostgreSQL/MongoDB, Redis, hosted on cloud container',
      },
      {
        id: 'q_sla_target',
        question: 'What are your availability, recovery time, and response latency targets?',
        placeholder: 'e.g. 99.5% uptime SLA, sub-300ms API response time',
      },
      {
        id: 'q_cost_scale',
        question: 'What will infrastructure cost when handling 10,000 monthly active users?',
        placeholder: 'e.g. Projected $180/month cloud infrastructure burn',
      },
    ],
    order: 6,
  },
  {
    taskId: 'val-07',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'Pilot Customer Success Agreement & Service Level Criteria',
    description:
      'Structure formal proof-of-concept agreements defining unambiguous quantifiable milestones required for paid conversion.',
    tooltip: 'Written sign-off criteria prevents endless unpaid pilots and sets clear boundaries.',
    isMandatory: false,
    prerequisites: ['val-04'],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_pilot_duration',
        question: 'What is the exact trial period duration and criteria for commercial signoff?',
        placeholder: 'e.g. 30-day proof of concept with predefined efficiency milestones',
      },
      {
        id: 'q_success_metric',
        question: 'What numerical KPI determines trial success for the customer?',
        placeholder: 'e.g. Minimum 40% reduction in processing cycle time',
      },
      {
        id: 'q_conversion_terms',
        question: 'What are the commercial terms if success criteria are satisfied?',
        placeholder: 'e.g. Automatic conversion to 12-month annual software license',
      },
    ],
    order: 7,
  },
  {
    taskId: 'val-08',
    stageNumber: 1,
    stageName: 'Stage 1: Validation',
    title: 'Regulatory Pre-Screening & Sector Clearance Audit',
    description:
      'Determine applicable regulatory oversight frameworks (SECP, SBP, PTA, DRAP) and outline statutory clearance path.',
    tooltip: 'Identifies sandbox eligibility or mandatory licensing before commercial capital deployment.',
    isMandatory: true,
    prerequisites: ['val-01'],
    filterTags: {
      stages: ['idea', 'mvp'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_regulator',
        question: 'Which statutory regulatory bodies govern your sector in Pakistan (SECP, SBP, PTA, DRAP, NEPRA)?',
        placeholder: 'e.g. State Bank of Pakistan sandbox guidelines and SECP fintech circulars',
      },
      {
        id: 'q_license_req',
        question: 'Does your operational model require special prior statutory licensing or approvals?',
        placeholder: 'e.g. PSO/PSP license required for money transmission, or exempt as pure SaaS',
      },
      {
        id: 'q_data_sovereignty',
        question: 'Are there localized data storage or privacy compliance restrictions?',
        placeholder: 'e.g. Compliance with PECA 2016 and National Cyber Security Policy requirements',
      },
    ],
    order: 8,
  },

  // ── Stage 2: Legal & Tax ──
  {
    taskId: 'leg-01',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'Select Legal Structure & Corporate Name Reservation',
    description:
      'Reserve company name on corporate registry and select between Sole Proprietorship, SMC, or Private Limited.',
    tooltip: 'A Private Limited company provides limited liability protection and enables equity shareholding.',
    isMandatory: true,
    prerequisites: ['val-04'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_entity_choice',
        question: 'Which legal structure did you select and why?',
        placeholder: 'e.g. SECP Private Limited (SMC) for limited liability and equity fundraising readiness',
      },
      {
        id: 'q_company_name',
        question: 'What is your officially reserved corporate trade name?',
        placeholder: 'e.g. VenturePath Technologies (Pvt.) Limited',
      },
      {
        id: 'q_directors',
        question: 'Who are the initial shareholders and what is the equity percentage split?',
        placeholder: 'e.g. 2 co-founders (60% CEO / 40% CTO) with standard 4-year vesting schedule',
      },
    ],
    order: 9,
  },
  {
    taskId: 'leg-02',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'Obtain National Tax Number (NTN) & Sales Tax Registration',
    description:
      'Register corporate NTN with the revenue authority and file for provincial sales tax registration (STRN/PRA/SRB).',
    tooltip: 'Required for executing enforceable commercial contracts, corporate bank accounts, and digital invoicing.',
    isMandatory: true,
    prerequisites: ['leg-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_ntn_status',
        question: 'What is your registered NTN number or current filing status?',
        placeholder: 'e.g. NTN issued online via FBR Iris portal within 24 hours of incorporation',
      },
      {
        id: 'q_sales_tax',
        question: 'Are your product offerings subject to Provincial Sales Tax or Federal VAT?',
        placeholder: 'e.g. Subject to PRA 16% on digital services; filed for voluntary sales tax registration',
      },
      {
        id: 'q_tax_withholding',
        question: 'Who is your nominated certified accountant or tax consultant for monthly filings?',
        placeholder: 'e.g. Retained licensed tax advisor for quarterly withholding tax statements',
      },
    ],
    order: 10,
  },
  {
    taskId: 'leg-03',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'Open Dedicated Commercial Corporate Bank Account',
    description:
      'Separate personal and operational finances with corporate online banking, payment gateway, and dual-signatory access.',
    tooltip: 'Commingling personal and business funds pierces the corporate veil and complicates tax audits.',
    isMandatory: true,
    prerequisites: ['leg-02'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_bank_name',
        question: 'Which commercial bank was selected for corporate accounts?',
        placeholder: 'e.g. Habib Bank Limited (HBL) / Meezan Bank Corporate Banking',
      },
      {
        id: 'q_payment_gateway',
        question: 'Which digital payment processor or gateway is integrated for customer checkout?',
        placeholder: 'e.g. PayFast, JazzCash Corporate, and Stripe for international card billing',
      },
      {
        id: 'q_signatories',
        question: 'What is the corporate bank account signing rule?',
        placeholder: 'e.g. Dual signatory for transactions above PKR 100,000',
      },
    ],
    order: 11,
  },
  {
    taskId: 'leg-04',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'Execute Founder Vesting Agreements & IP Assignment',
    description:
      'Draft intellectual property transfer agreements ensuring all code, trademarks, and assets belong strictly to the corporate entity.',
    tooltip: 'Protects the venture if a co-founder departs early and ensures investor data-room diligence clearance.',
    isMandatory: false,
    prerequisites: ['leg-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_vesting_cliff',
        question: 'What is the founder equity vesting schedule and cliff period?',
        placeholder: 'e.g. 4-year monthly vesting with a standard 1-year cliff',
      },
      {
        id: 'q_ip_ownership',
        question: 'Has all preliminary source code and brand marks been formally assigned to the company?',
        placeholder: 'e.g. Signed standard Invention Assignment & IP Transfer Deed',
      },
      {
        id: 'q_nda_terms',
        question: 'Are employee and contractor NDAs standard on all engineering hires?',
        placeholder: 'e.g. Yes, bilateral NDA and non-compete executed before repository access',
      },
    ],
    order: 12,
  },
  {
    taskId: 'leg-05',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'Register with PSEB or Trade Development Authority (TDAP)',
    description:
      'Secure statutory technology exporter or trade registration to claim legal 100% tax credits and facilitate foreign remittance inflows.',
    tooltip: 'PSEB registration is necessary to secure IT export tax credits under Income Tax Ordinance Section 65F.',
    isMandatory: false,
    prerequisites: ['leg-02'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_pseb_status',
        question: 'What is your current registration status with PSEB or relevant export authority?',
        placeholder: 'e.g. Applied online for PSEB IT/ITeS company registration certificate',
      },
      {
        id: 'q_tax_exemption',
        question: 'Are you eligible for export income tax credits or reduced withholding?',
        placeholder: 'e.g. 100% tax credit on IT export proceeds under Section 65F of Income Tax Ordinance',
      },
      {
        id: 'q_foreign_remittance',
        question: 'How are foreign inward remittances processed and documented (e-Form / PRC)?',
        placeholder: 'e.g. SBP Purpose Code 9111 with automated Proceeds Realization Certificates',
      },
    ],
    order: 13,
  },
  {
    taskId: 'leg-06',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'Draft Commercial Terms of Service, Privacy Policy & SLA',
    description:
      'Establish standard legal agreements protecting user data rights, liability boundaries, and uptime commitments.',
    tooltip: 'Protects the enterprise from civil dispute exposure and satisfies corporate client security reviews.',
    isMandatory: true,
    prerequisites: ['leg-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_tos_coverage',
        question: 'What user liabilities, acceptable use policies, and termination terms are specified?',
        placeholder: 'e.g. Clear limitation of liability capped at 3 months fees and standard indemnification',
      },
      {
        id: 'q_privacy_handling',
        question: 'How is personal customer data stored, encrypted, and processed?',
        placeholder: 'e.g. AES-256 encryption at rest, TLS 1.3 in transit, and opt-in user consent',
      },
      {
        id: 'q_dispute_clause',
        question: 'What is the designated governing law and dispute resolution mechanism?',
        placeholder: 'e.g. Governed by Pakistani law with mandatory arbitration in Lahore',
      },
    ],
    order: 14,
  },
  {
    taskId: 'leg-07',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'File Trademark & Brand Asset Protection with IPO Pakistan',
    description:
      'File trademark application TM-1 to protect proprietary brand names, logos, and taglines against counterfeiters.',
    tooltip:
      'Prior trademark registration is critical when applying for commercial bank loans and seeking investor funding.',
    isMandatory: false,
    prerequisites: ['leg-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_trademark_class',
        question: 'Under which Nice Classification classes will your brand name and logo be filed?',
        placeholder: 'e.g. Class 9 for software and Class 42 for cloud services',
      },
      {
        id: 'q_search_status',
        question: 'Has a preliminary search report been conducted via IPO Pakistan registry?',
        placeholder: 'e.g. Clean search report confirming no conflicting trademarks in Class 9 and 42',
      },
      {
        id: 'q_attorney_lead',
        question: 'Which registered trademark attorney or agent is handling the TM-1 filing?',
        placeholder: 'e.g. Certified corporate IP counsel filed Form TM-1',
      },
    ],
    order: 15,
  },
  {
    taskId: 'leg-08',
    stageNumber: 2,
    stageName: 'Stage 2: Legal & Tax',
    title: 'Structure Employee Stock Option Pool (ESOP) & Advisory Shares',
    description:
      'Formulate board-approved option plan rules to attract tier-one engineering and executive talent without immediate cash burn.',
    tooltip: 'A clear equity incentive scheme retains top performers during early cashflow constraints.',
    isMandatory: false,
    prerequisites: ['leg-04'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_pool_size',
        question: 'What percentage of fully diluted equity is reserved for the ESOP pool?',
        placeholder: 'e.g. 10% unallocated option pool approved by board of directors',
      },
      {
        id: 'q_esop_vesting',
        question: 'What standard vesting schedule applies to key early employees?',
        placeholder: 'e.g. 4-year vesting with 1-year cliff and monthly vesting thereafter',
      },
      {
        id: 'q_advisor_allocation',
        question: 'What advisory equity percentage and deliverables agreement is established?',
        placeholder: 'e.g. 0.5% to 1.0% advisory grant tied to quarterly milestone reviews',
      },
    ],
    order: 16,
  },

  // ── Stage 3: Financial Setup ──
  {
    taskId: 'fin-01',
    stageNumber: 3,
    stageName: 'Stage 3: Financial Setup',
    title: 'Build Dynamic CapEx Budget & Working Capital Buffer',
    description:
      'Calculate total upfront fixed asset deployment and secure at least 4 to 6 months of liquid operational burn reserve.',
    tooltip: 'Under-capitalizing operational buffer is the #1 statistical cause of early-stage venture insolvency.',
    isMandatory: true,
    prerequisites: ['leg-03'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_fixed_capex',
        question: 'What is your total initial fixed equipment & setup investment (PKR)?',
        placeholder: 'e.g. PKR 650,000 for servers, development laptops, and workspace fit-out',
      },
      {
        id: 'q_monthly_burn',
        question: 'What is your estimated monthly baseline operational burn rate (rent + wages + tools)?',
        placeholder: 'e.g. PKR 240,000 per month',
      },
      {
        id: 'q_reserve_runway',
        question: 'How many months of liquid operational runway do you currently hold?',
        placeholder: 'e.g. 6 months runway held in corporate liquid account',
      },
    ],
    order: 17,
  },
  {
    taskId: 'fin-02',
    stageNumber: 3,
    stageName: 'Stage 3: Financial Setup',
    title: 'Model Unit Economics & Contribution Margins',
    description:
      'Calculate Customer Acquisition Cost (CAC), Gross Margin per unit, and target Lifetime Value (LTV:CAC > 3x benchmark).',
    tooltip: 'A business with gross margins below 40% requires massive volume to survive operational shocks.',
    isMandatory: true,
    prerequisites: ['fin-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_cogs_ratio',
        question: 'What is your estimated Cost of Goods Sold (COGS) as a percentage of retail price?',
        placeholder: 'e.g. 18% COGS (yielding 82% gross margin)',
      },
      {
        id: 'q_cac_estimate',
        question: 'What is your blended Customer Acquisition Cost (CAC) target?',
        placeholder: 'e.g. PKR 3,500 per paying merchant acquired via outbound sales',
      },
      {
        id: 'q_ltv_cac_ratio',
        question: 'What is your projected LTV:CAC ratio based on expected retention?',
        placeholder: 'e.g. 4.8x LTV:CAC with average 14-month customer lifetime',
      },
    ],
    order: 18,
  },
  {
    taskId: 'fin-03',
    stageNumber: 3,
    stageName: 'Stage 3: Financial Setup',
    title: 'Implement Automated Bookkeeping & Receipt Ledger',
    description:
      'Deploy cloud accounting software to record daily sales, categorize expenses, and automate monthly P&L reconciliation.',
    tooltip: 'Clean accounting records are mandatory for commercial bank loans, SBP refinance, and angel investments.',
    isMandatory: false,
    prerequisites: ['leg-03'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_accounting_tool',
        question: 'Which cloud accounting platform or ERP is deployed?',
        placeholder: 'e.g. QuickBooks Online / Xero / Localized Cloud Ledger',
      },
      {
        id: 'q_audit_schedule',
        question: 'How frequently are bank statements and digital revenues formally reconciled?',
        placeholder: 'e.g. Weekly automated bank feed reconciliation with monthly balance sheet review',
      },
      {
        id: 'q_invoicing_system',
        question: 'How are client invoices generated and tracked for collection overdue?',
        placeholder: 'e.g. Automated PDF invoices with 7-day payment terms and automated payment reminders',
      },
    ],
    order: 19,
  },
  {
    taskId: 'fin-04',
    stageNumber: 3,
    stageName: 'Stage 3: Financial Setup',
    title: 'Build 3-Statement Rolling Cashflow & P&L Forecast Model',
    description:
      'Project dynamic 24-month income statement, cash balance, and balance sheet to determine working capital requirements.',
    tooltip: 'Visualizing cash low-points prevents payroll defaults during extended customer payment lags.',
    isMandatory: true,
    prerequisites: ['fin-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_revenue_drivers',
        question: 'What are the fundamental volume and pricing drivers in your monthly financial model?',
        placeholder: 'e.g. New customer adds, tier expansion, and monthly logo churn rate',
      },
      {
        id: 'q_working_capital',
        question: 'How does accounts receivable lag affect your monthly net operating cashflow?',
        placeholder: 'e.g. 45-day billing collection cycle requiring PKR 450,000 working capital buffer',
      },
      {
        id: 'q_zero_cash_date',
        question: 'What is your exact projected zero-cash date under conservative revenue scenarios?',
        placeholder: 'e.g. 11 months from date under zero revenue growth assumption',
      },
    ],
    order: 20,
  },
  {
    taskId: 'fin-05',
    stageNumber: 3,
    stageName: 'Stage 3: Financial Setup',
    title: 'Integrate Payment Gateway Settlement & Transaction Reconciliation',
    description:
      'Establish automated settlement workflows for mobile wallets and card acquiring with instant daily transaction auditing.',
    tooltip: 'Unreconciled merchant fees and delayed wallet payouts distort actual realized cash collections.',
    isMandatory: true,
    prerequisites: ['leg-03', 'fin-03'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_settlement_cycle',
        question: 'What is the settlement schedule and MDR percentage fee for each payment channel?',
        placeholder: 'e.g. JazzCash T+1 at 2.1%, Bank Card Gateway T+3 at 2.6% plus PKR 15',
      },
      {
        id: 'q_chargeback_handling',
        question: 'How are transaction disputes, refunds, and failed checkout webhooks handled?',
        placeholder: 'e.g. Automated webhook idempotency and instant customer credit reconciliation',
      },
      {
        id: 'q_tax_deduction_at_source',
        question: 'How is advance withholding tax on digital transactions (Section 236V/153) tracked?',
        placeholder: 'e.g. Automated vendor tax deduction register reconciled with monthly CPR filings',
      },
    ],
    order: 21,
  },
  {
    taskId: 'fin-06',
    stageNumber: 3,
    stageName: 'Stage 3: Financial Setup',
    title: 'Assess SBP SME Refinancing Schemes & Non-Dilutive Grants',
    description:
      'Identify concessionary credit facilities through State Bank of Pakistan refinance windows or non-dilutive grant funds.',
    tooltip: 'Concessionary SME loans offer low single-digit interest rates without diluting founder shareholding.',
    isMandatory: false,
    prerequisites: ['fin-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_grant_programs',
        question: 'Which government or development grants are available (Ignite, SMEDA, Karandaaz)?',
        placeholder: 'e.g. Ignite National Technology Fund seed grant application prepared',
      },
      {
        id: 'q_sbp_refinance',
        question: 'Are you eligible for SBP subsidized markup concessionary refinancing facilities?',
        placeholder: 'e.g. SBP SME Refinance Scheme for Women Entrepreneurs or IT Startups at 6% markup',
      },
      {
        id: 'q_application_timeline',
        question: 'What are the submission deadlines and audited documentation requirements?',
        placeholder: 'e.g. Submission in Q2 with verified 12-month business projections and NTN records',
      },
    ],
    order: 22,
  },
  {
    taskId: 'fin-07',
    stageNumber: 3,
    stageName: 'Stage 3: Financial Setup',
    title: 'Formulate Vendor Credit Terms & Working Capital Stress Test',
    description:
      'Stress-test business cashflow under prolonged collection delays and establish formal supplier credit limits.',
    tooltip: 'Managing cash conversion cycles allows the business to fund growth through operational float.',
    isMandatory: false,
    prerequisites: ['fin-01'],
    filterTags: {
      stages: ['idea', 'mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_payment_terms',
        question: 'What credit terms have you negotiated with major suppliers and vendors?',
        placeholder: 'e.g. 30-day net payment terms negotiated with primary hardware/cloud providers',
      },
      {
        id: 'q_stress_scenario',
        question: 'What occurs if client payment collection is delayed by 60 days?',
        placeholder: 'e.g. Reserve credit line covers payroll without defaulting on supplier invoices',
      },
      {
        id: 'q_inventory_turn',
        question: 'What is your expected inventory or service delivery turnover cycle?',
        placeholder: 'e.g. 21 days inventory conversion period with minimum buffer stock',
      },
    ],
    order: 23,
  },

  // ── Stage 4: Go-To-Market & Scale ──
  {
    taskId: 'gtm-01',
    stageNumber: 4,
    stageName: 'Stage 4: Go-To-Market',
    title: 'Deploy Founder-Led Outbound Acquisition Loop',
    description:
      'Execute direct outreach to 100 qualified target accounts; measure conversion from initial message to booked product demo.',
    tooltip:
      'Early-stage B2B distribution should always be founder-led until messaging and objection handling are perfected.',
    isMandatory: true,
    prerequisites: ['fin-02'],
    filterTags: {
      stages: ['mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_outreach_channel',
        question: 'What is your primary outbound acquisition channel?',
        placeholder: 'e.g. Personalized LinkedIn executive outreach and direct WhatsApp introductions',
      },
      {
        id: 'q_weekly_volume',
        question: 'How many qualified prospect touches are executed each week?',
        placeholder: 'e.g. 50 personalized outreach messages yielding 6 booked demos/week',
      },
      {
        id: 'q_demo_close_rate',
        question: 'What is your current demo-to-paying conversion percentage?',
        placeholder: 'e.g. 28% close rate from completed product demonstration',
      },
    ],
    order: 24,
  },
  {
    taskId: 'gtm-02',
    stageNumber: 4,
    stageName: 'Stage 4: Go-To-Market',
    title: 'Launch Customer Referral Loop & Case Study Assets',
    description:
      'Document 2 verified customer outcome case studies and offer current clients incentives for onboarding peer accounts.',
    tooltip: 'Referral cohorts boast 60% higher retention and near-zero Customer Acquisition Cost.',
    isMandatory: true,
    prerequisites: ['gtm-01'],
    filterTags: {
      stages: ['mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_referral_incentive',
        question: 'What incentive do existing customers receive for successful referrals?',
        placeholder: 'e.g. 1 month free platform access or 15% revenue share for 6 months',
      },
      {
        id: 'q_case_study_metric',
        question: 'What verified metric does your top customer case study highlight?',
        placeholder: 'e.g. Saved client 14 hours/week and cut inventory leakage by 22%',
      },
      {
        id: 'q_nps_score',
        question: 'What is your latest customer satisfaction or Net Promoter Score (NPS)?',
        placeholder: 'e.g. NPS of 72 with 85% multi-month active platform retention',
      },
    ],
    order: 25,
  },
  {
    taskId: 'gtm-03',
    stageNumber: 4,
    stageName: 'Stage 4: Go-To-Market',
    title: 'Prepare Investor Data Room & Capital Readiness Pack',
    description:
      'Consolidate incorporation certificates, cap table, audited unit economics, and 24-month financial projections.',
    tooltip: 'An organized data room cuts fundraising closure time from 6 months down to 4 weeks.',
    isMandatory: false,
    prerequisites: ['fin-01', 'leg-04'],
    filterTags: {
      stages: ['revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_funding_target',
        question: 'What is your current target capital raise or grant funding amount?',
        placeholder: 'e.g. PKR 15,000,000 seed round at PKR 90,000,000 pre-money valuation',
      },
      {
        id: 'q_use_of_funds',
        question: 'What is the primary capital allocation percentage (Product vs Growth)?',
        placeholder: 'e.g. 50% Engineering & Product, 35% Sales & Marketing, 15% Buffer',
      },
      {
        id: 'q_investor_targets',
        question: 'Who are your primary target angel syndicates, institutional VCs, or grants?',
        placeholder: 'e.g. Local angel syndicate, Ignite Seed Fund, and regional early-stage VC funds',
      },
    ],
    order: 26,
  },
  {
    taskId: 'gtm-04',
    stageNumber: 4,
    stageName: 'Stage 4: Go-To-Market',
    title: 'Build High-Intent Inbound SEO & Local Authority Engine',
    description:
      'Create localized, search-optimized educational guides addressing high-intent customer problem queries.',
    tooltip: 'Compounding organic search traffic builds a defensible low-CAC acquisition channel.',
    isMandatory: false,
    prerequisites: ['gtm-01'],
    filterTags: {
      stages: ['mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_seo_keywords',
        question: 'What high-intent commercial search queries are you targeting for organic acquisition?',
        placeholder: 'e.g. Best SME billing software Pakistan, SECP company registration calculator',
      },
      {
        id: 'q_content_cadence',
        question: 'What weekly content publishing and case study cadence is committed?',
        placeholder: 'e.g. 2 localized industry breakdown articles and 1 customer breakdown per week',
      },
      {
        id: 'q_lead_capture',
        question: 'How are inbound visitors converted into sales calls or product registrations?',
        placeholder: 'e.g. Free downloadable compliance checklist requiring work email',
      },
    ],
    order: 27,
  },
  {
    taskId: 'gtm-05',
    stageNumber: 4,
    stageName: 'Stage 4: Go-To-Market',
    title: 'Negotiate Strategic Distribution & Channel Partner Alliances',
    description:
      'Establish distribution partnerships with established industry associations, chambers of commerce, or allied software vendors.',
    tooltip: 'Channel partners accelerate customer trust transfer and enable rapid market penetration.',
    isMandatory: true,
    prerequisites: ['gtm-01'],
    filterTags: {
      stages: ['mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_partner_profile',
        question: 'What corporate distributors, industry trade associations, or chambers can distribute your solution?',
        placeholder: 'e.g. Lahore Chamber of Commerce member network and accounting firm partners',
      },
      {
        id: 'q_revenue_share',
        question: 'What partner commission or referral split model is established?',
        placeholder: 'e.g. 20% recurring first-year commission for verified client onboarding',
      },
      {
        id: 'q_co_marketing',
        question: 'What joint webinars, events, or bundle campaigns are planned with partners?',
        placeholder: 'e.g. Joint monthly workshop on tax automation with regional accounting partner',
      },
    ],
    order: 28,
  },
  {
    taskId: 'gtm-06',
    stageNumber: 4,
    stageName: 'Stage 4: Go-To-Market',
    title: 'Implement Cohort Retention & Churn Diagnostic Dashboard',
    description:
      'Deploy product instrumentation tracking weekly active users and launch automatic alerts for accounts at risk of churning.',
    tooltip: 'Preventing customer churn is 5x cheaper than acquiring replacement accounts.',
    isMandatory: true,
    prerequisites: ['gtm-01', 'fin-02'],
    filterTags: {
      stages: ['mvp', 'revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_churn_benchmark',
        question: 'What is your monthly logo churn rate and net revenue retention target?',
        placeholder: 'e.g. Under 2% monthly logo churn and > 110% net revenue retention',
      },
      {
        id: 'q_health_score',
        question: 'What product telemetry signals an account is at risk of disengagement?',
        placeholder: 'e.g. Zero logins for 7 consecutive days or drop in weekly invoice generation',
      },
      {
        id: 'q_intervention_playbook',
        question: 'What immediate founder or support intervention is triggered upon drop-off?',
        placeholder: 'e.g. Same-day account executive phone check-in and workflow optimization session',
      },
    ],
    order: 29,
  },
  {
    taskId: 'gtm-07',
    stageNumber: 4,
    stageName: 'Stage 4: Go-To-Market',
    title: 'Standardize Enterprise Sales Playbook & Objection Battlecards',
    description:
      'Document proven responses to recurring buyer objections and establish repeatable sales demonstration protocols.',
    tooltip: 'A documented sales playbook enables new sales hires to reach quota productivity within 30 days.',
    isMandatory: false,
    prerequisites: ['gtm-01'],
    filterTags: {
      stages: ['revenue'],
      industries: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health'],
      entityTypes: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      requiresPhysicalLocation: false,
    },
    sprintQuestions: [
      {
        id: 'q_top_objections',
        question: 'What are the top 3 customer objections encountered during sales demonstrations?',
        placeholder: 'e.g. Price sensitivity, resistance to changing legacy routines, security concerns',
      },
      {
        id: 'q_battlecard_response',
        question: 'What verified proof points and ROI counter-arguments address each objection?',
        placeholder: 'e.g. Demonstrated 3-week payback period and ISO-aligned encryption protocols',
      },
      {
        id: 'q_sales_enablement',
        question: 'How are sales reps or account managers trained and certified on this playbook?',
        placeholder: 'e.g. Mandatory mock call certification and CRM script alignment',
      },
    ],
    order: 30,
  },
]

export const mentorsSeed = [
  {
    name: 'Tariq Mahmood, FCA',
    title: 'Senior Corporate Tax & Financial Advisory Partner',
    domain: 'Financial & Tax',
    bio: 'Former Big 4 audit director advising early-stage startups and SME owners on corporate structuring, NTN compliance, and investor due diligence.',
    expertiseTags: ['Tax & Legal', 'Financial Models', 'Auditing', 'Entity Setup'],
    hourlyRate: 15000,
    experience: '18+ years',
    location: 'Islamabad / Remote',
    isVerified: true,
    avgRating: 4.9,
    reviewsCount: 52,
    availability: [
      { dayOfWeek: 'Tuesday', timeSlot: '14:00 - 15:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Thursday', timeSlot: '16:00 - 17:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Saturday', timeSlot: '10:00 - 11:00 UTC', utcOffsetHours: 5 },
    ],
  },
  {
    name: 'Ayesha Khan',
    title: 'Growth & Customer Acquisition Director',
    domain: 'Growth & Marketing',
    bio: 'Helped 40+ B2B and consumer ventures scale from zero to $100k ARR through founder-led outbound campaigns, SEO pipelines, and performance funnels.',
    expertiseTags: ['B2B Sales', 'Go-To-Market', 'Product-Market Fit', 'CAC Optimization'],
    hourlyRate: 12000,
    experience: '10+ years',
    location: 'Lahore / Remote',
    isVerified: true,
    avgRating: 5.0,
    reviewsCount: 38,
    availability: [
      { dayOfWeek: 'Monday', timeSlot: '11:00 - 12:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Wednesday', timeSlot: '15:00 - 16:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Friday', timeSlot: '14:00 - 15:00 UTC', utcOffsetHours: 5 },
    ],
  },
  {
    name: 'Zeeshan Qureshi, LL.M.',
    title: 'Venture Capital & Corporate Counsel',
    domain: 'Legal & Compliance',
    bio: 'Specialist in founder vesting agreements, IP assignment deeds, SAFE notes, and regulatory licensing under SECP statutes.',
    expertiseTags: ['Tax & Legal', 'Founder Agreements', 'IP Protection', 'SECP Filings'],
    hourlyRate: 18000,
    experience: '14+ years',
    location: 'Karachi / Remote',
    isVerified: true,
    avgRating: 4.8,
    reviewsCount: 44,
    availability: [
      { dayOfWeek: 'Wednesday', timeSlot: '12:00 - 13:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Thursday', timeSlot: '13:00 - 14:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Saturday', timeSlot: '15:00 - 16:00 UTC', utcOffsetHours: 5 },
    ],
  },
  {
    name: 'Dr. Noman Rauf',
    title: 'SME Operations & Industrial Engineering Lead',
    domain: 'Operations & SME',
    bio: 'Assists manufacturing, apparel, and agri-processing founders in setting up lean plant layouts, machinery sourcing, and working capital cycles.',
    expertiseTags: ['Operations', 'CapEx Budgeting', 'Vendor Sourcing', 'Lean Production'],
    hourlyRate: 14000,
    experience: '16+ years',
    location: 'Faisalabad / Remote',
    isVerified: true,
    avgRating: 4.9,
    reviewsCount: 29,
    availability: [
      { dayOfWeek: 'Tuesday', timeSlot: '09:00 - 10:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Thursday', timeSlot: '11:00 - 12:00 UTC', utcOffsetHours: 5 },
    ],
  },
  {
    name: 'Sara Malik',
    title: 'Fintech Product & Unit Economics Mentor',
    domain: 'Technology & Product',
    bio: 'Ex-head of product at a regional payments unicorn. Mentors technical and non-technical founders on MVP feature scoping and retention metrics.',
    expertiseTags: ['Fintech', 'MVP Scoping', 'Payment Gateways', 'LTV/CAC', 'User Research'],
    hourlyRate: 16000,
    experience: '11+ years',
    location: 'Karachi / Remote',
    isVerified: true,
    avgRating: 4.9,
    reviewsCount: 31,
    availability: [
      { dayOfWeek: 'Monday', timeSlot: '16:00 - 17:00 UTC', utcOffsetHours: 5 },
      { dayOfWeek: 'Wednesday', timeSlot: '17:00 - 18:00 UTC', utcOffsetHours: 5 },
    ],
  },
]

export const complianceDeadlinesSeed = [
  {
    title: 'Monthly Sales Tax Return (Sales Tax Act)',
    agency: 'FBR / Provincial Revenue Authorities',
    dueDate: '15th of each month',
    daysLeft: 12,
    severity: 'high',
    desc: 'Submission of monthly electronic sales tax invoices and summary input/output tax adjustment.',
    applicability: 'All registered manufacturers, retailers, and service companies with active sales tax numbers.',
    penaltyInfo: 'PKR 10,000 late filing penalty + 1.5% monthly default surcharge on unpaid liability.',
    reminderDays: [30, 14, 3],
  },
  {
    title: 'Annual Income Tax Return & Withholding Statements',
    agency: 'Federal Board of Revenue (FBR)',
    dueDate: '30th September (Annual)',
    daysLeft: 145,
    severity: 'medium',
    desc: 'Statutory filing of audited or verified profit-and-loss, balance sheet, and director compensation.',
    applicability: 'Private limited entities, sole proprietors, and partnerships.',
    penaltyInfo:
      'Loss of Active Taxpayer Status (ATL) leading to 100% higher tax withholding rates on banking transactions.',
    reminderDays: [30, 14, 3],
  },
  {
    title: 'Annual Statutory Corporate Return (Form A/29)',
    agency: 'Securities and Exchange Commission (SECP)',
    dueDate: 'Within 30 days of Annual General Meeting (AGM)',
    daysLeft: 45,
    severity: 'medium',
    desc: 'Confirmation of registered office address, current shareholders, share capital, and board directors.',
    applicability: 'Incorporated companies (Pvt Ltd, Public, Single Member Companies).',
    penaltyInfo: 'Statutory late filing surcharge ranging from PKR 5,000 to PKR 50,000 based on company capital.',
    reminderDays: [30, 14, 3],
  },
  {
    title: 'Provincial Professional Tax & Commercial Licensing',
    agency: 'Excise & Taxation Department',
    dueDate: 'Annually before 31st August',
    daysLeft: 98,
    severity: 'low',
    desc: 'Annual commercial municipal trade license and regional professional tax assessment for commercial premises.',
    applicability: 'All commercial offices, software houses, retail shops, and factories.',
    penaltyInfo: 'Sealing of commercial premises or fine up to PKR 25,000.',
    reminderDays: [30, 14, 3],
  },
]

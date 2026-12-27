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

function homeModel(title, clients, offer, activity, resource, partner) {
  const milestones = [
    'Secure three paid trials and record the delivery cost.',
    'Get a second purchase or referral from five customers.',
    'Train a second operator and review weekly margins.',
    'Validate another sales channel before increasing capacity.',
  ]
  return {
    archetype: title,
    revenueModelType: 'Direct sales',
    valueProposition: offer,
    customerSegments: [clients],
    revenueStreams: [
      { stream: title, sharePct: 100, pricingMechanic: 'Agree a unit price and payment date before delivery.' },
    ],
    channels: ['Local referrals', 'Online portfolio and direct enquiries'],
    keyActivities: [activity, 'Collect feedback after each delivery'],
    keyResources: [resource],
    keyPartners: [partner],
    costDrivers: ['Operator time, utilities and acquisition costs', resource],
    regulatoryChecklist: [
      'Confirm tax registration and applicable local permissions.',
      ...(title === 'Home bakery' ? ['Check provincial food authority licensing before selling.'] : []),
    ],
    levelPlaybooks: Object.fromEntries(
      ['micro', 'small', 'medium', 'large'].map((key, i) => [
        key,
        {
          headline: BUSINESS_LEVEL_PROFILES[key].shortLabel + ' · ' + title,
          positioning: offer,
          targetClients: clients,
          operationsFocus: activity,
          keyMilestone: milestones[i],
        },
      ])
    ),
  }
}
export const SECTOR_BUSINESS_MODELS = {
  tutoring: homeModel(
    'Online tutoring',
    'Parents and exam candidates',
    'Small online classes with weekly progress reports.',
    'Plan lessons, assess students and collect subscriptions.',
    'Laptop and reliable internet',
    'Local teachers'
  ),
  bakery: homeModel(
    'Home bakery',
    'Families hosting small events',
    'Made-to-order cakes with confirmed collection times.',
    'Cost recipes and schedule batches safely.',
    'Oven and ingredients',
    'Ingredient suppliers'
  ),
  freelance: homeModel(
    'Freelance design',
    'Small brands',
    'Fixed-scope design packages with agreed revision limits.',
    'Brief clients and deliver approved assets.',
    'Design workstation',
    'Print shops'
  ),
  tailoring: homeModel(
    'Home tailoring',
    'Local households',
    'Made-to-measure clothing with scheduled fittings.',
    'Measure, cut, sew and check fit.',
    'Machine and sewing kit',
    'Fabric merchants'
  ),
  resale: homeModel(
    'Online resale',
    'Online shoppers',
    'A curated range with transparent delivery and returns.',
    'Source stock and reconcile deliveries and returns.',
    'Packing station and stock',
    'Wholesalers and couriers'
  ),
  garments: {
    archetype: 'Contract Stitching (CMT) & Domestic Apparel Brand Manufacturing',
    revenueModelType: 'B2B Cut-Make-Trim (CMT) + Wholesale Private-Label Lots',
    valueProposition:
      'Consistent stitch quality, reliable on-time lot turnaround (14–21 days), and flexible small-to-mid MOQs (150–1,000 pieces) that major mills reject.',
    customerSegments: [
      'Domestic D2C fashion & modest-wear brands (Lahore, Karachi, Islamabad)',
      'School, hospital, and corporate uniform procurement buyers',
      'Export buying houses needing overflow sampling and sub-contracted stitching',
    ],
    revenueStreams: [
      {
        stream: 'Cut-Make-Trim (CMT) Production Lots',
        sharePct: 60,
        pricingMechanic: 'Per-piece conversion fee with 40–50% advance on fabric receipt',
      },
      {
        stream: 'FOB / Full-Package Finished Garments',
        sharePct: 30,
        pricingMechanic: 'Cost-plus 25–35% margin on fabric, trims, stitching, and packing',
      },
      {
        stream: 'Paid Sampling & Pattern Grading',
        sharePct: 10,
        pricingMechanic: 'Fixed fee per proto/size-set (credited against bulk order)',
      },
    ],
    channels: [
      'Direct outreach to emerging e-commerce clothing founders',
      'Apparel cluster brokers & fabric market referrals (Azam Market / Bolton Market)',
      'LinkedIn & WhatsApp lookbook catalogs for corporate uniform RFQs',
    ],
    keyActivities: [
      'Pattern grading, marker efficiency optimization (keeping fabric waste <6%)',
      'Inline quality inspection (AQL 2.5) and finishing/steam pressing',
      'Production line balancing to hit daily piece-per-machine targets',
    ],
    keyResources: [
      'Industrial lockstitch, overlock, and flatlock lines with backup power',
      'Experienced line supervisor & master pattern cutter',
      'Working capital buffer bridging 15–30 day buyer invoice settlements',
    ],
    keyPartners: [
      'Faisalabad & Karachi greige/dyed fabric wholesalers',
      'Trim, zipper, woven-label, and polybag suppliers',
      'Courier/cargo logistics partners for inter-city dispatch',
    ],
    costDrivers: [
      'Fabric & trims (~60% of FOB revenue) — sensitive to cotton/yarn spikes',
      'Skilled operator piece-rate / monthly payroll & power backup diesel/solar',
    ],
    regulatoryChecklist: [
      'SECP company registration & FBR Active NTN',
      'Provincial Labour & PESSI/SESSI worker registration above headcount thresholds',
      'Fire safety & premises commercial zoning compliance',
    ],
    levelPlaybooks: {
      micro: {
        headline: 'Boutique Sample Room & Micro-Lot Studio (4–5 machines)',
        positioning: 'Target Instagram/D2C brands ordering 50–200 piece drops where speed beats unit price.',
        targetClients: 'Emerging e-commerce labels & boutique designers',
        operationsFocus: 'Founder manages costing & QA; avoid long credit terms (>7 days).',
        keyMilestone: 'Lock 3 repeat D2C brands generating 1,500+ pieces/month.',
      },
      small: {
        headline: 'Single-Floor Commercial Stitching Unit (11–12 machines)',
        positioning: 'Dedicated CMT & corporate uniform line balancing steady monthly payroll coverage.',
        targetClients: 'Mid-tier retail brands, schools, and hospital uniform tenders',
        operationsFocus: 'Track daily line efficiency (>70%) and keep defect rework under 3%.',
        keyMilestone: 'Reach 75% capacity utilization with 50% advance payment policy.',
      },
      medium: {
        headline: 'Dual-Line Semi-Automated Apparel Unit (20+ machines)',
        positioning: 'Full-package FOB supplier for national retailers and Tier-2 export overflow orders.',
        targetClients: 'National retail chains & export buying houses',
        operationsFocus: 'Add dedicated merchandiser + AQL QC inspector; integrate solar/hybrid power.',
        keyMilestone: 'Obtain Sedex/export compliance audit readiness for higher-margin orders.',
      },
      large: {
        headline: 'Export-Grade Multi-Line Garment Factory (36+ machines)',
        positioning: 'Direct FOB/CIF exporter of knitwear, workwear, or sportswear to GCC/EU buyers.',
        targetClients: 'International private labels & institutional procurement',
        operationsFocus: 'ERP lot costing, CAD pattern plotting, and LC/export refinance utilization.',
        keyMilestone: 'Secure recurring quarterly container commitments across 2+ export corridors.',
      },
    },
  },
  dairy: {
    archetype: 'Semi-Commercial Chilled Milk Herd & Direct Collection Route',
    revenueModelType: 'Daily Fresh Milk Sales + Value-Added Dairy & Herd Appreciation',
    valueProposition:
      'Consistent butterfat-tested (6%+) chilled raw milk delivered within 4 hours of milking—eliminating adulteration and middleman spoilage.',
    customerSegments: [
      'Urban sweetmeat (mithai), yogurt, and tea-shop chains requiring guaranteed fat %',
      'Direct subscription households & gated housing societies via morning chilled cans',
      'Regional dairy processors paying quality premiums on lactometer & SNF tests',
    ],
    revenueStreams: [
      {
        stream: 'Chilled Raw Milk (B2B & Direct Route)',
        sharePct: 80,
        pricingMechanic: 'Daily liter billing with weekly/bi-weekly settlement',
      },
      {
        stream: 'Value-Added Desi Ghee / Yogurt / Khoya',
        sharePct: 12,
        pricingMechanic: 'Captures surplus milk and commands 25–40% higher unit margin',
      },
      {
        stream: 'Heifer Calves & Organic Compost Sales',
        sharePct: 8,
        pricingMechanic: 'Periodic herd culling/sale and nursery manure contracts',
      },
    ],
    channels: [
      'Direct B2B supply contracts with urban bakeries, cafes, and dairy shops',
      'Dedicated morning motorcycle chilled-can route to residential subscribers',
      'Processor collection centers for guaranteed baseline off-take',
    ],
    keyActivities: [
      'Balanced TMR fodder & silage formulation to stabilize daily liter yield',
      'Cold-chain chilling to 4°C immediately after milking',
      'Preventive vaccination, mastitis screening, and artificial insemination cycle',
    ],
    keyResources: [
      'High-yield milking animals (crossbred/Sahiwal/Nili-Ravi) + bulk milk chiller',
      'Ventilated shed with clean water & drainage infrastructure',
      'Fodder storage / silage pit protecting against winter/summer price swings',
    ],
    keyPartners: [
      'Local veterinary doctor & nutritionist on monthly retainer',
      'Commercial silage & Wanda feed mills',
      'Urban dairy retail shops and sweetmeat buyers',
    ],
    costDrivers: [
      'Green fodder, silage & concentrate feed (~55% of revenue)',
      'Veterinary care, cooling electricity, and animal replacement reserve',
    ],
    regulatoryChecklist: [
      'Provincial Food Authority (PFA/SFA/KPFA) hygienic milk handling compliance',
      'Livestock vaccination & movement documentation',
      'Agricultural / dairy farm land lease and water testing compliance',
    ],
    levelPlaybooks: {
      micro: {
        headline: 'Lean 6–7 Animal Peri-Urban Dairy Unit',
        positioning: 'Direct neighborhood milk & desi ghee delivery avoiding wholesale middlemen.',
        targetClients: '80–120 nearby households + 2 local sweet shops',
        operationsFocus: 'Strict feed-to-milk ratio tracking; sell surplus as high-margin ghee/paneer.',
        keyMilestone: 'Achieve 12+ L/day average per animal with zero mastitis downtime.',
      },
      small: {
        headline: '12-Animal Chilled Farm & Commercial Route',
        positioning: 'On-farm 4°C bulk chiller enabling tested B2B supply to urban cafes and sweet chains.',
        targetClients: 'Commercial bakeries, chai cafes, and urban retail milk shops',
        operationsFocus: 'Lock 60-day silage reserve before seasonal fodder shortages.',
        keyMilestone: 'Stabilize 80%+ direct B2B off-take at 15% premium over farm-gate rates.',
      },
      medium: {
        headline: '21-Animal Semi-Mechanized Dairy Farm',
        positioning: 'Milking-parlor hygiene and branded sealed-bottle retail milk in nearby cities.',
        targetClients: 'Gated housing communities, supermarkets, and HORECA buyers',
        operationsFocus: 'Introduce ear-tag yield tracking, solar water pumping, and dedicated route van.',
        keyMilestone: 'Convert 35% of volume into higher-margin packaged milk & yogurt.',
      },
      large: {
        headline: '36+ Animal Commercial Dairy & Silage Operation',
        positioning: 'Integrated fodder-to-bottle commercial dairy with lab-certified A-grade supply.',
        targetClients: 'Tier-1 supermarket chains, corporate cafeterias, and national processors',
        operationsFocus: 'In-house silage cultivation contracts, automated cooling, and breeding records.',
        keyMilestone: 'Sustain 1,200+ liters/day with >25% annual return on total capital.',
      },
    },
  },
  software: {
    archetype: 'B2B Software Engineering, SaaS & Export Digital Services Studio',
    revenueModelType: 'Monthly Retainers + Fixed-Scope Sprints + Reusable IP / SaaS',
    valueProposition:
      'A dedicated team builds and supports web and mobile products. Clients review a working demo each week and approve milestones before the next phase.',
    customerSegments: [
      'GCC, UK, EU, and North American SMBs needing dedicated product engineering',
      'Domestic Pakistani enterprises digitizing ERP, POS, or WhatsApp workflows',
      'Funded startups needing rapid MVP builds and ongoing DevOps retainers',
    ],
    revenueStreams: [
      {
        stream: 'Dedicated Monthly Engineering Retainers',
        sharePct: 60,
        pricingMechanic: 'Per-engineer monthly billing ($1,200–$2,800/mo export or PKR equivalent)',
      },
      {
        stream: 'Fixed-Scope MVP & Integration Sprints',
        sharePct: 25,
        pricingMechanic: 'Milestone-based 4–8 week contracts (40% upfront deposit)',
      },
      {
        stream: 'Maintenance SLAs & Reusable SaaS Modules',
        sharePct: 15,
        pricingMechanic: 'Annual support retainers and recurring SaaS seat/usage licenses',
      },
    ],
    channels: [
      'Outbound LinkedIn & cold email targeted by industry vertical',
      'Upwork / Clutch / Toptal agency profiles backed by niche case studies',
      'PSEB & PASHA international trade delegations and referral partners',
    ],
    keyActivities: [
      'Technical discovery, scope control, and weekly sprint demos',
      'Automated CI/CD, code review, and cloud cost governance',
      'Sales pipeline management to keep billable utilization above 72%',
    ],
    keyResources: [
      'Senior tech lead(s) + mid-level full-stack/QA engineers',
      'Workstations, dual power/fiber internet redundancy, and cloud/AI toolkits',
      '3–4 months payroll working-capital buffer covering 30–45 day invoice cycles',
    ],
    keyPartners: [
      'Cloud providers (AWS/GCP/Cloudflare) & payment rails (Payoneer/Wise/wire)',
      'UI/UX boutique designers and fractional onshore sales partners',
      'PSEB (Pakistan Software Export Board) for IT export tax incentives',
    ],
    costDrivers: [
      'Engineering payroll, benefits, training and recruitment',
      'Unbilled time between projects, office rent, power and backup connectivity',
      'Shared hosting, backups, monitoring and subscriptions beyond prepaid licences',
    ],
    regulatoryChecklist: [
      'SECP Pvt. Ltd. or SMC incorporation + FBR NTN',
      'PSEB Call Center / IT Company Registration for IT export tax exemptions & PRC inward remittance codes',
      'Client MSA/NDA IP-assignment agreements and GDPR/data security practices',
    ],
    levelPlaybooks: {
      micro: {
        headline: 'Founder-Led Boutique Pod (4–5 Engineers)',
        positioning: 'Hyper-specialized niche (e.g., Shopify/ERP automation or AI MVPs) with low rent.',
        targetClients: 'Seed startups, Upwork high-ticket clients, and local SMEs',
        operationsFocus: 'Founders bill directly; require 40–50% upfront milestones on every project.',
        keyMilestone: 'Convert 2 project clients into 6-month recurring retainers.',
      },
      small: {
        headline: 'Dedicated Delivery Studio (8 FTE)',
        positioning: 'Two cross-functional pods (React/Node + QA) serving international SMB retainers.',
        targetClients: 'UK/UAE/US agencies & mid-market businesses',
        operationsFocus: 'Maintain >70% billable utilization and keep bench time under 15 days.',
        keyMilestone: 'Register with PSEB and establish 70%+ export remittance share.',
      },
      medium: {
        headline: 'Multi-Squad Software & Product Firm (14 FTE)',
        positioning: 'Verticalized agency + internal SaaS IP with dedicated PM, DevOps, and business dev.',
        targetClients: 'Series A/B startups, healthcare/fintech firms, and GCC enterprises',
        operationsFocus: 'Standardized sprint playbooks, SOC2/security hygiene, and sales SDR pipeline.',
        keyMilestone: 'Cross PKR 4M+ monthly recurring revenue with <15% single-client concentration.',
      },
      large: {
        headline: 'Enterprise Engineering & Digital Transformation Center (24+ FTE)',
        positioning: 'Long-term enterprise staff augmentation, cloud modernization, and proprietary SaaS.',
        targetClients: 'Regional banks, telcos, logistics groups, and international enterprises',
        operationsFocus: 'Dedicated HR/L&D academy, ISO 27001 readiness, and onshore account directors.',
        keyMilestone: 'Sustain multi-year enterprise MSAs with 25%+ net operating margin.',
      },
    },
  },
  food: {
    archetype: 'Packaged FMCG Condiments, Sauces & Shelf-Stable Food Unit',
    revenueModelType: 'Retail Wholesale Distribution + Modern Trade + D2C Bundles',
    valueProposition:
      'Consistent food-grade hygiene, standardized taste profiles, and 9–12 month ambient shelf life packaged for urban supermarkets and HORECA kitchens.',
    customerSegments: [
      'Tier-1 & neighborhood supermarkets (Lahore, Karachi, Islamabad)',
      'Cloud kitchens, burger joints, and restaurants buying bulk 2–5 kg pouches',
      'Direct online consumers via D2C multipacks and corporate gift hampers',
    ],
    revenueStreams: [
      {
        stream: 'Retail Jars & Consumer Pouches',
        sharePct: 60,
        pricingMechanic: 'Distributor margin 15–18%, retailer margin 15–20% baked into MRP',
      },
      {
        stream: 'HORECA Bulk Packs (2 kg – 5 kg)',
        sharePct: 28,
        pricingMechanic: 'Lower packaging cost per kg with fast 7–14 day repeat orders',
      },
      {
        stream: 'Direct E-Commerce & White-Label Co-Packing',
        sharePct: 12,
        pricingMechanic: 'Full retail margin on D2C combos or contract manufacturing fee',
      },
    ],
    channels: [
      'Direct store delivery (DSD) to top 50 urban gourmet & cash-and-carry stores',
      'Regional FMCG sub-distributors covering neighborhood kiryana shelves',
      'Food-service sales reps pitching restaurants and cloud kitchens',
    ],
    keyActivities: [
      'Batch thermal processing, pH/moisture testing, and tamper-evident sealing',
      'Raw spice/produce forward buying during harvest lows',
      'Shelf rotation and distributor receivables collection',
    ],
    keyResources: [
      'Stainless-steel steam kettles, filling/sealing line, and cold storage',
      'Food-grade tiled facility with washdown drainage and pest control',
      'PSQCA/Food Authority lab testing & barcode/GS1 registration',
    ],
    keyPartners: [
      'Glass jar, laminated pouch, and label printers',
      'Mandi produce suppliers and cold-chain/cargo carriers',
      'Modern trade buyers and regional FMCG distributors',
    ],
    costDrivers: [
      'Raw ingredients, cooking oils, and packaging jars/pouches (~58% of revenue)',
      'Modern trade listing fees, distributor credit cycles, and energy for kettles',
    ],
    regulatoryChecklist: [
      'Provincial Food Authority (PFA/SFA/KPFA/BFA) production licence',
      'PSQCA conformity assessment (for regulated food categories) & nutritional labeling',
      'FBR sales tax / barcode registration for modern trade invoicing',
    ],
    levelPlaybooks: {
      micro: {
        headline: 'Artisan Batch Kitchen (3–4 FTE)',
        positioning: 'High-margin gourmet condiments & bulk HORECA sauces sold direct and in 15–20 boutique stores.',
        targetClients: 'Specialty grocers, D2C buyers, and local cafes',
        operationsFocus: 'Limit SKUs to top 3–4 bestsellers to avoid trapped packaging inventory.',
        keyMilestone: 'Achieve 60%+ repeat reorder rate across initial 20 retail/HORECA accounts.',
      },
      small: {
        headline: 'Food-Grade Processing & Sealing Unit (7 FTE)',
        positioning: 'Licensed regional FMCG supplier entering cash-and-carry chains and restaurant kitchens.',
        targetClients: 'Urban supermarkets, cloud kitchens, and 1–2 city distributors',
        operationsFocus: 'Standardize batch recipes and keep finished-goods inventory under 25 days.',
        keyMilestone: 'Reach 5,600+ packs/month with positive cash flow across both retail & HORECA.',
      },
      medium: {
        headline: 'Semi-Automated Multi-SKU Bottling Facility (12 FTE)',
        positioning: 'Inter-city FMCG brand & private-label co-packer for supermarket house brands.',
        targetClients: 'Multi-city modern trade chains & regional distributors',
        operationsFocus: 'Add food technologist for shelf-life QA and dedicated route sales van.',
        keyMilestone: 'Scale distribution to 3+ major cities with <20-day distributor DSO.',
      },
      large: {
        headline: 'Export-Compliant Commercial Food Plant (21+ FTE)',
        positioning: 'HACCP/Halal-certified processor serving national retail and GCC/UK diaspora export.',
        targetClients: 'National retail networks, QSR chains, and overseas ethnic wholesalers',
        operationsFocus: 'Automated form-fill-seal lines, contract farming procurement, and ISO 22000.',
        keyMilestone: 'Establish export pallet shipments alongside 70%+ plant utilization.',
      },
    },
  },
  auto: {
    archetype: 'Multi-Bay Diagnostic, Mechanical & Preventive Maintenance Workshop',
    revenueModelType: 'Service Labor + Genuine/OEM Parts Markup + Fleet Maintenance Contracts',
    valueProposition:
      'Transparent OBD-II digital diagnostics, itemized quotes before repair, and warranty-backed parts—solving the #1 trust gap in neighbourhood workshops.',
    customerSegments: [
      'Private car owners (post-warranty sedans, hatchbacks, hybrids, and crossovers)',
      'Corporate & delivery light-commercial fleets (vans, sales cars, ride-hail)',
      'Used-car buyers needing pre-purchase 100-point mechanical & scan inspections',
    ],
    revenueStreams: [
      {
        stream: 'Periodic Maintenance, Brakes, Suspension & AC Service',
        sharePct: 55,
        pricingMechanic: 'Bundled labor + lubricant/filter package pricing',
      },
      {
        stream: 'OBD-II Diagnostics, Hybrid Battery & Electrical Repair',
        sharePct: 25,
        pricingMechanic: 'High-margin diagnostic fee + specialized technical labor',
      },
      {
        stream: 'Parts Markup & B2B Fleet AMC Retainers',
        sharePct: 20,
        pricingMechanic: '18–25% margin on sourced OEM/aftermarket parts + monthly fleet bills',
      },
    ],
    channels: [
      'Google Maps local SEO ("hybrid/OBD workshop near me") with verified photos',
      'Direct outreach to corporate logistics & sales-fleet managers',
      'WhatsApp automated service-due reminders every 5,000 km / 3 months',
    ],
    keyActivities: [
      'Fast bay turnaround (oil/brake jobs <60 min) to maximize jobs per lift per day',
      'Digital job-card estimation and photo/video approval via WhatsApp',
      'Zero-comeback quality check before vehicle handover',
    ],
    keyResources: [
      'Two-post hydraulic lifts, OBD-II diagnostic scanners, and AC recovery gear',
      'Lead auto-electrician/diagnostician + experienced mechanical technicians',
      'Fast-moving filter/lubricant parts cage with trusted distributor delivery',
    ],
    keyPartners: [
      'Authorized lubricant & genuine spare-parts wholesalers',
      'Specialized machine shops, radiator/alignment bays, and insurance assessors',
      'Corporate fleet operators and ride-hailing driver communities',
    ],
    costDrivers: [
      'Consumables, lubricants, and spare parts (~42% of job value)',
      'Master technician salaries and prime road-frontage workshop rent',
    ],
    regulatoryChecklist: [
      'Municipal trade licence & commercial workshop zoning',
      'Used engine-oil safe disposal & environmental compliance',
      'FBR NTN and provincial services sales tax (PRA/SRB/KPRA) where applicable',
    ],
    levelPlaybooks: {
      micro: {
        headline: '1-Lift Quick-Service & Diagnostics Bay (3–4 FTE)',
        positioning: 'Specialized oil, brake, AC, and OBD scan bay with fast turnaround and low rent.',
        targetClients: 'Neighborhood car owners & ride-hail drivers',
        operationsFocus: 'Keep parts inventory lean via same-hour runner pickup from parts market.',
        keyMilestone: 'Average 3+ billed jobs per working day at 45%+ gross margin.',
      },
      small: {
        headline: '2-to-3 Bay Full-Service Workshop (6 FTE)',
        positioning: 'Complete mechanical, electrical, and periodic maintenance center with corporate fleet SLAs.',
        targetClients: 'Urban families, SME delivery vans, and corporate staff vehicles',
        operationsFocus: 'Implement digital job cards and WhatsApp 5,000 km retention reminders.',
        keyMilestone: 'Secure 25+ fleet vehicles on monthly preventive maintenance contracts.',
      },
      medium: {
        headline: 'Multi-Bay Express + Hybrid/EV Specialist Center (10–11 FTE)',
        positioning: 'Dealership-grade workshop for hybrids, SUVs, and corporate fleets at 30% lower cost.',
        targetClients: 'High-value hybrid owners, leasing companies, and corporate fleets',
        operationsFocus: 'Add dedicated service advisor, wheel alignment bay, and parts inventory software.',
        keyMilestone: 'Reach 170+ monthly repair orders with >65% repeat customer revenue.',
      },
      large: {
        headline: 'Commercial Fleet & Multi-Discipline Auto Hub (18+ FTE)',
        positioning: 'One-stop mechanical, body/paint, alignment, and insurance-panel workshop.',
        targetClients: 'Insurance panels, bank-leased fleets, and commercial logistics operators',
        operationsFocus: 'Formal warranty SOPs, bulk lubricant contracts, and multi-shift bay utilization.',
        keyMilestone: 'Lock 2+ insurance/leasing panel accreditations for predictable monthly volume.',
      },
    },
  },
  retail: {
    archetype: 'High-Turnover Neighbourhood Convenience & Grocery Retail Store',
    revenueModelType: 'High-Velocity FMCG Retail + Chilled Impulse Goods + Local Delivery',
    valueProposition:
      'Curated daily essentials, authentic branded groceries, chilled beverages/dairy, and 30-minute neighborhood WhatsApp delivery with transparent POS billing.',
    customerSegments: [
      'Walk-in neighborhood households buying daily milk, bread, snacks, and staples',
      'Students, commuters, and office staff buying chilled drinks and convenience items',
      'Monthly ration families ordering via WhatsApp basket delivery',
    ],
    revenueStreams: [
      {
        stream: 'Fast-Moving Packaged FMCG, Dairy & Staples',
        sharePct: 72,
        pricingMechanic: 'Thin 14–18% retail margin compensated by 12–18× annual stock turns',
      },
      {
        stream: 'High-Margin Impulse, Bakery, Ice Cream & Beverages',
        sharePct: 20,
        pricingMechanic: '24–32% margin driven by reliable chilled display visibility',
      },
      {
        stream: 'Store-Brand Staples & Supplier Visibility Rebates',
        sharePct: 8,
        pricingMechanic: 'Repacked pulses/spices and monthly display fees from FMCG brands',
      },
    ],
    channels: [
      'High-visibility corner storefront with well-lit signage',
      'WhatsApp neighborhood broadcast list for weekly bundle offers & home delivery',
      'Quick-commerce marketplace integrations where commission stays sustainable',
    ],
    keyActivities: [
      'SKU velocity tracking: dropping slow-moving shelf warmers tying up cash',
      'Strict POS barcode billing and daily cash-drawer reconciliation to stop shrinkage',
      'FIFO expiry rotation on dairy, bread, and chilled items',
    ],
    keyResources: [
      'Opening fast-moving inventory + display chillers + POS/CCTV terminal',
      'Prime foot-traffic neighborhood storefront lease',
      'Disciplined reorder cycle aligned with distributor credit terms',
    ],
    keyPartners: [
      'Tier-1 FMCG distributors (Unilever, Nestle, Dalda, Tapal, local dairies)',
      'Wholesale grain/pulse markets (Akbari Mandi / Jodia Bazaar)',
      'Neighborhood rider for free local delivery above minimum basket size',
    ],
    costDrivers: [
      'Cost of goods sold (~78% of sales) — small shrinkage or dead stock erases profit',
      'Shop rent and 24/7 chiller electricity consumption',
    ],
    regulatoryChecklist: [
      'Local municipal trade & signage licence + weights/measures compliance',
      'Food Authority hygiene compliance for dairy/chilled & repacked staples',
      'FBR NTN (and Tier-1 POS integration if retail area/electricity thresholds apply)',
    ],
    levelPlaybooks: {
      micro: {
        headline: 'Compact Kiryana-Plus Convenience Counter (2 FTE)',
        positioning: 'Top 400 fastest-moving daily SKUs + cold drinks in a dense residential lane.',
        targetClients: 'Immediate 300-meter walk-in residents',
        operationsFocus: 'Strict cash-only sales; prioritize dairy, bread, tea, snacks, and cold drinks.',
        keyMilestone: 'Turn opening stock 1.2× every month with zero expired write-offs.',
      },
      small: {
        headline: 'Neighborhood Mini-Mart with POS & Delivery (3 FTE)',
        positioning: 'Modern self-service aisles, 2 chillers, barcode POS, and free WhatsApp home delivery.',
        targetClients: 'Walk-in families + monthly household grocery orders',
        operationsFocus: 'Negotiate 7–14 day credit from key FMCG distributors once velocity is proven.',
        keyMilestone: 'Clear 2,000+ monthly baskets with >10% net cash surplus after rent & utilities.',
      },
      medium: {
        headline: 'Full-Aisle Neighborhood Supermarket (5–6 FTE)',
        positioning: '1,500+ SKUs including fresh produce/frozen section and private-label dry staples.',
        targetClients: 'Entire housing block / sector weekly family shoppers',
        operationsFocus: 'Automated POS min/max reorder alerts and supplier shelf-space rebates.',
        keyMilestone: 'Grow average basket size 25% via repacked pulses, spices, and frozen foods.',
      },
      large: {
        headline: 'Multi-Counter Cash & Carry / Mini-Hypermarket (9+ FTE)',
        positioning: 'Neighborhood anchor store with wholesale bulk packs and dedicated local delivery fleet.',
        targetClients: 'Retail households + small neighborhood tuck-shops & cafes',
        operationsFocus: 'Direct manufacturer buying, solar offset for chiller load, and loss-prevention audits.',
        keyMilestone: 'Sustain PKR 5M+ monthly turnover with <1% inventory shrinkage.',
      },
    },
  },
  poultry: {
    archetype: 'Environmentally Controlled Broiler Shed Batch Production',
    revenueModelType: 'Batch-Cycle Live Bird Sales (5.5–6 Batches/Year)',
    valueProposition:
      'Lower mortality (<4%) and superior Feed Conversion Ratio (FCR ~1.55) via controlled shed airflow, biosecurity, and automated drinking/feeding lines.',
    customerSegments: [
      'Regional poultry wholesale dealers (mandi brokers) buying full shed lots',
      'Urban halal meat processors and QSR/frozen-chicken contract buyers',
      'Direct retail butcher shops along peri-urban supply corridors',
    ],
    revenueStreams: [
      {
        stream: 'Live Broiler Bird Lot Sales (per kg live weight)',
        sharePct: 95,
        pricingMechanic: 'Spot mandi rate or processor contract rate across 35–40 day grow-out cycles',
      },
      {
        stream: 'Poultry Litter / Organic Fertilizer By-Product',
        sharePct: 5,
        pricingMechanic: 'Sold per shed clean-out batch to vegetable & orchard farms',
      },
    ],
    channels: [
      'Direct lifting contracts with verified regional poultry wholesalers',
      'Processor forward contracts stabilizing floor prices against mandi dips',
      'Staggered flock scheduling to smooth monthly cash inflows',
    ],
    keyActivities: [
      'Strict 14-day shed sanitation/disinfection downtime between batches',
      'Daily temperature, humidity, water-sanitation, and FCR tracking',
      'Timely vaccination schedule and biosecurity visitor control',
    ],
    keyResources: [
      'Insulated/controlled broiler shed with exhaust fans, cooling pads & backup generator',
      'Automated nipple drinkers and pan feeders reducing feed wastage',
      'Working capital covering day-old chicks, starter/finisher feed, and vaccines',
    ],
    keyPartners: [
      'Hatcheries supplying vaccinated day-old chicks (DOC)',
      'ISO-certified poultry feed mills and veterinary labs',
      'Poultry processors & wholesale lifting agents',
    ],
    costDrivers: [
      'Feed (65–70% of flock cost) and day-old chick price volatility',
      'Generator fuel/electricity for summer cooling and winter brooding heating',
    ],
    regulatoryChecklist: [
      'Livestock & Poultry Directorate biosecurity and farm registration',
      'Environmental waste/litter management and peri-urban zoning clearance',
      'FBR NTN and proper purchase invoices for corporate processor supply',
    ],
    levelPlaybooks: {
      micro: {
        headline: 'Lean 2,500-Bird Semi-Controlled Shed (2–3 FTE)',
        positioning: 'Low-overhead peri-urban batch shed selling directly to nearby retail chicken shops.',
        targetClients: 'Local poultry retail shops and neighborhood buyers',
        operationsFocus: 'Strict brooding temperature control in first 10 days to keep mortality <4%.',
        keyMilestone: 'Complete 5 consecutive profitable batches with FCR <= 1.60.',
      },
      small: {
        headline: 'Standard 4,500-Bird Controlled Shed (4 FTE)',
        positioning: 'Efficient single controlled shed hitting commercial FCR and selling full lots to wholesalers.',
        targetClients: 'Regional poultry brokers and mid-sized meat processors',
        operationsFocus: 'Maintain dedicated working capital so feed is never bought on costly panic credit.',
        keyMilestone: 'Reach 1.85–2.0 kg average bird weight in 36 days with >95% livability.',
      },
      medium: {
        headline: 'Dual-Batch 8,000-Bird Commercial Shed (7 FTE)',
        positioning: 'Staggered or high-capacity shed qualifying for direct meat-processor supply contracts.',
        targetClients: 'Packaged halal meat brands and institutional buyers',
        operationsFocus: 'Solar-hybrid fan backup to cut diesel costs and formal veterinary lab screening.',
        keyMilestone: 'Contract 50%+ of output with processors to reduce spot price volatility.',
      },
      large: {
        headline: 'Multi-Shed 13,500+ Bird Integrated Farm (12+ FTE)',
        positioning: 'Continuous monthly harvesting across staggered sheds with bulk silo feed discounts.',
        targetClients: 'Tier-1 frozen food brands, QSR supply chains, and major city mandis',
        operationsFocus: 'Bulk feed procurement, automated climate telemetry, and cold-room staging.',
        keyMilestone: 'Smooth monthly cashflow via staggered multi-shed harvest calendar.',
      },
    },
  },
  marble: {
    archetype: 'Stone Slab Cutting, Resin-Filling & Polishing Processing Yard',
    revenueModelType: 'Processed Slab Sales + Contract Custom Cutting for Builders',
    valueProposition:
      'Precision CNC/bridge-cut dimensional accuracy, mirror-finish polishing, and sorted shade lots ready for immediate site installation by builders.',
    customerSegments: [
      'Residential & commercial building contractors and architects',
      'Regional tile & stone showroom dealers requiring steady polished stock',
      'Property developers placing bulk staircase, flooring, and vanity orders',
    ],
    revenueStreams: [
      {
        stream: 'Finished Polished Slabs & Cut-to-Size Flooring',
        sharePct: 75,
        pricingMechanic: 'Per sq. ft. tiered by stone grade (Verona, Sunny Grey, Ziarat, Black & Gold)',
      },
      {
        stream: 'Custom Staircase Treads, Skirting & Bullnosing',
        sharePct: 15,
        pricingMechanic: 'High-margin value-added fabrication (+30–45% over standard slabs)',
      },
      {
        stream: 'Job-Work Contract Block Cutting',
        sharePct: 10,
        pricingMechanic: 'Fixed rate per sq. ft. cut for quarry traders without machinery',
      },
    ],
    channels: [
      'Direct site visits to active housing-society construction projects & architects',
      'Display rack yard on main marble-market corridor',
      'Wholesale dealer network in surrounding secondary districts',
    ],
    keyActivities: [
      'Raw block inspection to minimize hidden crack wastage during sawing',
      'Water recycling & slurry settling pit management',
      'Strict shade-matching and crate packaging before dispatch',
    ],
    keyResources: [
      'Bridge cutter, multi-head polishing line, gantry/hoist crane, and 3-phase transformer',
      'Skilled cutter/polisher operators and experienced block buyer',
      '30-day working capital covering quarry blocks and dealer credit',
    ],
    keyPartners: [
      'Bunner, Mohmand, Swat, and Balochistan quarry block suppliers',
      'Diamond-segment blade, resin, and abrasive brick vendors',
      'Flatbed stone haulers and building contractors',
    ],
    costDrivers: [
      'Raw marble blocks & diamond cutting blades/abrasives (~62% of revenue)',
      'Heavy 3-phase industrial electricity demand and block transport freight',
    ],
    regulatoryChecklist: [
      'Industrial/marble-zone yard lease & 3-phase industrial WAPDA/DISCO connection',
      'Slurry water-recycling pit & dust suppression compliance (EPA guidelines)',
      'FBR NTN, sales tax registration, and worker safety gear (PPE) compliance',
    ],
    levelPlaybooks: {
      micro: {
        headline: 'Focused Fabrication & Polishing Yard (4–5 FTE)',
        positioning:
          'Buy pre-cut rough slabs and specialize in high-margin bullnosing, stairs, and custom vanity tops.',
        targetClients: 'Local homeowners, interior designers, and small builders',
        operationsFocus: 'Avoid tying cash in slow raw blocks; turn finished inventory every 20 days.',
        keyMilestone: 'Capture 15+ residential villa staircase & flooring packages per quarter.',
      },
      small: {
        headline: 'Standard Bridge-Cutter & Polishing Bay (8 FTE)',
        positioning: 'Process mid-grade construction slabs and custom builder orders with reliable shade sorting.',
        targetClients: 'Housing-society contractors and regional stone showrooms',
        operationsFocus: 'Track blade cost per sq. ft. and recycle 80%+ cutting water via settling tanks.',
        keyMilestone: 'Achieve 125+ finished slabs/month with 50% advance on custom contractor orders.',
      },
      medium: {
        headline: 'High-Output Contractor & Showroom Yard (14 FTE)',
        positioning: 'Dual-shift cutting & resin-treated premium slabs serving major commercial plazas.',
        targetClients: 'Commercial developers, architect specifiers, and multi-city dealers',
        operationsFocus: 'Add dedicated sales estimator + solar/off-peak shift scheduling to cut power cost.',
        keyMilestone: 'Lock 3+ recurring showroom supply contracts absorbing 60% of monthly output.',
      },
      large: {
        headline: 'Export-Grade Automated Stone Processing Plant (24+ FTE)',
        positioning: 'Multi-gangsaw/bridge-cut plant producing calibrated tiles & export slabs.',
        targetClients: 'Mega real-estate projects, hospitality chains, and GCC/China stone buyers',
        operationsFocus: 'Containerized crating, epoxy resin line for fissures, and quarry forward contracts.',
        keyMilestone: 'Scale beyond 350+ slabs/month with diversified domestic + export revenue.',
      },
    },
  },
}

export function getLevelProfile(facilitySize = 'small') {
  return BUSINESS_LEVEL_PROFILES[facilitySize] || BUSINESS_LEVEL_PROFILES.small
}

export function getBusinessModelForTemplate(slug) {
  const base = SECTOR_BUSINESS_MODELS[slug]
  if (!base) return null
  return {
    ...base,
    costDrivers: [
      ...base.costDrivers,
      'Social media content production and paid marketing campaigns tracked separately',
      'Consultancy, accounts, insurance and recurring licence fees',
    ],
  }
}

/**
 * Generates baseline financial & operating metrics across all 4 business levels
 * for a given sector template using the live CapEx engine.
 */
export function buildLevelBenchmarks(template, calculateCapexFn) {
  if (!template || typeof calculateCapexFn !== 'function') return []
  return ['micro', 'small', 'medium', 'large'].map((levelKey) => {
    const profile = BUSINESS_LEVEL_PROFILES[levelKey]
    const res = calculateCapexFn(template, { facilitySize: levelKey, utilization: 70, wcMonths: 3 })
    return {
      level: levelKey,
      label: profile.shortLabel,
      fullLabel: profile.label,
      tierTag: profile.tierTag,
      scaleMultiplier: profile.scaleMultiplier,
      employees: res.employees,
      fixedCapital: res.fixedCapital,
      workingCapital: res.workingCapital,
      totalInvestment: res.totalInvestment,
      monthlyRevenue: res.monthly.revenue,
      monthlyNet: res.monthly.net,
      annualRoi: res.annualRoi,
      paybackMonths: res.paybackMonths,
      viability: res.viability,
    }
  })
}

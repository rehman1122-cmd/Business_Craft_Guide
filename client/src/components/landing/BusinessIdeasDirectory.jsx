import { useI18n } from '../../context/I18nContext'
import { localizedIdea, ideaMatchesSearch } from '../../lib/urduLanding'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Modal } from '../ui'
import {
  BUSINESS_LEVEL_ORDER,
  BUSINESS_LEVEL_PROFILES,
  deriveIdeaBusinessModel,
  getIdeaBusinessLevel,
  getIdeaBusinessLevelKey,
} from '../../data/businessModels'

const allBusinessIdeas = [
  {
    id: 'saas-crm',
    title: 'WhatsApp B2B Automation & CRM',
    sector: 'tech',
    sectorName: 'Tech & SaaS',
    summary:
      'Localized WhatsApp Business API automation for distributor billing, order booking, and cash recovery alerts.',
    capex: 'PKR 450,000',
    capexNum: 450000,
    margin: '80% – 88%',
    payback: '12 Mo',
    burn: 'PKR 280,000/mo',
    capitalTier: 'under5',
    tags: ['Recurring SaaS', 'Zero Inventory', 'High LTV'],
    prompt: 'Generate full business plan, CapEx and 90-day roadmap for WhatsApp B2B Automation & CRM for SMEs',
  },
  {
    id: 'clinic-saas',
    title: 'Cloud Clinic & Diagnostic Suite',
    sector: 'tech',
    sectorName: 'Tech & SaaS',
    summary:
      'Electronic health record (EHR), appointment scheduling, and localized billing suite for private outpatient clinics.',
    capex: 'PKR 650,000',
    capexNum: 650000,
    margin: '75% – 82%',
    payback: '14 Mo',
    burn: 'PKR 240,000/mo',
    capitalTier: '5to15',
    tags: ['Healthcare IT', 'Sticky Retention', 'Multi-Tenant'],
    prompt: 'Calculate CapEx, unit economics, and launch plan for Cloud Clinic Management SaaS',
  },
  {
    id: 'tax-ledger-saas',
    title: 'Digital Invoicing & FBR Sales Tax POS',
    sector: 'tech',
    sectorName: 'Tech & SaaS',
    summary:
      'Integrated point-of-sale and cloud ledger facilitating real-time digital sales tax invoicing for retail tier-1 merchants.',
    capex: 'PKR 400,000',
    capexNum: 400000,
    margin: '82% – 89%',
    payback: '10 Mo',
    burn: 'PKR 210,000/mo',
    capitalTier: 'under5',
    tags: ['FinTech / TaxTech', 'Regulatory Mandate', 'B2B Subscriptions'],
    prompt: 'Generate full business model and 90-day execution plan for FBR Digital Invoicing POS software',
  },
  {
    id: 'rfp-engine',
    title: 'AI Export Tender & RFP Bid Writer',
    sector: 'tech',
    sectorName: 'Tech & SaaS',
    summary:
      'AI-assisted tender response generation and compliance matrix analyzer tailored for regional textile and manufacturing exporters.',
    capex: 'PKR 500,000',
    capexNum: 500000,
    margin: '78% – 85%',
    payback: '11 Mo',
    burn: 'PKR 250,000/mo',
    capitalTier: 'under5',
    tags: ['AI Automation', 'Export Focus', 'High Ticket Size'],
    prompt: 'Calculate CapEx, payback horizon, and customer acquisition for AI RFP Bid Writer for Exporters',
  },
  {
    id: 'fleet-telematics',
    title: 'Fleet Telematics & Cold-Chain IoT SaaS',
    sector: 'tech',
    sectorName: 'Tech & SaaS',
    summary:
      'OBD-II GPS trackers and temperature monitoring hardware paired with cloud dispatch dashboards for courier and reefer logistics fleets.',
    capex: 'PKR 1,900,000',
    capexNum: 1900000,
    margin: '68% – 76%',
    payback: '14 Mo',
    burn: 'PKR 290,000/mo',
    capitalTier: '15to30',
    tags: ['Hardware + SaaS', 'Recurring SIM Subscriptions', 'Logistics Efficiency'],
    prompt:
      'Generate full business plan, IoT hardware procurement, and PTA device type approval for Fleet Telematics SaaS',
  },
  {
    id: 'invoice-factoring-fintech',
    title: 'B2B Trade Credit & Digital Invoice Factoring Platform',
    sector: 'tech',
    sectorName: 'Tech & SaaS',
    summary:
      'Digital underwriting and receivable discounting engine connecting verified FMCG distributors and textile mills with institutional liquidity.',
    capex: 'PKR 3,400,000',
    capexNum: 3400000,
    margin: '78% – 86%',
    payback: '19 Mo',
    burn: 'PKR 420,000/mo',
    capitalTier: 'above30',
    tags: ['FinTech Infrastructure', 'SECP NBFC License Track', 'High Defensibility'],
    prompt:
      'Calculate CapEx, SECP NBFC digital lending compliance, and credit risk default models for B2B Invoice Factoring Platform',
  },
  {
    id: 'specialty-coffee',
    title: 'Artisan Specialty Coffee & Co-working Cafe',
    sector: 'food',
    sectorName: 'Food & Dining',
    summary:
      'Single-origin espresso bar with quiet laptop-friendly workspaces, premium morning foot traffic, and specialty beans.',
    capex: 'PKR 1,850,000',
    capexNum: 1850000,
    margin: '62% – 70%',
    payback: '16 Mo',
    burn: 'PKR 340,000/mo',
    capitalTier: '15to30',
    tags: ['High Repeat Rate', 'Community Hub', 'High Beverage Margins'],
    prompt: 'Generate full business plan, CapEx breakdown, and location strategy for Specialty Coffee Cafe',
  },
  {
    id: 'smash-burger-kitchen',
    title: 'Gourmet Slider & Smash Burger Cloud Kitchen',
    sector: 'food',
    sectorName: 'Food & Dining',
    summary:
      'Delivery-only commercial ghost kitchen optimized for high throughput on food aggregators and direct WhatsApp ordering.',
    capex: 'PKR 1,200,000',
    capexNum: 1200000,
    margin: '60% – 66%',
    payback: '14 Mo',
    burn: 'PKR 310,000/mo',
    capitalTier: '5to15',
    tags: ['Low Rent Overhead', 'Fast Turnaround', 'Delivery Only'],
    prompt: 'Calculate CapEx, food costing COGS under 32%, and launch roadmap for Smash Burger Cloud Kitchen',
  },
  {
    id: 'macro-meals',
    title: 'Corporate Healthy Macro Meal Delivery',
    sector: 'food',
    sectorName: 'Food & Dining',
    summary:
      'Subscription-based healthy lunch meal prep delivered daily to corporate office employees with calorie tracking.',
    capex: 'PKR 850,000',
    capexNum: 850000,
    margin: '58% – 65%',
    payback: '11 Mo',
    burn: 'PKR 220,000/mo',
    capitalTier: '5to15',
    tags: ['B2B Subscription', 'Predictable Volume', 'Low Food Waste'],
    prompt: 'Generate full business plan and subscription revenue model for Corporate Healthy Meal Prep Delivery',
  },
  {
    id: 'gourmet-condiments',
    title: 'Packaged Gourmet Condiments & Seasonings',
    sector: 'food',
    sectorName: 'Food & Dining',
    summary:
      'Artisan chili crunch oils, fermented garlic sauces, and dry meat rubs packaged for premium supermarket shelves and export.',
    capex: 'PKR 600,000',
    capexNum: 600000,
    margin: '60% – 68%',
    payback: '9 Mo',
    burn: 'PKR 180,000/mo',
    capitalTier: '5to15',
    tags: ['Shelf Stable', 'E-Commerce Ready', 'Wholesale Margins'],
    prompt: 'Calculate CapEx, Food Authority licensing, and retail distribution strategy for Gourmet Condiments Brand',
  },
  {
    id: 'chai-bun-kebab',
    title: 'Artisanal Karak Chai & Bun Kebab Kiosk Chain',
    sector: 'food',
    sectorName: 'Food & Dining',
    summary:
      'Modular stainless-steel tea and breakfast kiosk stationed outside commercial towers and universities with fast morning turnover.',
    capex: 'PKR 480,000',
    capexNum: 480000,
    margin: '65% – 72%',
    payback: '6 Mo',
    burn: 'PKR 160,000/mo',
    capitalTier: 'under5',
    tags: ['All-Day Volume', 'Low Footprint', 'Fast Daily Cashflow'],
    prompt: 'Calculate CapEx, food cart fabrication costs, and unit economics for Artisanal Chai & Bun Kebab Kiosk',
  },
  {
    id: 'bakery-commissary',
    title: 'Central Par-Baked Bakery & Frozen Dough Commissary',
    sector: 'food',
    sectorName: 'Food & Dining',
    summary:
      'Semi-automated industrial baking facility producing frozen croissants, brioche buns, and artisan sourdough for cafes and hotels.',
    capex: 'PKR 3,600,000',
    capexNum: 3600000,
    margin: '48% – 56%',
    payback: '18 Mo',
    burn: 'PKR 460,000/mo',
    capitalTier: 'above30',
    tags: ['B2B Hospitality Supply', 'Blast Freezing Moat', 'Predictable Volume'],
    prompt:
      'Generate full business plan, deck oven machinery costs, and wholesale delivery contracts for Bakery Commissary Hub',
  },
  {
    id: 'leather-edc',
    title: 'Minimalist Full-Grain Leather & EDC Goods',
    sector: 'retail',
    sectorName: 'Retail & D2C',
    summary:
      'Direct-to-consumer handcrafted laptop folios, passport wallets, and desk accessories manufactured in local leather clusters.',
    capex: 'PKR 750,000',
    capexNum: 750000,
    margin: '64% – 72%',
    payback: '10 Mo',
    burn: 'PKR 240,000/mo',
    capitalTier: '5to15',
    tags: ['Export Quality', 'High AOV', 'Low Return Rate'],
    prompt: 'Give me 90-day launch roadmap and unit economics for Minimalist Full-Grain Leather Goods D2C brand',
  },
  {
    id: 'modest-apparel',
    title: 'Size-Inclusive Modest Fashion Brand',
    sector: 'retail',
    sectorName: 'Retail & D2C',
    summary:
      'Modern abayas, modest co-ords, and breathable linen apparel built with sustainable local textile fabrics.',
    capex: 'PKR 900,000',
    capexNum: 900000,
    margin: '58% – 66%',
    payback: '12 Mo',
    burn: 'PKR 260,000/mo',
    capitalTier: '5to15',
    tags: ['Fast-Growing Niche', 'Strong Social Brand', 'Domestic & Gulf'],
    prompt: 'Calculate CapEx, ROAS target, and initial inventory manufacturing plan for Modest Apparel Line',
  },
  {
    id: 'pure-honey',
    title: 'Certified Raw Wild Forest Honey & Herbal Wellness',
    sector: 'retail',
    sectorName: 'Retail & D2C',
    summary:
      'Lab-certified Sidr and Berry raw wild honey sourced directly from mountain collectors with tamper-proof luxury packaging.',
    capex: 'PKR 450,000',
    capexNum: 450000,
    margin: '62% – 70%',
    payback: '8 Mo',
    burn: 'PKR 150,000/mo',
    capitalTier: 'under5',
    tags: ['Wellness Boom', 'Zero Expiry Risk', 'Corporate Gifting'],
    prompt: 'Generate full business plan, packaging sourcing, and lab test validation for Raw Honey Brand',
  },
  {
    id: 'ergonomic-furniture',
    title: 'Flat-Pack Modular Standing Desks & Ergonomics',
    sector: 'retail',
    sectorName: 'Retail & D2C',
    summary:
      'Motorized dual-motor standing desks and solid-wood desk accessories tailored for small urban remote-work spaces.',
    capex: 'PKR 1,400,000',
    capexNum: 1400000,
    margin: '50% – 58%',
    payback: '14 Mo',
    burn: 'PKR 290,000/mo',
    capitalTier: '5to15',
    tags: ['Remote Work Trend', 'High Ticket', 'B2B & B2C'],
    prompt: 'Calculate CapEx, bulk logistics freight, and margin matrix for Modular Ergonomic Furniture business',
  },
  {
    id: 'pashmina-export',
    title: 'Direct-from-Weavers Artisanal Pashmina & Heritage Shawls',
    sector: 'retail',
    sectorName: 'Retail & D2C',
    summary:
      'Luxury export brand sourcing certified pure Himalayan wool and hand-tilla embroidered pashminas with authentication provenance for international diaspora.',
    capex: 'PKR 1,750,000',
    capexNum: 1750000,
    margin: '68% – 76%',
    payback: '11 Mo',
    burn: 'PKR 240,000/mo',
    capitalTier: '15to30',
    tags: ['High International AOV', 'Cultural Heritage', 'Diaspora E-Commerce'],
    prompt:
      'Generate 90-day export roadmap, DHL cold-chain logistics, and Shopify internationalization for Luxury Pashmina Brand',
  },
  {
    id: 'botanical-skincare',
    title: 'Clean Botanical Skincare & Organic Hair Wellness Lab',
    sector: 'retail',
    sectorName: 'Retail & D2C',
    summary:
      'Certified cGMP organic personal care formulation brand producing rosemary hair serums, cold-pressed barrier creams, and botanical cleansers.',
    capex: 'PKR 3,100,000',
    capexNum: 3100000,
    margin: '72% – 80%',
    payback: '15 Mo',
    burn: 'PKR 390,000/mo',
    capitalTier: 'above30',
    tags: ['Clean Beauty Boom', 'High Customer Retention', 'DRAP & PSQCA Approved'],
    prompt:
      'Calculate CapEx, DRAP cosmetic manufacturing licensing, and packaging minimum order quantities for Clean Skincare Lab',
  },
  {
    id: 'tunnel-farming',
    title: 'High-Density Off-Season Tunnel Farming',
    sector: 'agri',
    sectorName: 'Agri & Livestock',
    summary:
      'Walk-in polytunnels cultivating off-season colored bell peppers and seedless cucumbers fetching 3x market prices.',
    capex: 'PKR 2,200,000',
    capexNum: 2200000,
    margin: '46% – 55%',
    payback: '18 Mo',
    burn: 'PKR 190,000/mo',
    capitalTier: '15to30',
    tags: ['High Price Premium', 'Water Efficient', 'Subsidy Eligible'],
    prompt: 'Generate full CapEx feasibility and harvest cashflow timeline for Off-Season Tunnel Farming',
  },
  {
    id: 'solar-orchard',
    title: 'Solar-Powered Drip-Irrigated Citrus Orchard',
    sector: 'agri',
    sectorName: 'Agri & Livestock',
    summary:
      'Automated solar drip irrigation feeding high-yield Kinnow and Seedless Lemon orchards with zero diesel fuel expenses.',
    capex: 'PKR 2,800,000',
    capexNum: 2800000,
    margin: '44% – 52%',
    payback: '22 Mo',
    burn: 'PKR 170,000/mo',
    capitalTier: '15to30',
    tags: ['Zero Fuel Cost', 'Long-Term Asset', 'Export Off-Take'],
    prompt: 'Calculate CapEx, drip irrigation installation costs, and multi-year yield for Solar Drip Citrus Orchard',
  },
  {
    id: 'layer-poultry',
    title: 'Controlled-Environment Commercial Layer Poultry',
    sector: 'agri',
    sectorName: 'Agri & Livestock',
    summary:
      'Semi-automated poultry sheds housing 5,000 commercial layers with direct distribution contracts to bakeries and markets.',
    capex: 'PKR 3,500,000',
    capexNum: 3500000,
    margin: '36% – 44%',
    payback: '20 Mo',
    burn: 'PKR 420,000/mo',
    capitalTier: 'above30',
    tags: ['Daily Cashflow', 'Essential Protein', 'Direct Contracts'],
    prompt: 'Generate full financial feasibility and feed cost risk mitigation for 5000 Bird Layer Poultry Shed',
  },
  {
    id: 'dairy-silage',
    title: 'Fortified Cattle Silage & Dairy Nutrition Pellets',
    sector: 'agri',
    sectorName: 'Agri & Livestock',
    summary:
      'Baled fermented corn silage and fortified high-protein mineral pellets sold to commercial dairy herds and cooperatives.',
    capex: 'PKR 1,600,000',
    capexNum: 1600000,
    margin: '40% – 48%',
    payback: '15 Mo',
    burn: 'PKR 250,000/mo',
    capitalTier: '15to30',
    tags: ['B2B Farm Inputs', 'All-Year Demand', 'Fast Inventory Turn'],
    prompt: 'Calculate CapEx, baling machinery costs, and seasonal corn procurement strategy for Cattle Silage Unit',
  },
  {
    id: 'hydroponic-herbs',
    title: 'High-Density Hydroponic Exotic Herbs & Microgreens Nursery',
    sector: 'agri',
    sectorName: 'Agri & Livestock',
    summary:
      'Vertical indoor NFT hydroponic racks producing fresh Italian basil, cherry tomatoes, and gourmet microgreens on weekly standing orders to fine-dining hotels.',
    capex: 'PKR 420,000',
    capexNum: 420000,
    margin: '72% – 80%',
    payback: '7 Mo',
    burn: 'PKR 110,000/mo',
    capitalTier: 'under5',
    tags: ['Year-Round Harvest', 'Zero Soil / 90% Less Water', 'Hotel Standing Orders'],
    prompt:
      'Calculate CapEx, hydroponic nutrient formulations, and restaurant chef sales contracts for Exotic Microgreens Nursery',
  },
  {
    id: 'goat-feedlot',
    title: 'Commercial Modern Goat Fattening & Seasonal Livestock Feedlot',
    sector: 'agri',
    sectorName: 'Agri & Livestock',
    summary:
      'Semi-intensive feedlot rearing 50 Teddy and Beetal goats on high-protein total mixed ration (TMR) feed for steady butcher demand and seasonal Eid premium.',
    capex: 'PKR 1,350,000',
    capexNum: 1350000,
    margin: '38% – 46%',
    payback: '10 Mo',
    burn: 'PKR 190,000/mo',
    capitalTier: '5to15',
    tags: ['Guaranteed Meat Demand', 'Low Mortality with Vaccines', 'Seasonal Windfall'],
    prompt:
      'Generate livestock feedlot feasibility, veterinary vaccine schedule, and Eid market margin model for Goat Fattening',
  },
  {
    id: 'fractional-cfo',
    title: 'Fractional CFO & Corporate Tax Advisory Studio',
    sector: 'services',
    sectorName: 'Professional Services',
    summary:
      'Part-time CFO leadership, financial runway modeling, and FBR/SECP corporate filings for high-growth startups.',
    capex: 'PKR 350,000',
    capexNum: 350000,
    margin: '82% – 90%',
    payback: '5 Mo',
    burn: 'PKR 150,000/mo',
    capitalTier: 'under5',
    tags: ['Immediate Cashflow', 'Retainer Contracts', 'Low Asset Footprint'],
    prompt:
      'Generate full business plan, tiered retainer pricing, and founder outreach strategy for Fractional CFO Firm',
  },
  {
    id: 'ugc-creative-agency',
    title: 'Short-Form TikTok & Meta UGC Creative Studio',
    sector: 'services',
    sectorName: 'Professional Services',
    summary:
      'High-volume user-generated content video shooting, editing, and creative testing for direct-to-consumer e-commerce brands.',
    capex: 'PKR 400,000',
    capexNum: 400000,
    margin: '76% – 85%',
    payback: '6 Mo',
    burn: 'PKR 180,000/mo',
    capitalTier: 'under5',
    tags: ['High Viral Demand', 'Monthly Subscriptions', 'Scalable Team'],
    prompt: 'Calculate CapEx, studio lighting equipment, and 90-day client acquisition roadmap for UGC Creative Agency',
  },
  {
    id: 'offshore-recruitment',
    title: 'Specialized Offshore Tech & AI Talent Bureau',
    sector: 'services',
    sectorName: 'Professional Services',
    summary:
      'Vetting and placing regional full-stack engineers and data scientists into remote US, UK, and Gulf tech firms.',
    capex: 'PKR 300,000',
    capexNum: 300000,
    margin: '80% – 88%',
    payback: '4 Mo',
    burn: 'PKR 140,000/mo',
    capitalTier: 'under5',
    tags: ['USD/AED Earnings', 'Low CapEx', 'High Placement Fees'],
    prompt:
      'Generate business plan, commission structure, and candidate pipeline system for Offshore Tech Recruitment Agency',
  },
  {
    id: 'industrial-energy-audit',
    title: 'Industrial Energy Audit & Power Optimization Bureau',
    sector: 'services',
    sectorName: 'Professional Services',
    summary:
      'Helping textile mills and factories reduce peak grid electricity bills through thermal audits, power factor correction, and solar modeling.',
    capex: 'PKR 550,000',
    capexNum: 550000,
    margin: '72% – 80%',
    payback: '7 Mo',
    burn: 'PKR 190,000/mo',
    capitalTier: '5to15',
    tags: ['Energy Crisis Relief', 'B2B Manufacturing', 'Engineering Consulting'],
    prompt: 'Calculate CapEx, power analyzer tooling, and audit fee pricing for Industrial Energy Audit consultancy',
  },
  {
    id: 'podcast-studio',
    title: 'Commercial 4K Video Production & Podcast Rental Studio',
    sector: 'services',
    sectorName: 'Professional Services',
    summary:
      'Acoustically treated twin studios equipped with Blackmagic 6K cinema cameras, multi-track Shure microphones, and motorized teleprompters for executives.',
    capex: 'PKR 1,800,000',
    capexNum: 1800000,
    margin: '74% – 82%',
    payback: '12 Mo',
    burn: 'PKR 260,000/mo',
    capitalTier: '15to30',
    tags: ['Corporate Retainers', 'High Hourly Rental', 'Executive Thought Leadership'],
    prompt:
      'Calculate CapEx, acoustic fit-out costs, and membership tiers for Commercial Podcast & Video Production Studio',
  },
  {
    id: 'iso-compliance-bureau',
    title: 'Full-Suite ISO Certification, Halal & ESG Auditing Firm',
    sector: 'services',
    sectorName: 'Professional Services',
    summary:
      'Accredited inspection and certification consultancy helping textile, pharma, and food export companies obtain ISO 9001/14001, SEDEX, and Halal clearances.',
    capex: 'PKR 3,200,000',
    capexNum: 3200000,
    margin: '66% – 74%',
    payback: '17 Mo',
    burn: 'PKR 410,000/mo',
    capitalTier: 'above30',
    tags: ['Export Prerequisite', 'High Ticket Consulting', 'Government Empanelled'],
    prompt:
      'Generate business plan, auditor accreditation protocols, and enterprise audit fee matrix for ISO Compliance Firm',
  },
  {
    id: 'apparel-stitching',
    title: 'Knitwear & Activewear Custom Stitching Floor',
    sector: 'manufacturing',
    sectorName: 'Manufacturing',
    summary:
      'A 12-machine dedicated sewing floor producing hoodies, gym wear, and tees for domestic D2C brands and export sample runs.',
    capex: 'PKR 2,600,000',
    capexNum: 2600000,
    margin: '40% – 48%',
    payback: '17 Mo',
    burn: 'PKR 380,000/mo',
    capitalTier: '15to30',
    tags: ['Fabric Cluster Access', 'B2B Purchase Orders', 'Job Work Margins'],
    prompt:
      'Calculate CapEx, sewing machine floor layout, and 90-day factory launch roadmap for Garments Stitching Unit',
  },
  {
    id: 'paper-packaging',
    title: 'Biodegradable Food Packaging & Corrugated Cartons',
    sector: 'manufacturing',
    sectorName: 'Manufacturing',
    summary:
      'Die-cut kraft paper burger boxes, coffee sleeves, and corrugated shipping mailers servicing the booming restaurant and e-commerce sectors.',
    capex: 'PKR 3,200,000',
    capexNum: 3200000,
    margin: '35% – 42%',
    payback: '19 Mo',
    burn: 'PKR 410,000/mo',
    capitalTier: 'above30',
    tags: ['Anti-Plastic Shift', 'High Volume Reorders', 'B2B Contracts'],
    prompt:
      'Generate full business plan, die-cutter equipment costs, and paper board supplier contracts for Packaging Unit',
  },
  {
    id: 'workwear-uniforms',
    title: 'Protective Workwear & Certified Hospital Scrubs',
    sector: 'manufacturing',
    sectorName: 'Manufacturing',
    summary:
      'Heavy-duty industrial twill coveralls, anti-static jackets, and certified anti-microbial healthcare hospital scrubs.',
    capex: 'PKR 1,900,000',
    capexNum: 1900000,
    margin: '44% – 52%',
    payback: '15 Mo',
    burn: 'PKR 290,000/mo',
    capitalTier: '15to30',
    tags: ['Institutional Buyers', 'Continuous Replacement', 'High Defensibility'],
    prompt: 'Calculate CapEx, fabric specifications, and hospital tender bidding strategy for Workwear Manufacturing',
  },
  {
    id: 'cnc-workshop',
    title: 'Precision CNC Light Engineering & Parts Fabrication',
    sector: 'manufacturing',
    sectorName: 'Manufacturing',
    summary:
      'Computer numeric control lathe and milling workshop turning precision aluminum and brass parts for industrial assemblies.',
    capex: 'PKR 3,800,000',
    capexNum: 3800000,
    margin: '48% – 56%',
    payback: '21 Mo',
    burn: 'PKR 460,000/mo',
    capitalTier: 'above30',
    tags: ['High Technical Barrier', 'Import Substitution', 'Automotive & Defense'],
    prompt: 'Generate financial model, CNC machine leasing terms, and customer pipeline for Light Engineering Workshop',
  },
  {
    id: 'paper-bag-workshop',
    title: 'Manual Hand-Press Biodegradable Paper Bag & Packaging Setup',
    sector: 'manufacturing',
    sectorName: 'Manufacturing',
    summary:
      'Low-capital die-creasing and eyelet punching setup manufacturing customized kraft paper shopping bags and boutique retail carrier bags.',
    capex: 'PKR 460,000',
    capexNum: 460000,
    margin: '42% – 50%',
    payback: '8 Mo',
    burn: 'PKR 130,000/mo',
    capitalTier: 'under5',
    tags: ['Plastic Ban Opportunity', 'Boutique Retail Clients', 'Low Power Consumption'],
    prompt: 'Calculate CapEx, kraft paper sheet sourcing, and retail boutique distribution for Eco Paper Bag Workshop',
  },
  {
    id: 'rigid-box-cartons',
    title: 'Semi-Automated Cardboard Carton & Rigid Gift Box Unit',
    sector: 'manufacturing',
    sectorName: 'Manufacturing',
    summary:
      'Automatic corner taping and gluing machines making rigid gift boxes, perfume packaging, and custom corrugated shipping mailers for local brands.',
    capex: 'PKR 1,300,000',
    capexNum: 1300000,
    margin: '40% – 48%',
    payback: '12 Mo',
    burn: 'PKR 210,000/mo',
    capitalTier: '5to15',
    tags: ['E-Commerce Boom', 'Consistent Reorders', 'Local Material Supply'],
    prompt:
      'Generate full business plan, rigid box gluing machine costs, and local brand client pipeline for Cardboard Packaging Unit',
  },
  {
    id: 'commercial-solar-epc',
    title: 'Commercial & Industrial Rooftop Solar EPC',
    sector: 'green',
    sectorName: 'Solar & Clean Energy',
    summary:
      'Engineering, procurement, and turnkey construction of 30kW–100kW grid-tied net-metered solar setups for schools, plazas, and mills.',
    capex: 'PKR 2,400,000',
    capexNum: 2400000,
    margin: '32% – 40%',
    payback: '13 Mo',
    burn: 'PKR 260,000/mo',
    capitalTier: '15to30',
    tags: ['Electricity Crisis Hedge', 'High Project Value', 'SBP Refinance Eligible'],
    prompt:
      'Calculate CapEx, net-metering licensing process, and project cashflow for Commercial Rooftop Solar EPC company',
  },
  {
    id: 'solar-tubewell',
    title: 'Agricultural Solar Submersible Tube-Well Retrofits',
    sector: 'green',
    sectorName: 'Solar & Clean Energy',
    summary:
      'Converting diesel-powered agricultural water pumps to zero-operating-cost solar variable frequency drive (VFD) submersible pumps.',
    capex: 'PKR 1,800,000',
    capexNum: 1800000,
    margin: '36% – 44%',
    payback: '12 Mo',
    burn: 'PKR 230,000/mo',
    capitalTier: '15to30',
    tags: ['Farming Necessity', 'Fast Payback for Farmers', 'Provincial Grants'],
    prompt: 'Generate business plan and rural distribution network for Solar Submersible Tube-Well Conversion venture',
  },
  {
    id: 'battery-pack-assembly',
    title: 'Modular LiFePO4 Lithium Battery Pack Assembly',
    sector: 'green',
    sectorName: 'Solar & Clean Energy',
    summary:
      'Assembling long-life 48V lithium iron phosphate battery storage packs with integrated smart BMS for solar systems and UPS backup.',
    capex: 'PKR 2,900,000',
    capexNum: 2900000,
    margin: '38% – 46%',
    payback: '16 Mo',
    burn: 'PKR 350,000/mo',
    capitalTier: '15to30',
    tags: ['Next-Gen Energy Storage', 'Replacing Lead Acid', 'High Margin Tech'],
    prompt:
      'Calculate CapEx, battery cell testing equipment, and BMS safety compliance for Lithium Battery Assembly Unit',
  },
  {
    id: 'plastic-recycling',
    title: 'Industrial Post-Manufacturing Plastic Granulation Unit',
    sector: 'green',
    sectorName: 'Solar & Clean Energy',
    summary:
      'Shredding, washing, and granulating industrial HDPE and PP plastic scrap into recycled pellets sold back to blow-molding factories.',
    capex: 'PKR 2,100,000',
    capexNum: 2100000,
    margin: '42% – 50%',
    payback: '15 Mo',
    burn: 'PKR 280,000/mo',
    capitalTier: '15to30',
    tags: ['Circular Economy', 'Immediate Industrial Cash Buyers', 'High Scrap Spread'],
    prompt:
      'Generate full feasibility, shredder equipment costs, and scrap sourcing strategy for Plastic Granulation Plant',
  },
  {
    id: 'solar-cleaning-drone',
    title: 'Solar Panel Robotic Cleaning & Drone Thermal Inspection Bureau',
    sector: 'green',
    sectorName: 'Solar & Clean Energy',
    summary:
      'Waterless rotating brush cleaning and thermal drone thermography to detect micro-cracks and hot spots for commercial solar installations.',
    capex: 'PKR 480,000',
    capexNum: 480000,
    margin: '70% – 78%',
    payback: '7 Mo',
    burn: 'PKR 150,000/mo',
    capitalTier: 'under5',
    tags: ['Maintenance Retainers', 'Increases Solar Yield', 'Asset Light'],
    prompt:
      'Calculate CapEx, drone thermography licensing, and O&M maintenance contracts for Solar Panel Cleaning and Inspection',
  },
  {
    id: 'solar-hybrid-kits',
    title: 'Off-Grid Solar Hybrid Inverter Assembly Kits & Rural Depot',
    sector: 'green',
    sectorName: 'Solar & Clean Energy',
    summary:
      'Plug-and-play 5kW to 10kW solar kits with pure sine-wave hybrid inverters and surge protectors for peri-urban homes and agri shops.',
    capex: 'PKR 1,250,000',
    capexNum: 1250000,
    margin: '34% – 42%',
    payback: '11 Mo',
    burn: 'PKR 210,000/mo',
    capitalTier: '5to15',
    tags: ['High Retail Velocity', 'Frequent Loadshedding', 'Standardized SKU'],
    prompt:
      'Generate business model, inverter component sourcing, and warranty reserve framework for Off-Grid Solar Kits',
  },
  {
    id: 'industrial-solar-farm',
    title: 'Commercial MegaWatt Solar EPC & Industrial Net-Metering Farm',
    sector: 'green',
    sectorName: 'Solar & Clean Energy',
    summary:
      'Turnkey EPC contractor delivering 250kW–1MW rooftop and ground-mount grid-tied solar for textile mills, factories, and cold storages.',
    capex: 'PKR 4,500,000',
    capexNum: 4500000,
    margin: '28% – 35%',
    payback: '16 Mo',
    burn: 'PKR 520,000/mo',
    capitalTier: 'above30',
    tags: ['SBP Green Financing', 'Industrial Decarbonization', 'High Contract Value'],
    prompt:
      'Calculate CapEx, DISCO net-metering interconnection timeline, and debt repayment for 500kW Industrial Solar EPC',
  },
  {
    id: 'community-clinic',
    title: 'Neighborhood Daycare Clinic & Diagnostics Collection',
    sector: 'health',
    sectorName: 'Healthcare',
    summary:
      'Outpatient clinic providing general consultation, pediatric care, and direct sample collection with digital WhatsApp reports.',
    capex: 'PKR 2,500,000',
    capexNum: 2500000,
    margin: '54% – 62%',
    payback: '18 Mo',
    burn: 'PKR 310,000/mo',
    capitalTier: '15to30',
    tags: ['Everyday Essential', 'Recession Proof', 'High Family Loyalty'],
    prompt:
      'Calculate CapEx, Healthcare Commission licensing, and doctor revenue-share model for Community Daycare Clinic',
  },
  {
    id: 'digital-pharmacy',
    title: 'Hyperlocal Digital Pharmacy with 60-Min Cold Chain Delivery',
    sector: 'health',
    sectorName: 'Healthcare',
    summary:
      'Temperature-monitored prescription fulfillment hub delivering certified medicines and chronic illness care refills across urban zones.',
    capex: 'PKR 1,500,000',
    capexNum: 1500000,
    margin: '26% – 34%',
    payback: '14 Mo',
    burn: 'PKR 270,000/mo',
    capitalTier: '15to30',
    tags: ['Chronic Care Refills', 'Fast Turnaround', 'Drug Regulatory Compliant'],
    prompt:
      'Generate full business plan, drug licensing protocols, and delivery dispatch software for Digital Pharmacy',
  },
  {
    id: 'physio-rehab',
    title: 'Specialized Physical Therapy & Orthopedic Rehab Studio',
    sector: 'health',
    sectorName: 'Healthcare',
    summary:
      'Boutique physiotherapy center equipped with ultrasound therapy, traction units, and athletic recovery beds.',
    capex: 'PKR 1,100,000',
    capexNum: 1100000,
    margin: '66% – 74%',
    payback: '12 Mo',
    burn: 'PKR 210,000/mo',
    capitalTier: '5to15',
    tags: ['High Hourly Yield', 'Elderly & Sports Demographic', 'Low Material Cost'],
    prompt:
      'Calculate CapEx, physical therapy equipment costs, and patient session pricing for Specialized Rehab Studio',
  },
  {
    id: 'corporate-wellness',
    title: 'Corporate Preventative Health & Screening Service',
    sector: 'health',
    sectorName: 'Healthcare',
    summary:
      'On-site mobile health screening service conducting biometric screening, executive blood panels, and ergonomic audits for corporate offices.',
    capex: 'PKR 1,600,000',
    capexNum: 1600000,
    margin: '58% – 66%',
    payback: '13 Mo',
    burn: 'PKR 240,000/mo',
    capitalTier: '15to30',
    tags: ['B2B Corporate Contracts', 'Predictable Volume', 'Preventative Care'],
    prompt:
      'Generate business plan, corporate sales proposal, and diagnostic partner pricing for Corporate Wellness Bureau',
  },
  {
    id: 'home-nursing',
    title: 'Home Healthcare & Patient Nursing Attendant Bureau',
    sector: 'health',
    sectorName: 'Healthcare',
    summary:
      'Certified nursing assistant dispatch for post-op elderly care, diabetic wound dressing, and IV fluid administration at home.',
    capex: 'PKR 450,000',
    capexNum: 450000,
    margin: '60% – 68%',
    payback: '6 Mo',
    burn: 'PKR 140,000/mo',
    capitalTier: 'under5',
    tags: ['Elderly Care Demand', 'Zero Clinical Real Estate', 'Recurring Weekly Care'],
    prompt: 'Generate full business plan, caregiver training protocols, and home visit pricing for Home Nursing Bureau',
  },
  {
    id: 'diagnostic-imaging',
    title: 'Turnkey Advanced Ultrasound & Digital X-Ray Diagnostic Center',
    sector: 'health',
    sectorName: 'Healthcare',
    summary:
      'Diagnostic center equipped with 4D color Doppler ultrasound, high-frequency digital radiography, and cloud teleradiology reporting.',
    capex: 'PKR 3,800,000',
    capexNum: 3800000,
    margin: '62% – 70%',
    payback: '20 Mo',
    burn: 'PKR 480,000/mo',
    capitalTier: 'above30',
    tags: ['High Scan Yield', 'Doctor Referral Network', 'Essential Diagnostics'],
    prompt:
      'Calculate CapEx, ultrasound machine leasing terms, and radiological safety compliance for Diagnostic Imaging Center',
  },
  {
    id: 'pediatric-dental',
    title: 'Specialized Pediatric Dental & Orthodontic Studio',
    sector: 'health',
    sectorName: 'Healthcare',
    summary:
      'Modern dental clinic featuring dual digital dental chairs, panoramic OPG x-ray, and invisible aligner treatment packages.',
    capex: 'PKR 3,100,000',
    capexNum: 3100000,
    margin: '58% – 66%',
    payback: '18 Mo',
    burn: 'PKR 380,000/mo',
    capitalTier: 'above30',
    tags: ['Cosmetic & Essential', 'High Procedure Margin', 'Family Lifetime Value'],
    prompt:
      'Generate business plan, dental chair equipment CapEx, and aligner margin model for Pediatric Dental Studio',
  },
]

const SECTOR_TABS = [
  { id: 'all', label: 'All Sectors' },
  { id: 'tech', label: 'Tech & SaaS' },
  { id: 'food', label: 'Food & Dining' },
  { id: 'retail', label: 'Retail & D2C' },
  { id: 'agri', label: 'Agri & Livestock' },
  { id: 'services', label: 'Professional Services' },
  { id: 'manufacturing', label: 'Manufacturing' },
  { id: 'green', label: 'Solar & Clean Energy' },
  { id: 'health', label: 'Healthcare' },
]

const CAPITAL_FILTERS = [
  { id: 'all', label: 'All Capital' },
  { id: 'under5', label: '< 5 Lakh PKR' },
  { id: '5to15', label: '5 – 15 Lakh' },
  { id: '15to30', label: '15 – 30 Lakh' },
  { id: 'above30', label: '30 Lakh+' },
]

const LEVEL_FILTERS = [
  { id: 'all', label: 'All Levels' },
  ...BUSINESS_LEVEL_ORDER.map((lvlKey) => ({
    id: lvlKey,
    label: BUSINESS_LEVEL_PROFILES[lvlKey].shortLabel,
  })),
]

export function BusinessIdeasDirectory() {
  const { lang, tr } = useI18n()
  const [activeTab, setActiveTab] = useState('all')
  const [activeCapital, setActiveCapital] = useState('all')
  const [activeLevel, setActiveLevel] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedIdeaForModel, setSelectedIdeaForModel] = useState(null)

  const filtered = allBusinessIdeas.filter((idea) => {
    const matchesSector = activeTab === 'all' || idea.sector === activeTab
    const matchesCapital = activeCapital === 'all' || idea.capitalTier === activeCapital
    const matchesLevel = activeLevel === 'all' || getIdeaBusinessLevelKey(idea) === activeLevel
    const matchesSearch = ideaMatchesSearch(idea, searchQuery)
    return matchesSector && matchesCapital && matchesLevel && matchesSearch
  })

  const selectedModelBlueprint = selectedIdeaForModel ? deriveIdeaBusinessModel(selectedIdeaForModel) : null

  function handleSelectIdea(prompt) {
    window.dispatchEvent(new CustomEvent('select-business-idea', { detail: prompt }))
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-pine dark:text-green-200">
            <Compass size={14} /> {tr('Curated Industry Blueprints')}
          </span>
          <h2 className="mt-3 font-serif text-3xl text-pine dark:text-green-100 sm:text-5xl">
            {tr('High-Viability Business Ideas Directory')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink/75 dark:text-sand/70 sm:text-base">
            {lang === 'ur'
              ? `مجموعی طور پر ${allBusinessIdeas.length} منصوبے، `
              : `Explore ${allBusinessIdeas.length} `}
            {tr(
              'illustrative business blueprints across 8 sectors. Each includes estimated CapEx, gross margin, and payback assumptions to review in the AI Advisor.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="rounded-2xl border border-line bg-paper px-4 py-2 text-center shadow-sm dark:border-white/10 dark:bg-white/5">
            <div className="font-mono text-xl font-bold text-pine dark:text-green-200">{allBusinessIdeas.length}</div>
            <div className="text-[10px] uppercase tracking-wider text-ink/60 dark:text-sand/60">{tr('Blueprints')}</div>
          </div>
          <div className="rounded-2xl border border-line bg-paper px-4 py-2 text-center shadow-sm dark:border-white/10 dark:bg-white/5">
            <div className="font-mono text-xl font-bold text-pine dark:text-green-200">8</div>
            <div className="text-[10px] uppercase tracking-wider text-ink/60 dark:text-sand/60">{tr('Sectors')}</div>
          </div>
          <div className="rounded-2xl border border-line bg-paper px-4 py-2 text-center shadow-sm dark:border-white/10 dark:bg-white/5">
            <div className="font-mono text-xl font-bold text-pine dark:text-green-200">{tr('Sample')}</div>
            <div className="text-[10px] uppercase tracking-wider text-ink/60 dark:text-sand/60">
              {tr('Illustrative Ranges')}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-3xl border border-line bg-paper p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
        <div className="relative">
          <Search size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-ink/40 dark:text-sand/40" />
          <input
            aria-label={tr('Search business ideas directory')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr(
              'Search all business ideas by name, keyword, or equipment (e.g. coffee, solar, whatsapp, clinic, honey)...'
            )}
            className="w-full rounded-2xl border border-line bg-white py-3 ps-11 pe-20 text-xs text-ink outline-none transition focus:border-pine dark:border-white/15 dark:bg-white/8 dark:text-sand dark:placeholder-sand/40 dark:focus:border-moss"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute end-4 top-1/2 -translate-y-1/2 text-xs text-ink/40 hover:text-ink dark:text-sand/40 dark:hover:text-sand"
            >
              {tr('Clear')}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {SECTOR_TABS.map((tab) => {
            const count =
              tab.id === 'all' ? allBusinessIdeas.length : allBusinessIdeas.filter((i) => i.sector === tab.id).length
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-pine text-sand shadow-sm dark:bg-moss dark:text-white'
                    : 'border border-line bg-white/60 text-ink/70 hover:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand/70'
                }`}
              >
                <span>{tr(tab.label)}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono ${
                    activeTab === tab.id
                      ? 'bg-sand/20 text-sand dark:bg-white/20 dark:text-white'
                      : 'bg-black/5 text-ink/50 dark:bg-white/10 dark:text-sand/50'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/60 dark:border-white/10">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink/50 dark:text-sand/50">
            {tr('Initial Capital:')}
          </span>
          {CAPITAL_FILTERS.map((f) => {
            const count =
              f.id === 'all'
                ? activeTab === 'all'
                  ? allBusinessIdeas.length
                  : allBusinessIdeas.filter((i) => i.sector === activeTab).length
                : allBusinessIdeas.filter(
                    (i) => (activeTab === 'all' || i.sector === activeTab) && i.capitalTier === f.id
                  ).length
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveCapital(f.id)}
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  activeCapital === f.id
                    ? 'bg-brass-ink text-white dark:bg-yellow-500/30 dark:text-yellow-300'
                    : 'border border-line bg-white text-ink/65 hover:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand/65'
                }`}
              >
                <span>{tr(f.label)}</span>
                <span className="font-mono text-[10px]">({count})</span>
              </button>
            )
          })}
          <span className="ms-auto text-[11px] text-ink/50 dark:text-sand/40">
            {lang === 'ur'
              ? `${allBusinessIdeas.length} میں سے ${filtered.length} منصوبے دکھائے جا رہے ہیں`
              : `Showing ${filtered.length} of ${allBusinessIdeas.length} blueprints`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/60 dark:border-white/10">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink/50 dark:text-sand/50">
            {tr('Business Level:')}
          </span>
          {LEVEL_FILTERS.map((lvl) => {
            const count =
              lvl.id === 'all'
                ? allBusinessIdeas.filter((i) => activeTab === 'all' || i.sector === activeTab).length
                : allBusinessIdeas.filter(
                    (i) => (activeTab === 'all' || i.sector === activeTab) && getIdeaBusinessLevelKey(i) === lvl.id
                  ).length
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setActiveLevel(lvl.id)}
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  activeLevel === lvl.id
                    ? 'bg-pine text-sand dark:bg-moss dark:text-white'
                    : 'border border-line bg-white text-ink/65 hover:border-pine dark:border-white/10 dark:bg-white/5 dark:text-sand/65'
                }`}
              >
                <span>{tr(lvl.label)}</span>
                <span className="font-mono text-[10px]">({count})</span>
              </button>
            )
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-line bg-paper p-12 text-center dark:border-white/10 dark:bg-white/5">
          <p className="font-serif text-lg text-ink/70 dark:text-sand/70">
            {tr('No business ideas match the selected filters.')}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab('all')
              setActiveCapital('all')
              setActiveLevel('all')
              setSearchQuery('')
            }}
            className="mt-3 text-xs font-semibold text-pine underline dark:text-green-200"
          >
            {tr('Reset all filters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((idea) => {
            const levelProfile = getIdeaBusinessLevel(idea)
            const display = localizedIdea(lang, idea)
            return (
              <div
                key={idea.id}
                className="group flex flex-col justify-between rounded-[28px] border border-line bg-paper p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-pine/50 hover:shadow-card dark:border-white/10 dark:bg-white/5 dark:hover:border-moss/40"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-sand px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-pine dark:bg-white/10 dark:text-green-200">
                        {display.sectorName}
                      </span>
                      <span className="rounded-full border border-pine/25 bg-pine/5 px-2.5 py-0.5 text-[10px] font-semibold text-pine dark:border-moss/30 dark:bg-moss/15 dark:text-green-200">
                        {lang === 'ur' ? `سطح: ${tr(levelProfile.shortLabel)}` : `${levelProfile.shortLabel} Level`}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-brass-ink dark:text-yellow-400">
                      {idea.capex}
                    </span>
                  </div>

                  <h3 className="mt-4 font-serif text-xl font-bold leading-snug text-ink transition-colors group-hover:text-pine dark:text-sand dark:group-hover:text-green-200">
                    {display.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink/70 dark:text-sand/65">{display.summary}</p>

                  <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-sand/70 p-3 text-center dark:bg-white/[0.04]">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-ink/50 dark:text-sand/50">
                        {tr('Est. CapEx')}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-pine dark:text-green-200">
                        {idea.capex}
                      </div>
                    </div>
                    <div className="border-x border-line/60 dark:border-white/10">
                      <div className="text-[10px] uppercase tracking-wider text-ink/50 dark:text-sand/50">
                        {tr('Target Margin')}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-pine dark:text-green-200">
                        {idea.margin}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-ink/50 dark:text-sand/50">
                        {tr('Est. Payback')}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-pine dark:text-green-200">
                        {display.payback}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {display.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-line bg-white/70 px-2.5 py-0.5 text-[10px] font-medium text-ink/75 dark:border-white/10 dark:bg-white/5 dark:text-sand/70"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2 border-t border-line/60 pt-4 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setSelectedIdeaForModel(idea)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-pine/30 bg-pine/10 px-3.5 py-2.5 text-xs font-semibold text-pine transition hover:bg-pine/15 dark:border-moss/35 dark:bg-moss/20 dark:text-green-200 dark:hover:bg-moss/30"
                  >
                    <Briefcase size={13} />
                    <span>{tr('Business Model')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectIdea(idea.prompt)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2.5 text-xs font-semibold text-sand shadow-sm transition hover:bg-moss dark:bg-moss dark:hover:bg-pine"
                  >
                    <Bot size={13} />
                    <span>{tr('Model in AI')}</span>
                  </button>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-full border border-line bg-white p-2.5 text-ink/70 transition hover:border-pine hover:text-pine dark:border-white/10 dark:bg-white/8 dark:text-sand/70 dark:hover:text-sand"
                    title={tr('Open full roadmap plan')}
                  >
                    <ArrowUpRight size={15} />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(selectedIdeaForModel)}
        onClose={() => setSelectedIdeaForModel(null)}
        eyebrow={
          selectedModelBlueprint ? `${selectedModelBlueprint.sectorName} · ${selectedModelBlueprint.level.tierTag}` : ''
        }
        title={localizedIdea(lang, selectedIdeaForModel)?.title || ''}
        subtitle={selectedModelBlueprint?.archetype}
        maxWidth="max-w-4xl"
      >
        {selectedIdeaForModel && selectedModelBlueprint ? (
          <div className="mt-4 space-y-5 text-xs">
            {lang === 'ur' && (
              <p className="rounded-xl border border-line px-3 py-2 text-ink/75 dark:border-white/15 dark:text-sand/80">
                تفصیلی کاروباری ماڈل کا تکنیکی مواد انگریزی میں ہے۔ اردو میں وضاحت کے لیے نیچے اے آئی سے ماڈل بنائیں کا
                بٹن دبائیں۔
              </p>
            )}
            {/* Value Proposition & Business Level Specs */}
            <div className="rounded-2xl border border-pine/20 bg-sand/70 p-4 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="font-semibold uppercase tracking-wider text-pine dark:text-green-200">
                {tr('Core Value Proposition & Revenue Model')}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink dark:text-sand/90">
                {selectedModelBlueprint.valueProposition}
              </p>
              <p className="mt-2 text-xs font-medium text-ink/70 dark:text-sand/65">
                {tr('Revenue Structure:')} {selectedModelBlueprint.revenueModelType}
              </p>
            </div>

            {/* Active Business Level Architecture */}
            <div className="rounded-2xl border border-line bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-brass-ink dark:text-yellow-400">
                <Layers size={13} /> {tr(selectedModelBlueprint.level.label)} {tr('Governance Profile')}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-ink/65 dark:text-sand/60">{tr('Legal Entity:')} </span>
                  <span className="text-ink dark:text-sand/90">
                    {selectedModelBlueprint.level.recommendedLegalEntity}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-ink/65 dark:text-sand/60">{tr('Organization Size:')} </span>
                  <span className="text-ink dark:text-sand/90">{selectedModelBlueprint.level.teamBand}</span>
                </div>
                <div>
                  <span className="font-semibold text-ink/65 dark:text-sand/60">{tr('Financing Strategy:')} </span>
                  <span className="text-ink dark:text-sand/90">{selectedModelBlueprint.level.financingMix}</span>
                </div>
                <div>
                  <span className="font-semibold text-ink/65 dark:text-sand/60">{tr('Financial Controls:')} </span>
                  <span className="text-ink dark:text-sand/90">
                    {selectedModelBlueprint.level.governanceAndControls}
                  </span>
                </div>
              </div>
            </div>

            {/* Monetization Mix */}
            <div>
              <div className="font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55">
                {tr('Revenue Streams & Pricing Mechanics')}
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {selectedModelBlueprint.revenueMechanics.map((rev) => (
                  <div
                    key={rev.stream}
                    className="rounded-2xl border border-line bg-sand/50 p-3 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-pine dark:text-sand">{rev.stream}</span>
                      <span className="rounded-full bg-pine/10 px-2 py-0.5 font-mono text-[10px] font-bold text-pine dark:bg-moss/25 dark:text-green-200">
                        {rev.share}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink/70 dark:text-sand/65">{rev.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Canvas Details Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-line bg-sand/40 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55">
                  {tr('Target Customer Segments')}
                </div>
                <ul className="mt-2 space-y-1.5 text-ink/85 dark:text-sand/80">
                  {selectedModelBlueprint.customerSegments.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pine dark:bg-moss" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-line bg-sand/40 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55">
                  {tr('Go-To-Market & Distribution Channels')}
                </div>
                <ul className="mt-2 space-y-1.5 text-ink/85 dark:text-sand/80">
                  {selectedModelBlueprint.channels.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pine dark:bg-moss" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-line bg-sand/40 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55">
                  {tr('Primary Cost Drivers & Unit Economics')}
                </div>
                <ul className="mt-2 space-y-1.5 text-ink/85 dark:text-sand/80">
                  {selectedModelBlueprint.costDrivers.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-line bg-sand/40 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55">
                  <ShieldCheck size={13} className="text-moss" /> {tr('Execution & Regulatory Risk Controls')}
                </div>
                <ul className="mt-2 space-y-1.5 text-ink/85 dark:text-sand/80">
                  {selectedModelBlueprint.riskControls.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-moss" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 4-Stage Scale Progression Path */}
            <div>
              <div className="font-semibold uppercase tracking-wider text-ink/60 dark:text-sand/55">
                {tr('Multi-Level Expansion Path (Micro → Large)')}
              </div>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-4">
                {selectedModelBlueprint.scalePath.map((stage) => (
                  <div
                    key={stage.key}
                    className={`rounded-2xl border p-3 ${
                      stage.isCurrentTarget
                        ? 'border-pine bg-pine/10 dark:border-moss dark:bg-moss/15'
                        : 'border-line bg-white/60 dark:border-white/10 dark:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-pine dark:text-sand">{tr(stage.shortLabel)}</span>
                      {stage.isCurrentTarget ? (
                        <span className="rounded-full bg-pine px-2 py-0.5 text-[9px] font-bold uppercase text-sand dark:bg-moss">
                          {tr('Entry Tier')}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink/75 dark:text-sand/70">{stage.focus}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => setSelectedIdeaForModel(null)}
                className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink/70 hover:bg-sand dark:border-white/15 dark:text-sand/80 dark:hover:bg-white/10"
              >
                {tr('Close')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const prompt = selectedIdeaForModel.prompt
                  setSelectedIdeaForModel(null)
                  handleSelectIdea(prompt)
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-2 text-xs font-semibold text-sand hover:bg-moss dark:bg-moss dark:hover:bg-pine"
              >
                <Bot size={13} />
                <span>{tr('Model This Business in AI')}</span>
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <div className="rounded-3xl border border-line bg-sand/60 p-6 text-center dark:border-white/10 dark:bg-white/[0.03]">
        <div className="flex flex-col items-center justify-center gap-2 sm:flex-row">
          <Sparkles size={16} className="text-pine dark:text-green-200" />
          <p className="text-xs text-ink/75 dark:text-sand/75">
            {tr('Have a custom venture idea not listed in the directory? Type it into the')}{' '}
            <strong>{tr('AI Advisor Live Terminal')}</strong>{' '}
            {tr('above to generate an immediate CapEx model and 90-day execution plan.')}
          </p>
        </div>
      </div>
    </div>
  )
}

// Illustrative PKR/month at small scale. Exclude setup, payroll and per-order direct inputs.
const profiles = {
  software: {
    social: [15000, 'Edit product demos and publish client-approved case studies on LinkedIn.'],
    outreach: [25000, 'Fund targeted ads, proposal credits and prospect meetings. Track cost per qualified lead.'],
    operations: [
      20000,
      'Cloud hosting & backups',
      'Shared development servers, backups and monitoring. Bill client infrastructure separately.',
    ],
    support: [
      12000,
      'Recurring team subscriptions',
      'Monthly CRM, email and collaboration seats outside prepaid first-year licences.',
    ],
    admin: 8000,
  },
  garments: {
    social: [8000, 'Photograph new collections and maintain the buyer catalogue.'],
    outreach: [15000, 'Reach wholesale buyers through trade visits and catalogue campaigns. Track repeat orders.'],
    operations: [12000, 'Machine servicing', 'Schedule servicing for sewing and cutting equipment.'],
    support: [6000, 'Quality inspections', 'Budget for routine inspections outside piece-rate production.'],
    admin: 5000,
  },
  food: {
    social: [6000, 'Produce recipe videos and product photography.'],
    outreach: [12000, 'Test retailer displays and local ads. Compare sales by outlet.'],
    operations: [8000, 'Sanitation & pest control', 'Maintain a cleaning contract for the processing room.'],
    support: [7000, 'Testing & calibration', 'Allow for routine product testing and scale checks.'],
    admin: 4000,
  },
  retail: {
    social: [3000, 'Update WhatsApp product lists and weekly offer graphics.'],
    outreach: [6000, 'Run neighbourhood ads and leaflet drops. Track redemptions.'],
    operations: [3000, 'Point-of-sale subscription', 'Maintain the till, stock records and backups.'],
    support: [5000, 'Shop maintenance', 'Service refrigeration and security equipment.'],
    admin: 3000,
  },
  dairy: {
    social: [2000, 'Share collection times and storage guidance with local buyers.'],
    outreach: [5000, 'Visit shops and milk collectors. Track new supply agreements.'],
    operations: [12000, 'Veterinary visits', 'Reserve a monthly amount for preventive herd checks.'],
    support: [7000, 'Cold-chain servicing', 'Service milk coolers and check hygiene equipment.'],
    admin: 3000,
  },
  poultry: {
    social: [1500, 'Prepare batch availability updates for buyer groups.'],
    outreach: [4500, 'Arrange wholesale buyer visits. Track confirmed batch bookings.'],
    operations: [9000, 'Biosecurity service', 'Plan shed disinfection and pest control outside feed costs.'],
    support: [6000, 'Ventilation servicing', 'Maintain fans, sensors and standby power.'],
    admin: 3500,
  },
  auto: {
    social: [5000, 'Create service explainers and customer-approved repair photos.'],
    outreach: [9000, 'Run local search ads and fleet visits. Count booked jobs by source.'],
    operations: [7000, 'Tool servicing', 'Maintain lifts and calibrate diagnostic equipment.'],
    support: [5000, 'Workshop waste collection', 'Arrange used oil collection and safe disposal.'],
    admin: 4000,
  },
  marble: {
    social: [6000, 'Photograph finished slabs and publish project portfolios.'],
    outreach: [14000, 'Visit architects and builders. Track quotes converted into orders.'],
    operations: [18000, 'Plant servicing', 'Maintain cutters and polishers outside job-specific consumables.'],
    support: [9000, 'Dust & slurry management', 'Service filtration and arrange scheduled waste collection.'],
    admin: 6000,
  },
  tutoring: {
    social: [1000, 'Prepare sample lessons and revision clips.'],
    outreach: [2000, 'Advertise trial classes and measure paid enrolments.'],
    operations: [1500, 'Virtual classroom', 'Allow for video meetings and lesson recordings.'],
    support: [800, 'Teaching resources', 'Budget for an online question bank.'],
    admin: 500,
  },
  bakery: {
    social: [1500, 'Photograph seasonal menus and finished cakes.'],
    outreach: [2500, 'Test local event listings and ads. Track confirmed orders.'],
    operations: [1200, 'Oven & mixer servicing', 'Reserve for routine appliance maintenance.'],
    support: [1000, 'Kitchen hygiene', 'Schedule cleaning outside ingredients and packaging.'],
    admin: 500,
  },
  freelance: {
    social: [1500, 'Publish design breakdowns and maintain a portfolio.'],
    outreach: [3000, 'Pay for targeted proposals and listings. Track paid briefs won.'],
    operations: [3500, 'Design software', 'Budget for monthly design and font subscriptions.'],
    support: [1000, 'Storage & portfolio hosting', 'Host the portfolio and back up client files.'],
    admin: 800,
  },
  tailoring: {
    social: [1000, 'Prepare a lookbook with client consent.'],
    outreach: [2000, 'Promote seasonal bookings locally. Track fitting appointments.'],
    operations: [1000, 'Machine servicing', 'Allow for routine sewing machine servicing.'],
    support: [700, 'Pattern library', 'Maintain design references and reusable patterns.'],
    admin: 500,
  },
  resale: {
    social: [2000, 'Edit product videos and maintain catalogue photos.'],
    outreach: [4000, 'Test sponsored listings. Compare spend with completed orders after returns.'],
    operations: [1500, 'Store subscription', 'Cover monthly storefront fees, excluding per-sale commissions.'],
    support: [1000, 'Order management', 'Maintain stock sync and order tracking tools.'],
    admin: 700,
  },
}

// Keep field definitions with their amounts so each estimate can be overridden independently.
const common = {
  consultancy: [
    'Consultancy & legal advice',
    'Budget for a recurring adviser or contract review. Enter a single engagement as a one-time cost.',
  ],
  transport: ['Travel & logistics', 'Fixed delivery retainers and business travel outside per-order shipping.'],
  communications: ['Internet & phone', 'Business lines and backup data not already counted in utilities.'],
  staffing: [
    'Benefits & training',
    'Employer contributions, staff training and recruitment averaged monthly, excluding wages.',
  ],
  insurance: ['Insurance', 'Annual premium for cover relevant to this business.'],
  renewal: ['Licences & renewals', 'Annual permits and renewals outside initial registration.'],
  upkeep: ['Repairs & upkeep', 'Reserve for repairs not covered by a service agreement.'],
  premises: ['Cleaning & security', 'Recurring premises services outside payroll and sector contracts.'],
  contingency: ['Contingency allowance', 'Optional monthly planning reserve for unforeseen operating costs.'],
}

export const directCostNotes = {
  software: 'Project-specific hosting, API calls, subcontracted work and testing billed per delivery.',
  garments: 'Fabric, thread, trims, labels, packing and outsourced stitching per garment.',
  dairy: 'Feed, supplements, milking supplies and per-litre collection charges.',
  poultry: 'Chicks, feed, vaccines, litter and batch losses per bird sold.',
  food: 'Ingredients, processing losses, containers, labels and per-pack freight.',
  auto: 'Replacement parts, oils, workshop consumables and outsourced repairs per job.',
  retail: 'Stock purchase price, inbound freight, breakage, theft and expiry losses.',
  marble: 'Raw slabs, cutting blades, abrasives, breakage and job-specific haulage.',
  tutoring: 'Per-student worksheets, assessment credits and learning materials.',
  bakery: 'Ingredients, packaging, spoilage and any delivery cost you absorb per order.',
  freelance: 'Project-specific stock images, fonts, purchased assets and subcontractors.',
  tailoring: 'Thread, fasteners, lining, outsourced embroidery and fabric supplied by you.',
  resale: 'Purchase price, packaging, shipping subsidy and expected returns per order.',
}

export const expenseKeys = [
  'socialMedia',
  'marketing',
  'operations',
  'support',
  'administration',
  ...Object.keys(common),
]

export function operatingExpenses(slug, scale, overrides = {}) {
  if (!Object.hasOwn(profiles, slug)) return []
  const p = profiles[slug]
  const home = ['tutoring', 'bakery', 'freelance', 'tailoring', 'resale'].includes(slug)
  const defaults = {
    consultancy: home ? 500 : slug === 'software' ? 10000 : 5000,
    transport: home ? 0 : ['marble', 'garments', 'food', 'dairy'].includes(slug) ? 10000 : 3000,
    communications: home ? 1000 : slug === 'software' ? 12000 : 3000,
    staffing: home ? 0 : slug === 'software' ? 18000 : 5000,
    insurance: home ? 0 : 24000,
    renewal: home ? 0 : 12000,
    upkeep: home ? 0 : 2500,
    premises: home ? 0 : 4000,
    contingency: 0,
  }
  const rows = {
    socialMedia: [p.social[0], 'Social media content', p.social[1]],
    marketing: [p.outreach[0], 'Marketing & sales outreach', p.outreach[1]],
    operations: p.operations,
    support: p.support,
    administration: [
      p.admin,
      'Accounts & administration',
      'Bookkeeping, bank service fees and routine office supplies.',
    ],
    ...Object.fromEntries(Object.entries(common).map(([key, details]) => [key, [defaults[key], ...details]])),
  }
  return Object.entries(rows).map(([key, [base, label, hint]]) => {
    const period = ['renewal', 'insurance'].includes(key) ? 'annual' : 'monthly'
    const amount = overrides[key] ?? Math.round(base * scale)
    return { key, label, hint, period, amount }
  })
}

import 'dotenv/config'
import { connectDb } from '../config/db.js'
import { CapexModel } from '../models/CapexModel.js'
import { Cluster } from '../models/Cluster.js'
import { Meta } from '../models/Meta.js'
import { Outreach } from '../models/Outreach.js'
import { Region } from '../models/Region.js'
import { Sector } from '../models/Sector.js'
import { Template } from '../models/Template.js'
import { Studio, Survey, Reminder } from '../models/Studio.js'
import { User } from '../models/User.js'
import { MasterTask } from '../models/MasterTask.js'
import { MentorProfile } from '../models/MentorProfile.js'
import { ComplianceDeadline } from '../models/ComplianceDeadline.js'
import { UserTask } from '../models/UserTask.js'
import { Booking } from '../models/Booking.js'
import { GrantApplication } from '../models/GrantApplication.js'
import { NotificationLog } from '../models/NotificationLog.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { calculateCapex } from '../utils/capex.js'
import { clusters, outreachWeights, regions, sampleModels, sectors, serviceCycle, templates, users } from './data.js'
import { masterTasksSeed, mentorsSeed, complianceDeadlinesSeed } from './masterTasksData.js'

function random(seed) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    console.error('CRITICAL: Seed script cannot be executed in production environment!')
    process.exit(1)
  }

  await connectDb()
  console.log('Clearing Business Craft Guide collections…')
  await Promise.all([
    Studio.deleteMany({}),
    Survey.deleteMany({}),
    Reminder.deleteMany({}),
    User.deleteMany({}),
    Region.deleteMany({}),
    Sector.deleteMany({}),
    Template.deleteMany({}),
    CapexModel.deleteMany({}),
    Outreach.deleteMany({}),
    Cluster.deleteMany({}),
    Meta.deleteMany({}),
    MasterTask.deleteMany({}),
    MentorProfile.deleteMany({}),
    ComplianceDeadline.deleteMany({}),
    UserTask.deleteMany({}),
    Booking.deleteMany({}),
    GrantApplication.deleteMany({}),
    NotificationLog.deleteMany({}),
    BusinessProfile.deleteMany({}),
  ])

  const regionDocs = await Region.insertMany(regions)
  const sectorDocs = await Sector.insertMany(sectors)
  const regionByCode = Object.fromEntries(regionDocs.map((region) => [region.code, region]))
  const sectorBySlug = Object.fromEntries(sectorDocs.map((sector) => [sector.slug, sector]))

  const userDocs = []
  for (const entry of users) {
    userDocs.push(
      await User.create({
        ...entry,
        isEmailVerified: true,
        region: regionByCode[entry.region]._id,
      })
    )
  }
  const userByEmail = Object.fromEntries(userDocs.map((user) => [user.email, user]))

  // Seed Master Tasks for Roadmap Engine
  const masterTaskDocs = await MasterTask.insertMany(masterTasksSeed)
  console.log(`Seeded ${masterTaskDocs.length} master roadmap tasks across 4 stages.`)

  // Seed Compliance Deadlines
  const deadlineDocs = await ComplianceDeadline.insertMany(complianceDeadlinesSeed)
  console.log(`Seeded ${deadlineDocs.length} compliance deadlines.`)

  // Seed Mentor Profiles with Bilal Ahmed profile linked to account
  const bilalUser = userByEmail['bilal.ahmed@businesscraftguide.com']
  const mentorDocsToInsert = [
    {
      user: bilalUser?._id,
      name: 'Bilal Ahmed',
      title: 'Senior Venture Architect & Supply Chain Director',
      domain: 'Operations & Supply Chain',
      bio: 'Advising Pakistani SMEs and venture founders on manufacturing setups, supply chain localization, and regional compliance.',
      expertiseTags: ['Operations', 'CapEx Modeling', 'Supply Chain', 'Venture Scaling'],
      hourlyRate: 14000,
      experience: '14+ years',
      location: 'Lahore / Remote',
      isVerified: true,
      avgRating: 4.9,
      reviewsCount: 38,
      availability: [
        { dayOfWeek: 'Monday', timeSlot: '14:00 - 15:00 UTC', utcOffsetHours: 5 },
        { dayOfWeek: 'Wednesday', timeSlot: '15:00 - 16:00 UTC', utcOffsetHours: 5 },
        { dayOfWeek: 'Friday', timeSlot: '10:00 - 11:00 UTC', utcOffsetHours: 5 },
      ],
    },
    ...mentorsSeed,
  ]
  const mentorDocs = await MentorProfile.insertMany(mentorDocsToInsert)
  console.log(`Seeded ${mentorDocs.length} verified advisor profiles with availability slots.`)

  const clusterDocs = await Cluster.insertMany(
    clusters.map((cluster) => ({
      name: cluster.name,
      smeCount: cluster.smeCount,
      formalizationRate: cluster.formalizationRate,
      description: cluster.description,
      region: regionByCode[cluster.region]._id,
      sector: sectorBySlug[cluster.sector]._id,
    }))
  )

  const templateDocs = await Template.insertMany(
    templates.map((template) => ({
      ...template,
      sector: sectorBySlug[template.slug]._id,
    }))
  )
  const templateBySlug = Object.fromEntries(templateDocs.map((template) => [template.slug, template]))

  const rand = random(20261116)
  const consultants = userDocs.filter((user) => user.role === 'consultant' || user.role === 'admin')
  const outreach = []
  const now = new Date()

  for (const region of regionDocs) {
    const weight = outreachWeights[region.code] ?? 0.2
    const eventCount = Math.max(1, Math.round(weight * 5))
    for (let index = 0; index < eventCount; index += 1) {
      const smeCount = Math.max(8, Math.round((18 + rand() * 46) * (0.45 + weight)))
      const monthsAgo = Math.floor(rand() * 10)
      const date = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 3 + Math.floor(rand() * 24))
      const localClusters = clusterDocs.filter((cluster) => String(cluster.region) === String(region._id))
      outreach.push({
        region: region._id,
        consultant: consultants[Math.floor(rand() * consultants.length)]._id,
        cluster: localClusters.length ? localClusters[index % localClusters.length]._id : undefined,
        serviceType: serviceCycle[(index + region.name.length) % serviceCycle.length],
        title: `${region.name} ${serviceCycle[index % serviceCycle.length].replace('_', ' ')}`,
        smeCount,
        womenLedCount: Math.round(smeCount * (0.18 + rand() * 0.28)),
        date,
        notes: 'Logged by the regional outreach seed.',
      })
    }
  }
  await Outreach.insertMany(outreach)

  for (const sample of sampleModels) {
    const template = templateBySlug[sample.template]
    const result = calculateCapex(template, {
      facilitySize: sample.facilitySize,
      utilization: sample.utilization,
    })
    await CapexModel.create({
      user: userByEmail[sample.email]._id,
      template: template._id,
      region: regionByCode[sample.region]._id,
      title: sample.title,
      notes: 'Seeded example so the dashboard is populated on first login.',
      sectorSlug: template.slug,
      sectorName: template.title,
      facilitySize: result.facilitySize,
      inputs: {
        quantities: Object.fromEntries(result.lines.map((line) => [line.key, line.qty])),
        employees: result.employees,
        avgSalary: result.avgSalary,
        utilization: result.utilization,
        wcMonths: result.wcMonths,
        pricePerUnit: result.pricePerUnit,
      },
      result,
    })
  }

  await Meta.create({
    key: 'seed',
    seededAt: new Date(),
    note: 'Initial nationwide reference data for sectors, clusters, and outreach.',
  })

  console.log(
    `Seeded ${regionDocs.length} regions, ${templateDocs.length} studies, ${outreach.length} outreach events, ${sampleModels.length} models.`
  )
  console.log('Seed completed successfully.')
  process.exit(0)
}

seed().catch((error) => {
  console.error(error)
  process.exit(1)
})

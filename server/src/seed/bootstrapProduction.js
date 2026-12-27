import 'dotenv/config'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { connectDb } from '../config/db.js'
import { logger } from '../config/logger.js'
import { Cluster } from '../models/Cluster.js'
import { MasterTask } from '../models/MasterTask.js'
import { Meta } from '../models/Meta.js'
import { Region } from '../models/Region.js'
import { Sector } from '../models/Sector.js'
import { Template } from '../models/Template.js'
import { User } from '../models/User.js'
import { clusters, regions, sectors, templates } from './data.js'
import { masterTasksSeed } from './masterTasksData.js'

const FORBIDDEN_DEMO_PASSWORDS = new Set(['Admin@12345', 'Consult@123', 'Owner@12345', 'password', 'Password123!'])

function isStrongAdminPassword(password) {
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) return false
  if (FORBIDDEN_DEMO_PASSWORDS.has(password)) return false
  if (/replace-with|your-|placeholder|change-me/i.test(password)) return false
  return true
}

/**
 * Idempotent, non-destructive production reference-data bootstrap.
 *
 * - Never deletes or overwrites existing records ($setOnInsert only).
 * - Ensures Regions, Sectors, Clusters, Feasibility Templates, and Master Roadmap Tasks exist.
 * - Optionally creates an initial admin account when BOOTSTRAP_ADMIN_EMAIL and
 *   BOOTSTRAP_ADMIN_PASSWORD (min 12 chars, non-demo) are provided in the environment.
 * - Never seeds demo founder/mentor users, sample outreach, or sample CapEx models.
 */
export async function runProductionBootstrap(env = process.env) {
  const summary = {
    regionsInserted: 0,
    sectorsInserted: 0,
    clustersInserted: 0,
    templatesInserted: 0,
    masterTasksInserted: 0,
    adminCreated: false,
    adminSkippedReason: null,
  }

  // 1. Regions (required by /api/auth/register)
  const regionByCode = {}
  for (const region of regions) {
    const res = await Region.updateOne({ code: region.code }, { $setOnInsert: region }, { upsert: true })
    if (res.upsertedCount > 0) summary.regionsInserted += 1
    regionByCode[region.code] = await Region.findOne({ code: region.code }).lean()
  }

  // 2. Sectors
  const sectorBySlug = {}
  for (const sector of sectors) {
    const res = await Sector.updateOne({ slug: sector.slug }, { $setOnInsert: sector }, { upsert: true })
    if (res.upsertedCount > 0) summary.sectorsInserted += 1
    sectorBySlug[sector.slug] = await Sector.findOne({ slug: sector.slug }).lean()
  }

  // 3. Industrial clusters
  for (const cluster of clusters) {
    const regionDoc = regionByCode[cluster.region]
    const sectorDoc = sectorBySlug[cluster.sector]
    if (!regionDoc || !sectorDoc) continue
    const res = await Cluster.updateOne(
      { name: cluster.name, region: regionDoc._id },
      {
        $setOnInsert: {
          name: cluster.name,
          smeCount: cluster.smeCount,
          formalizationRate: cluster.formalizationRate,
          description: cluster.description,
          region: regionDoc._id,
          sector: sectorDoc._id,
        },
      },
      { upsert: true }
    )
    if (res.upsertedCount > 0) summary.clustersInserted += 1
  }

  // 4. CapEx feasibility templates
  for (const template of templates) {
    const sectorDoc = sectorBySlug[template.slug]
    if (!sectorDoc) continue
    const res = await Template.updateOne(
      { slug: template.slug },
      {
        $setOnInsert: {
          ...template,
          sector: sectorDoc._id,
        },
      },
      { upsert: true }
    )
    if (res.upsertedCount > 0) summary.templatesInserted += 1
  }

  // 5. Master roadmap tasks
  for (const task of masterTasksSeed) {
    const res = await MasterTask.updateOne({ taskId: task.taskId }, { $setOnInsert: task }, { upsert: true })
    if (res.upsertedCount > 0) summary.masterTasksInserted += 1
  }

  // 6. Optional initial administrator creation
  const rawAdminEmail = String(env.BOOTSTRAP_ADMIN_EMAIL || '')
    .trim()
    .toLowerCase()
  const adminPassword = env.BOOTSTRAP_ADMIN_PASSWORD || ''
  const adminName = String(env.BOOTSTRAP_ADMIN_NAME || 'Platform Administrator').trim() || 'Platform Administrator'
  const adminRegionCode = String(env.BOOTSTRAP_ADMIN_REGION_CODE || 'LHR')
    .trim()
    .toUpperCase()

  if (rawAdminEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawAdminEmail)) {
      throw new Error('BOOTSTRAP_ADMIN_EMAIL must be a valid email address.')
    }
    const existingAdmin = await User.findOne({ email: rawAdminEmail }).lean()
    if (existingAdmin) {
      summary.adminSkippedReason = 'already_exists'
    } else {
      if (!isStrongAdminPassword(adminPassword)) {
        throw new Error(
          'BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters, at most 72 UTF-8 bytes, and must not use a demo or placeholder password.'
        )
      }
      const regionDoc = regionByCode[adminRegionCode] || regionByCode[regions[0].code]
      await User.create({
        name: adminName,
        email: rawAdminEmail,
        password: adminPassword,
        role: 'admin',
        region: regionDoc?._id || null,
        organization: 'Business Craft Guide',
        isEmailVerified: true,
        termsAcceptedAt: new Date(),
        termsVersion: env.TERMS_VERSION || '1.0',
        lastActiveAt: new Date(),
      })
      summary.adminCreated = true
    }
  } else {
    const adminCount = await User.countDocuments({ role: 'admin' })
    summary.adminSkippedReason = adminCount > 0 ? 'admin_already_present' : 'no_bootstrap_admin_env'
  }

  // 7. Record bootstrap metadata without overwriting existing seed notes
  await Meta.updateOne(
    { key: 'bootstrap' },
    {
      $setOnInsert: {
        key: 'bootstrap',
        seededAt: new Date(),
        note: 'Idempotent production reference data bootstrap (regions, sectors, clusters, templates, master tasks).',
      },
    },
    { upsert: true }
  )

  return summary
}

const isDirectExecution = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]

if (isDirectExecution) {
  ;(async () => {
    try {
      await connectDb()
      const summary = await runProductionBootstrap(process.env)
      logger.info(summary, '[bootstrap:prod] Production reference data bootstrap complete')
      if (summary.adminSkippedReason === 'no_bootstrap_admin_env') {
        logger.warn(
          '[bootstrap:prod] No admin user exists yet. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (12+ chars) and re-run to create the initial administrator.'
        )
      }
      await mongoose.connection.close(false)
      process.exit(0)
    } catch (error) {
      logger.fatal({ err: error }, '[bootstrap:prod] Bootstrap failed')
      await mongoose.connection.close(false).catch(() => {})
      process.exit(1)
    }
  })()
}

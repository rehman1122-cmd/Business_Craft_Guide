import { AdvisorUsage } from '../models/AdvisorUsage.js'
import { Studio, Survey } from '../models/Studio.js'
import { User } from '../models/User.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { UserTask } from '../models/UserTask.js'
import { microVentures } from '../seed/microVentures.js'
import { Sector } from '../models/Sector.js'
import { Template } from '../models/Template.js'
import mongoose from 'mongoose'
import { Booking } from '../models/Booking.js'
import { Region } from '../models/Region.js'
import { regions } from '../seed/data.js'

async function migrateBookingSlotIndex() {
  let indexes = []
  try {
    indexes = await Booking.collection.indexes()
  } catch (error) {
    // A fresh database has no bookings collection yet; createIndex below creates it.
    if (error.code !== 26) throw error
  }
  const existingIndex = indexes.find((index) => index.name === 'mentor_1_slotKeys_1')
  // Drop if it doesn't have partialFilterExpression
  if (existingIndex && !existingIndex.partialFilterExpression) {
    await Booking.collection.dropIndex('mentor_1_slotKeys_1')
  }

  const legacyGlobalIndex = indexes.find(
    (index) => index.unique && Object.keys(index.key || {}).length === 1 && index.key.slotKeys === 1
  )

  if (legacyGlobalIndex) {
    await Booking.collection.dropIndex(legacyGlobalIndex.name)
  }

  await Booking.collection.createIndex(
    { mentor: 1, slotKeys: 1 },
    { unique: true, partialFilterExpression: { 'slotKeys.0': { $exists: true } }, name: 'mentor_1_slotKeys_1' }
  )
}

export async function connectDb() {
  const uri = process.env.MONGO_URI
  if (!uri) {
    throw new Error('MONGO_URI is not set')
  }
  mongoose.set('strictQuery', true)
  await mongoose.connect(uri)
  await migrateBookingSlotIndex()
  // Quota upserts and workspace ownership depend on unique indexes. On a new
  // database Mongoose may still be building them after connect() resolves.
  await Promise.all(
    [AdvisorUsage, Studio, Survey, User, UserTask, BusinessProfile, Sector, Template, Region].map((model) =>
      model.init()
    )
  )
  // A fresh production database has no region choices, which blocks registration.
  // Insert only missing reference records; never alter existing region data.
  if ((await Region.countDocuments()) === 0) {
    await Region.bulkWrite(
      regions.map((region) => ({
        updateOne: { filter: { code: region.code }, update: { $setOnInsert: region }, upsert: true },
      }))
    )
  }
  // Upgrade existing installations without reseeding or changing local price overrides.
  for (const template of microVentures) {
    const { slug, title, summary } = template
    const sector = await Sector.findOneAndUpdate(
      { slug },
      { $setOnInsert: { slug, name: title, summary } },
      { upsert: true, returnDocument: 'after', timestamps: false }
    )
    await Template.updateOne(
      { slug },
      { $setOnInsert: { ...template, sector: sector._id } },
      { upsert: true, timestamps: false }
    )
  }
  return mongoose.connection
}

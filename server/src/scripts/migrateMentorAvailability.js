import 'dotenv/config'
import mongoose from 'mongoose'
import { fileURLToPath } from 'url'
import { connectDb } from '../config/db.js'
import { MentorProfile } from '../models/MentorProfile.js'

const WEEKDAY_MAP = {
  mon: 'Monday',
  monday: 'Monday',
  tue: 'Tuesday',
  tues: 'Tuesday',
  tuesday: 'Tuesday',
  wed: 'Wednesday',
  wednesday: 'Wednesday',
  thu: 'Thursday',
  thur: 'Thursday',
  thurs: 'Thursday',
  thursday: 'Thursday',
  fri: 'Friday',
  friday: 'Friday',
  sat: 'Saturday',
  saturday: 'Saturday',
  sun: 'Sunday',
  sunday: 'Sunday',
}

/**
 * Normalizes an arbitrary weekday string to standard capitalization.
 */
export function normalizeWeekday(dayStr) {
  if (!dayStr || typeof dayStr !== 'string') return null
  const cleaned = dayStr.trim().toLowerCase()
  return WEEKDAY_MAP[cleaned] || null
}

/**
 * Parses time strings in 12h or 24h format into { hour: 0-23, minute: 0-59 }
 */
export function parseTimeString(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null
  const clean = timeStr.trim().toLowerCase()

  // 12-hour format e.g. "2:30 pm", "02:00pm", "2pm", "11am"
  const twelveHourMatch = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/)
  if (twelveHourMatch) {
    let hour = parseInt(twelveHourMatch[1], 10)
    const minute = twelveHourMatch[2] ? parseInt(twelveHourMatch[2], 10) : 0
    const period = twelveHourMatch[3]

    if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null
    if (period === 'pm' && hour !== 12) hour += 12
    if (period === 'am' && hour === 12) hour = 0

    return {
      hour,
      minute,
      formatted: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    }
  }

  // 24-hour format e.g. "14:30", "09:00", "9:00"
  const twentyFourHourMatch = clean.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  if (twentyFourHourMatch) {
    const hour = parseInt(twentyFourHourMatch[1], 10)
    const minute = parseInt(twentyFourHourMatch[2], 10)
    return {
      hour,
      minute,
      formatted: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    }
  }

  return null
}

/**
 * Parses legacy timeSlot string e.g. "14:00 - 15:00 UTC" or "2:00 PM - 3:00 PM"
 */
export function parseTimeSlotString(slotStr) {
  if (!slotStr || typeof slotStr !== 'string') return null
  const parts = slotStr.split(/\s*-\s*|\s+to\s+/i)
  if (parts.length !== 2) return null

  const startPart = parts[0].trim()
  // Clean off trailing timezone labels like "UTC" or "PKT"
  const endPart = parts[1].replace(/\b[A-Z]{3,4}\b/g, '').trim()

  const start = parseTimeString(startPart)
  const end = parseTimeString(endPart)

  if (!start || !end) return null

  return {
    startTime: start.formatted,
    endTime: end.formatted,
  }
}

/**
 * Migrates all mentor profiles to ensure structured availability
 */
export async function migrateMentorAvailability({ dryRun = false } = {}) {
  const mentors = await MentorProfile.find({})
  const stats = {
    scannedMentors: mentors.length,
    modifiedMentors: 0,
    updatedSlots: 0,
    skippedSlots: 0,
    errors: [],
  }

  for (const mentor of mentors) {
    let mentorModified = false
    const existingSlots = mentor.availability || []
    const normalizedSlots = []

    // Ensure the mentor-level timezone field is set (default Asia/Karachi)
    if (!mentor.timezone) {
      mentor.timezone = 'Asia/Karachi'
      mentorModified = true
    }

    for (let i = 0; i < existingSlots.length; i++) {
      const slot = existingSlots[i]
      const rawWeekday = slot.weekday || slot.dayOfWeek
      const canonicalWeekday = normalizeWeekday(rawWeekday)

      if (!canonicalWeekday) {
        stats.skippedSlots++
        stats.errors.push(`Mentor ${mentor._id} (${mentor.name}): Unrecognized weekday "${rawWeekday}" at index ${i}`)
        continue
      }

      let startTime = slot.startTime
      let endTime = slot.endTime

      // If either start or end time is missing, attempt parsing from legacy timeSlot
      if (!startTime || !endTime) {
        const parsed = parseTimeSlotString(slot.timeSlot)
        if (parsed) {
          startTime = parsed.startTime
          endTime = parsed.endTime
        }
      }

      // If still missing, validate existing
      const validStart = parseTimeString(startTime)
      const validEnd = parseTimeString(endTime)

      if (!validStart || !validEnd) {
        stats.skippedSlots++
        stats.errors.push(
          `Mentor ${mentor._id} (${mentor.name}): Invalid time range "${startTime} - ${endTime}" at index ${i}`
        )
        continue
      }

      const timezone = slot.timezone || 'Asia/Karachi'
      const formattedStart = validStart.formatted
      const formattedEnd = validEnd.formatted
      const legacySlot = `${formattedStart} - ${formattedEnd} ${timezone}`

      // Check if any field changed
      const needsUpdate =
        slot.weekday !== canonicalWeekday ||
        slot.startTime !== formattedStart ||
        slot.endTime !== formattedEnd ||
        slot.timezone !== timezone ||
        slot.dayOfWeek !== canonicalWeekday ||
        slot.timeSlot !== legacySlot

      if (needsUpdate) {
        mentorModified = true
        stats.updatedSlots++
      }

      normalizedSlots.push({
        weekday: canonicalWeekday,
        startTime: formattedStart,
        endTime: formattedEnd,
        timezone,
        dayOfWeek: canonicalWeekday,
        timeSlot: legacySlot,
        utcOffsetHours: slot.utcOffsetHours ?? 0,
      })
    }

    if (mentorModified) {
      stats.modifiedMentors++
      if (!dryRun) {
        mentor.availability = normalizedSlots
        await mentor.save()
      }
    }
  }

  return stats
}

// Direct CLI Execution
const isMainModule = process.argv[1] === fileURLToPath(import.meta.url)
if (isMainModule) {
  const isDryRun = process.argv.includes('--dry-run')
  console.log(`Starting mentor availability migration${isDryRun ? ' (DRY RUN)' : ''}...`)

  connectDb()
    .then(async () => {
      const stats = await migrateMentorAvailability({ dryRun: isDryRun })
      console.log('Migration completed successfully:')
      console.log(`- Mentors scanned: ${stats.scannedMentors}`)
      console.log(`- Mentors modified: ${stats.modifiedMentors}`)
      console.log(`- Availability slots updated: ${stats.updatedSlots}`)
      console.log(`- Slots skipped: ${stats.skippedSlots}`)

      if (stats.errors.length > 0) {
        console.log('- Warnings/Errors:')
        stats.errors.forEach((err) => console.log(`  * ${err}`))
      }

      await mongoose.disconnect()
      process.exit(0)
    })
    .catch((err) => {
      console.error('Migration failed:', err)
      process.exit(1)
    })
}

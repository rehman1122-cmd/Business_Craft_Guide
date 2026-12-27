import mongoose from 'mongoose'

const mentorProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    domain: { type: String, required: true },
    bio: { type: String, required: true },
    expertiseTags: [{ type: String }],
    hourlyRate: { type: Number, required: true },
    experience: { type: String, default: '5+ years' },
    location: { type: String, default: 'Remote' },
    isVerified: { type: Boolean, default: false },
    status: { type: String, enum: ['PENDING', 'VERIFIED', 'RE_REVIEW', 'REJECTED'], default: 'PENDING' },
    previousRole: { type: String, enum: ['member', 'founder', 'sme_owner', 'consultant'], default: 'founder' },
    rejectionReason: { type: String, default: '' },
    timezone: { type: String, default: 'Asia/Karachi' },
    avgRating: { type: Number, default: 0 },
    reviewsCount: { type: Number, default: 0 },
    availability: [
      {
        weekday: {
          type: String,
          enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
          required: true,
        },
        startTime: { type: String, required: true }, // "HH:mm" in local timezone
        endTime: { type: String, required: true }, // "HH:mm" in local timezone
        timezone: { type: String, default: 'Asia/Karachi' },
        // Backwards compatibility aliases
        dayOfWeek: { type: String },
        timeSlot: { type: String },
        utcOffsetHours: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true }
)

mentorProfileSchema.pre('validate', function syncAvailability() {
  if (Array.isArray(this.availability)) {
    this.availability.forEach((slot) => {
      // Normalize weekday
      if (!slot.weekday && slot.dayOfWeek) {
        slot.weekday = slot.dayOfWeek
      }
      if (!slot.dayOfWeek && slot.weekday) {
        slot.dayOfWeek = slot.weekday
      }
      // Extract startTime and endTime from string timeSlot if missing
      if ((!slot.startTime || !slot.endTime) && slot.timeSlot) {
        const match = String(slot.timeSlot).match(/^([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)/)
        if (match) {
          slot.startTime = `${match[1]}:${match[2]}`
          slot.endTime = `${match[3]}:${match[4]}`
        }
      }
      // Populate timeSlot string for display if missing
      if (!slot.timeSlot && slot.startTime && slot.endTime) {
        slot.timeSlot = `${slot.startTime} - ${slot.endTime} ${slot.timezone || 'UTC'}`
      }
    })
  }
})

export const MentorProfile = mongoose.model('MentorProfile', mentorProfileSchema)

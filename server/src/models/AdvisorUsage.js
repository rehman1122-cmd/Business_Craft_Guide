import mongoose from 'mongoose'

const advisorUsageSchema = new mongoose.Schema(
  {
    identifier: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true }, // "YYYY-MM-DD"
    isAnonymous: { type: Boolean, default: false },
    count: { type: Number, default: 0 },
  },
  { timestamps: true }
)

advisorUsageSchema.index({ identifier: 1, date: 1 }, { unique: true })

export const AdvisorUsage = mongoose.model('AdvisorUsage', advisorUsageSchema)

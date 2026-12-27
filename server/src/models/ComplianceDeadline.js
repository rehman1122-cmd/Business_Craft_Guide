import mongoose from 'mongoose'

const complianceDeadlineSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    agency: { type: String, required: true },
    dueDate: { type: String, required: true },
    daysLeft: { type: Number, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    desc: { type: String, required: true },
    applicability: { type: String, default: 'All businesses' },
    applicabilityRules: {
      industries: [{ type: String }],
      stages: [{ type: String }],
      entityTypes: [{ type: String }],
      regions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Region' }],
      requiresProfile: { type: Boolean, default: false },
    },
    sourceUrl: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    active: { type: Boolean, default: false },
    penaltyInfo: { type: String, default: '' },
    reminderDays: [{ type: Number, default: [30, 14, 3] }],
  },
  { timestamps: true }
)

export const ComplianceDeadline = mongoose.model('ComplianceDeadline', complianceDeadlineSchema)

import mongoose from 'mongoose'

const grantApplicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    grantId: { type: String, required: true },
    grantTitle: { type: String, required: true },
    sponsor: { type: String, required: true },
    requestedAmount: { type: String, required: true },
    businessName: { type: String, required: true },
    contactEmail: { type: String, required: true },
    phone: { type: String, default: '' },
    ntnNumber: { type: String, default: '' },
    pitchSummary: { type: String, required: true },
    useOfFunds: { type: String, required: true },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'],
      default: 'DRAFT',
    },
    referenceNumber: { type: String, required: true },
    officialSubmissionUrl: { type: String, default: '' },
    submissionReference: { type: String, default: '' },
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true }
)

grantApplicationSchema.index({ user: 1, createdAt: -1 })
grantApplicationSchema.index({ grantId: 1 })

export const GrantApplication = mongoose.model('GrantApplication', grantApplicationSchema)

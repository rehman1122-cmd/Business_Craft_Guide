import mongoose from 'mongoose'

const businessProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: 'Pakistan' },
    region: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', default: null },
    teamSize: { type: Number, min: 1, max: 500, default: 1 },
    industry: {
      type: String,
      required: true,
      enum: ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health', 'other'],
      default: 'saas',
    },
    stage: {
      type: String,
      required: true,
      enum: ['idea', 'mvp', 'revenue'],
      default: 'idea',
    },
    entityType: {
      type: String,
      required: true,
      enum: ['sole_prop', 'llc_smc', 'pvt_ltd'],
      default: 'pvt_ltd',
    },
    budgetRange: {
      type: String,
      required: true,
      enum: ['under500k', '500k_2m', '2m_5m', 'above5m'],
      default: '500k_2m',
    },
    primaryGoal: { type: String, trim: true, default: 'Validate and launch product' },
  },
  { timestamps: true }
)

export const BusinessProfile = mongoose.model('BusinessProfile', businessProfileSchema)

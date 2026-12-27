import mongoose from 'mongoose'

const capexSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    template: { type: mongoose.Schema.Types.ObjectId, ref: 'Template', required: true },
    region: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', required: true },
    title: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    sectorSlug: String,
    sectorName: String,
    facilitySize: { type: String, enum: ['micro', 'small', 'medium', 'large'], required: true },
    inputs: { type: mongoose.Schema.Types.Mixed, required: true },
    result: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
)

export const CapexModel = mongoose.model('CapexModel', capexSchema)

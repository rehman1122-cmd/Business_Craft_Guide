import mongoose from 'mongoose'

const outreachSchema = new mongoose.Schema(
  {
    region: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', required: true },
    consultant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    cluster: { type: mongoose.Schema.Types.ObjectId, ref: 'Cluster' },
    serviceType: {
      type: String,
      enum: ['workshop', 'advisory', 'feasibility_clinic', 'training', 'cluster_visit'],
      required: true,
    },
    title: { type: String, required: true },
    venue: { type: String, trim: true, default: '' },
    attendeeCap: { type: Number, default: 50, min: 1 },
    smeCount: { type: Number, required: true, min: 1 },
    womenLedCount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
)

export const Outreach = mongoose.model('Outreach', outreachSchema)

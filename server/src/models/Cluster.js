import mongoose from 'mongoose'

const clusterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    region: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', required: true },
    sector: { type: mongoose.Schema.Types.ObjectId, ref: 'Sector', required: true },
    smeCount: { type: Number, required: true },
    formalizationRate: { type: Number, required: true },
    description: { type: String, required: true },
  },
  { timestamps: true }
)

export const Cluster = mongoose.model('Cluster', clusterSchema)

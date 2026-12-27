import mongoose from 'mongoose'

const sectorSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    summary: { type: String, required: true },
  },
  { timestamps: true }
)

export const Sector = mongoose.model('Sector', sectorSchema)

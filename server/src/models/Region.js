import mongoose from 'mongoose'

const regionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    province: { type: String, required: true },
    code: { type: String, required: true, unique: true },
  },
  { timestamps: true }
)

export const Region = mongoose.model('Region', regionSchema)

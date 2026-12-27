import mongoose from 'mongoose'

const metaSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    seededAt: Date,
    note: String,
  },
  { timestamps: true }
)

export const Meta = mongoose.model('Meta', metaSchema)

import mongoose from 'mongoose'
const { Schema } = mongoose
const user = { type: Schema.Types.ObjectId, ref: 'User', required: true }
const studioSchema = new Schema(
  {
    owner: { ...user, unique: true },
    members: [{ user, name: String, role: { type: String, enum: ['viewer', 'editor'] } }],
    invite: { digest: String, role: String, expires: Date },
    entries: [{ data: { type: Schema.Types.Mixed, required: true }, updatedBy: String, updatedAt: Date }],
  },
  { timestamps: true, optimisticConcurrency: true }
)
studioSchema.index({ 'members.user': 1 })
studioSchema.index({ 'invite.digest': 1 }, { sparse: true })
export const Studio = mongoose.model('Studio', studioSchema)

const surveySchema = new Schema(
  {
    owner: { ...user, index: true },
    token: { type: String, unique: true, required: true },
    title: String,
    questions: [String],
    price: Number,
    open: { type: Boolean, default: true },
    responses: [{ intent: String, price: Number, answers: [String], date: Date }],
  },
  { timestamps: true }
)
export const Survey = mongoose.model('Survey', surveySchema)

const reminderSchema = new Schema(
  {
    owner: { ...user, index: true },
    phone: String,
    subject: String,
    due: Date,
    consentedAt: Date,
    state: { type: String, enum: ['scheduled', 'processing', 'sent', 'failed'], default: 'scheduled' },
  },
  { timestamps: true }
)
reminderSchema.index({ state: 1, due: 1 })
export const Reminder = mongoose.model('Reminder', reminderSchema)

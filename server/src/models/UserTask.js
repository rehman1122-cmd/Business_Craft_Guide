import mongoose from 'mongoose'

const userTaskSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    masterTaskId: { type: String, required: true },
    stageNumber: { type: Number, required: true, min: 1, max: 4 },
    stageName: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    tooltip: { type: String, default: '' },
    isMandatory: { type: Boolean, default: true },
    prerequisites: [{ type: String }],
    sprintQuestions: [
      {
        id: { type: String },
        question: { type: String },
        placeholder: { type: String },
      },
    ],
    sprintAnswers: { type: Map, of: String, default: {} },
    status: {
      type: String,
      enum: ['LOCKED', 'ACTIVE', 'COMPLETED'],
      default: 'LOCKED',
    },
    order: { type: Number, default: 0 },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
)

userTaskSchema.index({ user: 1, masterTaskId: 1 }, { unique: true })
userTaskSchema.index({ user: 1, stageNumber: 1 })

export const UserTask = mongoose.model('UserTask', userTaskSchema)

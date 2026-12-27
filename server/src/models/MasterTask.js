import mongoose from 'mongoose'

const masterTaskSchema = new mongoose.Schema(
  {
    taskId: { type: String, required: true, unique: true },
    stageNumber: { type: Number, required: true, min: 1, max: 4 },
    stageName: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    tooltip: { type: String, default: '' },
    isMandatory: { type: Boolean, default: true },
    prerequisites: [{ type: String }],
    filterTags: {
      stages: [{ type: String }],
      industries: [{ type: String }],
      entityTypes: [{ type: String }],
      budgetTiers: [{ type: String }],
      countries: [{ type: String }],
      teamSizeMin: { type: Number, default: null },
      teamSizeMax: { type: Number, default: null },
      requiresPhysicalLocation: { type: Boolean, default: false },
    },
    sprintQuestions: [
      {
        id: { type: String, required: true },
        question: { type: String, required: true },
        placeholder: { type: String, default: '' },
      },
    ],
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
)

export const MasterTask = mongoose.model('MasterTask', masterTaskSchema)

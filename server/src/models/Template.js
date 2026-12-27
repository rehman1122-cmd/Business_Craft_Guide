import mongoose from 'mongoose'

const lineItemSchema = new mongoose.Schema(
  {
    key: String,
    category: { type: String, enum: ['equipment', 'civil', 'furniture', 'preoperating', 'vehicle'] },
    name: String,
    unitCost: Number,
    baseQty: Number,
    minQty: { type: Number, default: 0 },
    unit: String,
    scalable: { type: Boolean, default: true },
  },
  { _id: false }
)

const templateSchema = new mongoose.Schema(
  {
    sector: { type: mongoose.Schema.Types.ObjectId, ref: 'Sector', required: true },
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    summary: { type: String, required: true },
    unitLabel: { type: String, required: true },
    capacityMode: { type: String, enum: ['fixed', 'perEmployee'], default: 'fixed' },
    monthlyCapacity: { type: Number, required: true },
    pricePerUnit: { type: Number, required: true },
    cogsRatio: { type: Number, required: true },
    utilityBase: { type: Number, required: true },
    rentBase: { type: Number, required: true },
    inventoryDays: { type: Number, required: true },
    minRoi: { type: Number, required: true },
    employeesBase: { type: Number, required: true },
    avgSalary: { type: Number, required: true },
    lineItems: [lineItemSchema],
    businessModel: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
)

export const Template = mongoose.model('Template', templateSchema)

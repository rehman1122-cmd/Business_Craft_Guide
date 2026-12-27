import { Router } from 'express'
import mongoose from 'mongoose'
// Side-effect import: registers the Sector schema before populate() runs.
import '../models/Sector.js'
import { Template } from '../models/Template.js'
import { operatingExpenses, directCostNotes } from '../utils/operatingExpenses.js'
import { calculateCapex, SIZE_MULTIPLIER } from '../utils/capex.js'
import { BUSINESS_LEVEL_PROFILES, buildLevelBenchmarks, getBusinessModelForTemplate } from '../utils/businessModels.js'

const router = Router()

function serializeTemplate(template) {
  return {
    id: template._id,
    slug: template.slug,
    title: template.title,
    summary: template.summary,
    unitLabel: template.unitLabel,
    capacityMode: template.capacityMode,
    monthlyCapacity: template.monthlyCapacity,
    pricePerUnit: template.pricePerUnit,
    cogsRatio: template.cogsRatio,
    directCostNote: directCostNotes[template.slug],
    utilityBase: template.utilityBase,
    rentBase: template.rentBase,
    inventoryDays: template.inventoryDays,
    minRoi: template.minRoi,
    employeesBase: template.employeesBase,
    avgSalary: template.avgSalary,
    lineItems: template.lineItems,
    expensePlans: Object.fromEntries(
      Object.entries(SIZE_MULTIPLIER).map(([size, scale]) => [size, operatingExpenses(template.slug, scale)])
    ),
    businessModel: template.businessModel || getBusinessModelForTemplate(template.slug),
    levelBenchmarks: buildLevelBenchmarks(template, calculateCapex),
    sector: template.sector
      ? {
          id: template.sector._id,
          slug: template.sector.slug,
          name: template.sector.name,
          summary: template.sector.summary,
        }
      : null,
  }
}

router.get('/', async (req, res, next) => {
  try {
    const templates = await Template.find().populate('sector').sort({ title: 1 }).lean()
    res.json({
      businessLevels: BUSINESS_LEVEL_PROFILES,
      templates: templates.map(serializeTemplate),
    })
  } catch (error) {
    next(error)
  }
})

router.get('/:id', async (req, res, next) => {
  try {
    const isId = mongoose.Types.ObjectId.isValid(req.params.id)
    const query = isId ? { _id: req.params.id } : { slug: req.params.id }
    const template = await Template.findOne(query).populate('sector').lean()
    if (!template) return res.status(404).json({ message: 'Template not found' })
    res.json({
      businessLevels: BUSINESS_LEVEL_PROFILES,
      template: serializeTemplate(template),
    })
  } catch (error) {
    next(error)
  }
})

export default router

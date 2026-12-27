import { Router } from 'express'
import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import { calculateCapex, sanitizeQuantities } from '../utils/capex.js'
import { getBusinessModelForTemplate, getLevelProfile } from '../utils/businessModels.js'
import { generateCapexReportPdf } from '../utils/pdfGenerator.js'
import { CapexModel } from '../models/CapexModel.js'
import { Region } from '../models/Region.js'
import { Template } from '../models/Template.js'
import { requireAuth, requireBusinessAccount } from '../middleware/auth.js'
import {
  validateBody,
  validateParams,
  capexPreviewSchema,
  capexCreateSchema,
  idParamSchema,
} from '../middleware/validate.js'

const router = Router()

const pdfExportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many PDF export requests. Please wait a few minutes before generating another report.' },
})

router.use(requireAuth, requireBusinessAccount)

function modelFilter(user) {
  if (user.role === 'admin') return {}
  // Consultants see models in their assigned region plus their own; without a region they see only their own.
  if (user.role === 'consultant' && user.region) return { $or: [{ region: user.region }, { user: user._id }] }
  return { user: user._id }
}

async function buildResult(body) {
  if (!body.templateId || !mongoose.Types.ObjectId.isValid(body.templateId)) {
    const error = new Error('Choose a valid feasibility template')
    error.status = 400
    throw error
  }
  const template = await Template.findById(body.templateId)
  if (!template) {
    const error = new Error('Choose a feasibility template')
    error.status = 404
    throw error
  }
  const quantities = sanitizeQuantities(template, body.quantities)
  if (Object.keys(quantities).length !== Object.keys(body.quantities ?? {}).length) {
    const error = new Error('Check equipment quantities against the selected template.')
    error.status = 400
    throw error
  }
  const result = calculateCapex(template, { ...body, quantities })
  return { template, quantities, result }
}

router.post('/preview', validateBody(capexPreviewSchema), async (req, res, next) => {
  try {
    const { template, result } = await buildResult(req.body)
    res.json({
      template: { id: template._id, title: template.title, slug: template.slug },
      result,
    })
  } catch (error) {
    next(error)
  }
})

router.get('/', async (req, res, next) => {
  try {
    const models = await CapexModel.find(req.query.mine === 'true' ? { user: req.user._id } : modelFilter(req.user))
      .sort({ createdAt: -1 })
      .populate('region', 'name province code')
      .populate('user', 'name email role')
      .lean()
    res.json({
      models: models.map(presentModel),
    })
  } catch (error) {
    next(error)
  }
})

router.get('/:id/export-pdf', pdfExportLimiter, validateParams(idParamSchema), async (req, res, next) => {
  try {
    const model = await CapexModel.findOne({ _id: req.params.id, ...modelFilter(req.user) })
      .populate('region', 'name province code')
      .populate('user', 'name email role')
    if (!model) return res.status(404).json({ message: 'Model not found' })

    const cleanTitle = String(model.title || 'CapEx-Feasibility').replace(/[^a-zA-Z0-9_-]/g, '_')
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="${cleanTitle}_Feasibility.pdf"`)
    await generateCapexReportPdf({ model: presentModel(model), user: req.user }, res)
  } catch (error) {
    next(error)
  }
})

router.get('/:id', validateParams(idParamSchema), async (req, res, next) => {
  try {
    const model = await CapexModel.findOne({ _id: req.params.id, ...modelFilter(req.user) })
      .populate('region', 'name province code')
      .populate('user', 'name email role')
    if (!model) return res.status(404).json({ message: 'Model not found' })
    res.json({ model: presentModel(model) })
  } catch (error) {
    next(error)
  }
})

router.post('/', validateBody(capexCreateSchema), async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim()
    const region = await Region.findById(req.body.regionId)
    if (!region) return res.status(400).json({ message: 'Choose a region' })

    const { template, quantities, result } = await buildResult(req.body)
    const model = await CapexModel.create({
      user: req.user._id,
      template: template._id,
      region: region._id,
      title,
      notes: String(req.body.notes || '').slice(0, 1000),
      sectorSlug: template.slug,
      sectorName: template.title,
      facilitySize: result.facilitySize,
      inputs: {
        quantities,
        unitCosts: Object.fromEntries(result.lines.map((line) => [line.key, line.unitCost])),
        expenses: Object.fromEntries(
          result.monthly.expenses
            .filter((item) => !item.key.startsWith('custom-'))
            .map((item) => [item.key, item.amount])
        ),
        extraExpenses: req.body.extraExpenses || [],
        salesFeePercent: req.body.salesFeePercent ?? 0,
        materialPercent: req.body.materialPercent ?? template.cogsRatio * 100,
        rent: result.monthly.rent,
        utilities: result.monthly.utilities,
        employees: result.employees,
        avgSalary: result.avgSalary,
        utilization: result.utilization,
        wcMonths: result.wcMonths,
        pricePerUnit: result.pricePerUnit,
      },
      result,
    })
    await model.populate([
      { path: 'region', select: 'name province code' },
      { path: 'user', select: 'name email role' },
    ])
    res.status(201).json({ model: presentModel(model) })
  } catch (error) {
    next(error)
  }
})

router.delete('/:id', validateParams(idParamSchema), async (req, res, next) => {
  try {
    const owned = req.user.role === 'admin' ? { _id: req.params.id } : { _id: req.params.id, user: req.user._id }
    const deleted = await CapexModel.findOneAndDelete(owned)
    if (!deleted) return res.status(404).json({ message: 'Model not found or you cannot delete it' })
    res.json({ ok: true })
  } catch (error) {
    next(error)
  }
})

function presentModel(model) {
  return {
    id: model._id,
    title: model.title,
    notes: model.notes || '',
    sectorSlug: model.sectorSlug,
    sectorName: model.sectorName,
    facilitySize: model.facilitySize,
    levelProfile: model.result?.levelProfile || getLevelProfile(model.facilitySize),
    businessModel: getBusinessModelForTemplate(model.sectorSlug),
    inputs: model.inputs,
    result: model.result,
    createdAt: model.createdAt,
    region: model.region
      ? { id: model.region._id, name: model.region.name, province: model.region.province, code: model.region.code }
      : null,
    owner: model.user
      ? { id: model.user._id, name: model.user.name, email: model.user.email, role: model.user.role }
      : null,
  }
}

export default router

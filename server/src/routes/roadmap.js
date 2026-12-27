import { Router } from 'express'
import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import { requireAuth as authenticate, requireBusinessAccount, requireRole } from '../middleware/auth.js'
import {
  validateBody,
  validateParams,
  roadmapIntakeSchema,
  roadmapTaskUpdateSchema,
  masterTaskSchema,
  masterTaskUpdateSchema,
  idParamSchema,
} from '../middleware/validate.js'
import { logAuditEvent } from '../utils/auditLogger.js'
import { BusinessProfile } from '../models/BusinessProfile.js'
import { Region } from '../models/Region.js'
import { MasterTask } from '../models/MasterTask.js'
import { UserTask } from '../models/UserTask.js'
import { CapexModel } from '../models/CapexModel.js'
import { ComplianceDeadline } from '../models/ComplianceDeadline.js'
import { GrantApplication } from '../models/GrantApplication.js'
import { computeDynamicDaysLeft } from '../utils/complianceDates.js'
import { generateBusinessPlanPdf, formatDomainLabel } from '../utils/pdfGenerator.js'
import { detectCycleInTasks } from '../utils/dagValidator.js'
import { logger } from '../config/logger.js'

const router = Router()
const requireAuth = [authenticate, requireBusinessAccount]

const pdfExportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many PDF export requests. Please wait a few minutes before generating another plan.' },
})

/**
 * Recalculate stage gating for a user
 * Stage N+1 is unlocked if Stage N has >= 80% completion of MANDATORY tasks
 */
async function recalculateStageGating(userId) {
  const tasks = await UserTask.find({ user: userId }).sort({ stageNumber: 1, order: 1 })
  if (tasks.length === 0) return []

  const stages = [1, 2, 3, 4]
  let prevStageUnlocked = true
  let updated = false

  for (const stage of stages) {
    const stageTasks = tasks.filter((t) => t.stageNumber === stage)
    if (stageTasks.length === 0) continue

    // Stage gating is strictly based on mandatory tasks
    const mandatoryTasks = stageTasks.filter((t) => t.isMandatory !== false)
    const completedMandatory = mandatoryTasks.filter((t) => t.status === 'COMPLETED').length
    const completionRatio = mandatoryTasks.length > 0 ? completedMandatory / mandatoryTasks.length : 1

    if (stage === 1) {
      // Stage 1 is always unlocked
      for (const t of stageTasks) {
        if (t.status === 'LOCKED') {
          t.status = 'ACTIVE'
          await t.save()
          updated = true
        }
      }
      prevStageUnlocked = completionRatio >= 0.8
    } else {
      // Stage N unlocks only if previous stage has >= 80% completion of mandatory tasks
      for (const t of stageTasks) {
        if (prevStageUnlocked) {
          if (t.status === 'LOCKED') {
            t.status = 'ACTIVE'
            await t.save()
            updated = true
          }
        } else {
          if (t.status !== 'COMPLETED' && t.status !== 'LOCKED') {
            t.status = 'LOCKED'
            await t.save()
            updated = true
          }
        }
      }
      prevStageUnlocked = prevStageUnlocked && completionRatio >= 0.8
    }
  }

  return updated ? await UserTask.find({ user: userId }).sort({ stageNumber: 1, order: 1 }) : tasks
}

const ALLOWED_INDUSTRIES = ['saas', 'ecommerce', 'service', 'manufacturing', 'agri', 'health', 'other']
const ALLOWED_STAGES = ['idea', 'mvp', 'revenue']
const ALLOWED_ENTITY_TYPES = ['sole_prop', 'llc_smc', 'pvt_ltd']
const ALLOWED_BUDGETS = ['under500k', '500k_2m', '2m_5m', 'above5m']

/**
 * Normalize and validate venture profile fields shared across intake and profile updates.
 */
function parseProfilePayload(body = {}) {
  const businessName = typeof body.businessName === 'string' ? body.businessName.trim() : ''
  const industry = typeof body.industry === 'string' ? body.industry.trim().toLowerCase() : ''
  const stage = typeof body.stage === 'string' ? body.stage.trim().toLowerCase() : 'idea'
  const entityType = typeof body.entityType === 'string' ? body.entityType.trim().toLowerCase() : 'pvt_ltd'
  const budgetRange =
    typeof body.budgetRange === 'string'
      ? body.budgetRange.trim()
      : typeof body.budgetTier === 'string'
        ? body.budgetTier.trim()
        : '500k_2m'
  const primaryGoal = typeof body.primaryGoal === 'string' ? body.primaryGoal.trim() : 'Validate product and launch'
  const country = typeof body.country === 'string' ? body.country.trim() : 'Pakistan'
  const teamSize = body.teamSize === undefined ? 1 : Number(body.teamSize)

  if (
    !businessName ||
    businessName.length > 120 ||
    !ALLOWED_INDUSTRIES.includes(industry) ||
    !ALLOWED_STAGES.includes(stage) ||
    !ALLOWED_ENTITY_TYPES.includes(entityType) ||
    !ALLOWED_BUDGETS.includes(budgetRange) ||
    primaryGoal.length > 500 ||
    !country ||
    country.length > 60 ||
    !Number.isInteger(teamSize) ||
    teamSize < 1 ||
    teamSize > 500
  ) {
    return {
      error:
        'Provide a name, valid industry, stage, legal structure, budget tier, and a goal no longer than 500 characters.',
    }
  }

  return {
    data: {
      businessName,
      industry,
      stage,
      entityType,
      budgetRange,
      primaryGoal,
      country,
      teamSize,
    },
  }
}

async function matchedTasks({
  industry: cleanIndustry,
  stage: cleanStage,
  entityType: cleanEntityType,
  budgetRange: cleanBudget,
  country: cleanCountry,
  teamSize,
}) {
  // Accurate structured matching requiring compliance across stage, industry, and entity type
  const andConditions = []
  if (cleanIndustry && cleanIndustry !== 'other') {
    andConditions.push({
      $or: [
        { 'filterTags.industries': cleanIndustry },
        { 'filterTags.industries': { $size: 0 } },
        { 'filterTags.industries': { $exists: false } },
      ],
    })
  }
  const stageIndex = andConditions.length
  if (cleanStage) {
    andConditions.push({
      $or: [
        { 'filterTags.stages': cleanStage },
        { 'filterTags.stages': { $size: 0 } },
        { 'filterTags.stages': { $exists: false } },
      ],
    })
  }
  if (cleanEntityType) {
    andConditions.push({
      $or: [
        { 'filterTags.entityTypes': cleanEntityType },
        { 'filterTags.entityTypes': { $size: 0 } },
        { 'filterTags.entityTypes': { $exists: false } },
      ],
    })
  }
  andConditions.push({
    $or: [
      { 'filterTags.budgetTiers': cleanBudget },
      { 'filterTags.budgetTiers': { $size: 0 } },
      { 'filterTags.budgetTiers': { $exists: false } },
    ],
  })
  andConditions.push({
    $or: [
      { 'filterTags.countries': cleanCountry },
      { 'filterTags.countries': { $size: 0 } },
      { 'filterTags.countries': { $exists: false } },
    ],
  })
  andConditions.push({
    $or: [
      { 'filterTags.teamSizeMin': { $exists: false } },
      { 'filterTags.teamSizeMin': null },
      { 'filterTags.teamSizeMin': { $lte: teamSize } },
    ],
  })
  andConditions.push({
    $or: [
      { 'filterTags.teamSizeMax': { $exists: false } },
      { 'filterTags.teamSizeMax': null },
      { 'filterTags.teamSizeMax': { $gte: teamSize } },
    ],
  })

  const matches = await MasterTask.find({ $and: andConditions }).sort({ stageNumber: 1, order: 1 })
  const stages = new Set(matches.map((t) => t.stageNumber))
  const selected = new Map(matches.map((t) => [t.taskId, t]))
  if (stages.size < 4 || matches.some((t) => t.prerequisites?.some((id) => !selected.has(id)))) {
    // A company's current maturity must not remove prerequisite or future phases.
    const compatible = await MasterTask.find({
      $and: andConditions.filter((_, i) => !cleanStage || i !== stageIndex),
    }).sort({ stageNumber: 1, order: 1 })
    const byId = new Map(compatible.map((t) => [t.taskId, t]))
    for (const t of compatible) if (!stages.has(t.stageNumber)) selected.set(t.taskId, t)
    for (const t of selected.values()) {
      for (const id of t.prerequisites || []) if (!selected.has(id) && byId.has(id)) selected.set(id, byId.get(id))
    }
  }
  return [...selected.values()]
}

function snapshotTasks(masterTasks, userId) {
  return masterTasks.map((mt) => ({
    user: userId,
    masterTaskId: mt.taskId,
    stageNumber: mt.stageNumber,
    stageName: mt.stageName,
    title: mt.title,
    description: mt.description,
    tooltip: mt.tooltip,
    isMandatory: mt.isMandatory !== false,
    prerequisites: mt.prerequisites || [],
    sprintQuestions: mt.sprintQuestions,
    status: mt.stageNumber === 1 ? 'ACTIVE' : 'LOCKED',
    order: mt.order,
  }))
}

/* ─── GET /api/roadmap ─── */
router.get('/', requireAuth, async (req, res) => {
  try {
    const profile = await BusinessProfile.findOne({ user: req.user._id })
    let tasks = await UserTask.find({ user: req.user._id }).sort({ stageNumber: 1, order: 1 })

    if (!profile && tasks.length === 0) {
      const templates = await MasterTask.find().sort({ stageNumber: 1, order: 1 })
      if (templates.length) await UserTask.insertMany(snapshotTasks(templates, req.user._id))
    } else if (profile && new Set(tasks.map((t) => t.stageNumber)).size < 4) {
      // Repair previously incomplete roadmaps without changing existing answers or status.
      const existing = new Set(tasks.map((t) => t.masterTaskId))
      const missing = snapshotTasks(await matchedTasks(profile), req.user._id).filter(
        (t) => !existing.has(t.masterTaskId)
      )
      if (missing.length)
        await UserTask.bulkWrite(
          missing.map((t) => ({
            updateOne: {
              filter: { user: t.user, masterTaskId: t.masterTaskId },
              update: { $setOnInsert: t },
              upsert: true,
            },
          }))
        )
    }

    // Recalculate progressive disclosure locks based on mandatory tasks
    tasks = await recalculateStageGating(req.user._id)

    // Group into 4 sequential stages
    const stageMeta = [
      { id: 1, name: 'Stage 1: Validation', desc: 'Customer pain validation and willingness-to-pay verification' },
      { id: 2, name: 'Stage 2: Legal & Tax', desc: 'SECP incorporation, FBR Active NTN, and corporate governance' },
      { id: 3, name: 'Stage 3: Financial Setup', desc: 'CapEx modeling, working capital buffer, and unit economics' },
      {
        id: 4,
        name: 'Stage 4: Go-To-Market',
        desc: 'Founder-led outbound customer acquisition and data room readiness',
      },
    ]

    const stages = stageMeta.map((meta) => {
      const stageTasks = tasks.filter((t) => t.stageNumber === meta.id)
      const completed = stageTasks.filter((t) => t.status === 'COMPLETED').length
      const total = stageTasks.length
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0

      const mandatoryTasks = stageTasks.filter((t) => t.isMandatory !== false)
      const mandatoryCompleted = mandatoryTasks.filter((t) => t.status === 'COMPLETED').length
      const mandatoryProgress =
        mandatoryTasks.length > 0 ? Math.round((mandatoryCompleted / mandatoryTasks.length) * 100) : 100

      const isLocked = stageTasks.every((t) => t.status === 'LOCKED')

      return {
        id: meta.id,
        title: meta.name,
        desc: meta.desc,
        progress,
        mandatoryTotal: mandatoryTasks.length,
        mandatoryCompleted,
        mandatoryProgress,
        locked: isLocked,
        tasks: stageTasks.map((t) => ({
          id: t._id,
          masterTaskId: t.masterTaskId,
          title: t.title,
          desc: t.description,
          tooltip: t.tooltip,
          isMandatory: t.isMandatory !== false,
          prerequisites: t.prerequisites || [],
          status: t.status,
          done: t.status === 'COMPLETED',
          sprintQuestions: t.sprintQuestions,
          sprintAnswers: t.sprintAnswers || {},
        })),
      }
    })

    const overallCompleted = tasks.filter((t) => t.status === 'COMPLETED').length
    const overallProgress = tasks.length > 0 ? Math.round((overallCompleted / tasks.length) * 100) : 0

    return res.json({
      profile,
      stages,
      overallProgress,
      totalTasks: tasks.length,
      completedTasks: overallCompleted,
    })
  } catch (err) {
    logger.error({ err }, '[roadmap] Get error')
    return res.status(500).json({ message: 'Failed to load dynamic roadmap' })
  }
})

/* ─── POST /api/roadmap/intake ─── */
router.post('/intake', requireAuth, validateBody(roadmapIntakeSchema), async (req, res) => {
  let profile = null
  try {
    const parsed = parseProfilePayload(req.body)
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error })
    }

    const {
      businessName: cleanBusinessName,
      industry: cleanIndustry,
      stage: cleanStage,
      entityType: cleanEntityType,
      budgetRange: cleanBudget,
      primaryGoal: cleanGoal,
      country: cleanCountry,
      teamSize,
    } = parsed.data
    if (req.body.regionId && !(await Region.exists({ _id: req.body.regionId })))
      return res.status(400).json({ message: 'Select an available region.' })
    const confirmReset = req.body.confirmReset === true

    // Protection against accidental progress loss
    const existingTasks = await UserTask.find({ user: req.user._id })
    const completedCount = existingTasks.filter((t) => t.status === 'COMPLETED').length

    if (completedCount > 0 && !confirmReset) {
      return res.status(409).json({
        requiresConfirmation: true,
        completedCount,
        message: `You currently have ${completedCount} completed roadmap tasks. Re-submitting the intake form will reset your progress. Provide confirmReset: true to proceed.`,
      })
    }

    profile = await BusinessProfile.findOneAndUpdate(
      { user: req.user._id },
      {
        businessName: cleanBusinessName,
        industry: cleanIndustry,
        stage: cleanStage,
        entityType: cleanEntityType,
        budgetRange: cleanBudget,
        primaryGoal: cleanGoal,
        country: cleanCountry,
        teamSize,
        region: req.body.regionId || req.user.region || null,
      },
      { upsert: true, returnDocument: 'after' }
    )

    const newUserTasks = snapshotTasks(await matchedTasks(parsed.data), req.user._id)
    // Use bulkWrite with upsert to prevent data loss on transient error and handle React StrictMode concurrency
    // Task text and sprint questions are snapshotted into UserTask on creation and not overwritten by subsequent admin edits
    const bulkOps = newUserTasks.map((t) => {
      if (confirmReset) {
        return {
          updateOne: {
            filter: { user: req.user._id, masterTaskId: t.masterTaskId },
            update: {
              $set: {
                stageNumber: t.stageNumber,
                stageName: t.stageName,
                order: t.order,
                title: t.title,
                description: t.description,
                tooltip: t.tooltip,
                isMandatory: t.isMandatory,
                prerequisites: t.prerequisites,
                sprintQuestions: t.sprintQuestions,
                status: t.status,
                sprintAnswers: {},
                completedAt: null,
              },
            },
            upsert: true,
          },
        }
      }

      return {
        updateOne: {
          filter: { user: req.user._id, masterTaskId: t.masterTaskId },
          update: {
            $set: {
              stageNumber: t.stageNumber,
              stageName: t.stageName,
              order: t.order,
            },
            $setOnInsert: {
              title: t.title,
              description: t.description,
              tooltip: t.tooltip,
              isMandatory: t.isMandatory,
              prerequisites: t.prerequisites,
              sprintQuestions: t.sprintQuestions,
              status: t.status,
              sprintAnswers: {},
            },
          },
          upsert: true,
        },
      }
    })

    await UserTask.bulkWrite(bulkOps)

    // Remove obsolete tasks no longer present in the customized roadmap
    const activeTaskIds = newUserTasks.map((t) => t.masterTaskId)
    await UserTask.deleteMany({ user: req.user._id, masterTaskId: { $nin: activeTaskIds } })

    if (profile) {
      await logAuditEvent({
        action: 'ROADMAP_GENERATED',
        targetType: 'BusinessProfile',
        targetId: profile._id,
        req,
        metadata: {
          businessName: profile.businessName,
          industry: profile.industry,
          stage: profile.stage,
        },
      })
    }

    return res.json({
      success: true,
      message: 'Customized roadmap initialized successfully',
      profile,
    })
  } catch (err) {
    if (err.code === 11000) {
      // Gracefully absorb React StrictMode concurrent race condition
      return res.json({
        success: true,
        message: 'Customized roadmap initialized successfully',
        profile,
      })
    }
    logger.error({ err }, '[roadmap] Intake error')
    return res.status(500).json({ message: 'Failed to initialize intake roadmap' })
  }
})

/* ─── PUT /api/roadmap/profile (Edit venture profile without resetting task progress) ─── */
router.put('/profile', requireAuth, validateBody(roadmapIntakeSchema), async (req, res) => {
  try {
    const parsed = parseProfilePayload(req.body)
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error })
    }

    if (req.body.regionId && !(await Region.exists({ _id: req.body.regionId })))
      return res.status(400).json({ message: 'Select an available region.' })
    // Editing unrelated profile fields must preserve the venture's chosen city.
    const updateDoc = {
      ...parsed.data,
      ...(req.body.regionId ? { region: req.body.regionId } : {}),
    }

    const profile = await BusinessProfile.findOneAndUpdate({ user: req.user._id }, updateDoc, {
      returnDocument: 'after',
    })
    if (!profile) {
      return res.status(404).json({ message: 'No venture profile found. Complete the intake wizard first.' })
    }

    await logAuditEvent({
      action: 'VENTURE_PROFILE_UPDATED',
      targetType: 'BusinessProfile',
      targetId: profile._id,
      req,
      metadata: {
        businessName: profile.businessName,
        industry: profile.industry,
        stage: profile.stage,
        entityType: profile.entityType,
        budgetRange: profile.budgetRange,
      },
    })

    return res.json({
      success: true,
      message: 'Venture profile updated successfully',
      profile,
    })
  } catch (err) {
    logger.error({ err }, '[roadmap] Profile update error')
    return res.status(500).json({ message: 'Failed to update venture profile' })
  }
})

/* ─── DELETE /api/roadmap/profile ─── */
router.delete('/profile', requireAuth, async (req, res) => {
  try {
    const deletedProfile = await BusinessProfile.findOneAndDelete({ user: req.user._id })
    if (!deletedProfile) {
      return res.status(404).json({ message: 'No venture profile found to delete' })
    }

    const deletedTasks = await UserTask.deleteMany({ user: req.user._id })

    await logAuditEvent({
      action: 'VENTURE_PROFILE_DELETED',
      targetType: 'BusinessProfile',
      targetId: deletedProfile._id,
      req,
      metadata: {
        businessName: deletedProfile.businessName,
        removedTasks: deletedTasks?.deletedCount || 0,
      },
    })

    return res.json({
      success: true,
      message: 'Venture profile deleted successfully',
      removedTasks: deletedTasks?.deletedCount || 0,
    })
  } catch (err) {
    logger.error({ err }, '[roadmap] Profile delete error')
    return res.status(500).json({ message: 'Failed to delete venture profile' })
  }
})

/* ─── PUT /api/roadmap/tasks/:id (With Stage Gating Enforcement) ─── */
router.put(
  '/tasks/:id',
  requireAuth,
  validateParams(idParamSchema),
  validateBody(roadmapTaskUpdateSchema),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid task ID format' })
      }

      const { status, sprintAnswers } = req.body
      const task = await UserTask.findOne({ _id: req.params.id, user: req.user._id })

      if (!task) {
        return res.status(404).json({ message: 'Task not found' })
      }

      const hasValidAnswers =
        sprintAnswers &&
        typeof sprintAnswers === 'object' &&
        !Array.isArray(sprintAnswers) &&
        Object.values(sprintAnswers).some((v) => typeof v === 'string' && v.trim().length > 0)

      const isAttemptingProgress = (status && status !== 'LOCKED') || hasValidAnswers

      // Stage Gating Bypass Protection: Cannot activate or complete a task in a locked stage (including Stage 1 locked tasks)
      if (task.status === 'LOCKED' && isAttemptingProgress) {
        if (task.stageNumber === 1) {
          return res.status(403).json({
            message: 'Stage 1 task is locked. Complete its prerequisites before updating this task.',
          })
        }
        const allTasks = await UserTask.find({ user: req.user._id })
        if (task.stageNumber > 1) {
          const priorStageTasks = allTasks.filter((t) => t.stageNumber === task.stageNumber - 1)
          const mandatoryTasks = priorStageTasks.filter((t) => t.isMandatory !== false)
          const completedMandatory = mandatoryTasks.filter((t) => t.status === 'COMPLETED').length
          const ratio = mandatoryTasks.length > 0 ? completedMandatory / mandatoryTasks.length : 1
          if (ratio < 0.8) {
            return res.status(403).json({
              message: `Stage gating restriction: Stage ${task.stageNumber} is locked. You must complete at least 80% of mandatory tasks in Stage ${task.stageNumber - 1} before updating this task.`,
            })
          }
        }
      }

      // Enforce prerequisites: cannot activate or complete until prerequisites are completed
      if (isAttemptingProgress && Array.isArray(task.prerequisites) && task.prerequisites.length > 0) {
        const prereqTasks = await UserTask.find({
          user: req.user._id,
          masterTaskId: { $in: task.prerequisites },
        })
        const incompletePrereqs = task.prerequisites.filter((pId) => {
          const pt = prereqTasks.find((t) => t.masterTaskId === pId)
          return !pt || pt.status !== 'COMPLETED'
        })
        if (incompletePrereqs.length > 0) {
          return res.status(403).json({
            message: `Prerequisites not completed: ${incompletePrereqs.join(', ')}. Complete them before starting or completing this task.`,
            incompletePrerequisites: incompletePrereqs,
          })
        }
      }

      if (status && !['ACTIVE', 'COMPLETED'].includes(status)) {
        return res.status(400).json({ message: 'Task status must be ACTIVE or COMPLETED' })
      }

      // Tasks with sprint questions cannot be completed without answering all questions
      if (status === 'COMPLETED') {
        const questions = task.sprintQuestions || []
        if (questions.length > 0) {
          const existingAnswers =
            task.sprintAnswers instanceof Map
              ? Object.fromEntries(task.sprintAnswers.entries())
              : task.sprintAnswers || {}
          const incomingAnswers =
            sprintAnswers && typeof sprintAnswers === 'object' && !Array.isArray(sprintAnswers) ? sprintAnswers : {}
          const merged = { ...existingAnswers, ...incomingAnswers }
          const unanswered = questions.filter((q) => {
            const val = merged[q.id]
            return typeof val !== 'string' || !val.trim()
          })
          if (unanswered.length > 0) {
            return res.status(400).json({
              message: 'All sprint questions must be answered before completing this task.',
              unansweredQuestionCount: unanswered.length,
            })
          }
        }
      }

      if (status) {
        if (status === 'ACTIVE' && task.status === 'LOCKED') {
          return res.status(403).json({ message: 'Locked tasks cannot be reopened' })
        }
        task.status = status
        if (status === 'COMPLETED') {
          task.completedAt = new Date()
        } else {
          task.completedAt = null
        }
      }

      if (sprintAnswers && typeof sprintAnswers === 'object' && !Array.isArray(sprintAnswers)) {
        const validQuestionIds = new Set((task.sprintQuestions || []).map((question) => question.id))
        const existingAnswers =
          task.sprintAnswers instanceof Map
            ? Object.fromEntries(task.sprintAnswers.entries())
            : { ...(task.sprintAnswers || {}) }

        const sanitizedIncoming = Object.fromEntries(
          Object.entries(sprintAnswers)
            .filter(([key, value]) => validQuestionIds.has(key) && typeof value === 'string' && value.trim().length > 0)
            .map(([key, value]) => [key, value.trim()])
        )

        if (status === 'ACTIVE') {
          // Allow saving partial or cleared sprint answers as a draft while keeping task ACTIVE
          const draftAnswers = { ...existingAnswers }
          for (const [key, value] of Object.entries(sprintAnswers)) {
            if (!validQuestionIds.has(key) || typeof value !== 'string') continue
            const trimmed = value.trim()
            if (trimmed) {
              draftAnswers[key] = trimmed
            } else {
              delete draftAnswers[key]
            }
          }
          task.sprintAnswers = draftAnswers
          task.status = 'ACTIVE'
          task.completedAt = null
        } else if (hasValidAnswers) {
          const allAnswered = validQuestionIds.size > 0 && [...validQuestionIds].every((key) => sanitizedIncoming[key])
          if (!allAnswered) {
            return res.status(400).json({ message: 'Answer every sprint question before completing this task' })
          }
          task.sprintAnswers = sanitizedIncoming
          task.status = 'COMPLETED'
          task.completedAt = new Date()
        } else if (!status) {
          return res.status(400).json({ message: 'Sprint answers must contain non-empty answers' })
        }
      }

      await task.save()

      if (sprintAnswers && typeof sprintAnswers === 'object' && Object.keys(sprintAnswers).length > 0) {
        await logAuditEvent({
          action: 'TASK_ANSWERS_SAVED',
          targetType: 'UserTask',
          targetId: task._id,
          req,
          metadata: {
            taskId: task.masterTaskId,
            answersCount: Object.keys(task.sprintAnswers || {}).length,
          },
        })
      }

      if (task.status === 'COMPLETED') {
        await logAuditEvent({
          action: 'TASK_COMPLETED',
          targetType: 'UserTask',
          targetId: task._id,
          req,
          metadata: {
            taskId: task.masterTaskId,
            stageNumber: task.stageNumber,
          },
        })
      }

      // Automatically recalculate progressive disclosure locks based on mandatory tasks
      await recalculateStageGating(req.user._id)

      return res.json({ success: true, task })
    } catch (err) {
      logger.error({ err }, '[roadmap] Task update error')
      return res.status(500).json({ message: 'Failed to update task' })
    }
  }
)

/* ─── Helper to compile structured business plan ─── */
async function buildBusinessPlanData(userId) {
  const profile = await BusinessProfile.findOne({ user: userId })
  const tasks = await UserTask.find({ user: userId, status: 'COMPLETED' }).sort({
    stageNumber: 1,
    order: 1,
  })

  const sprintAnswers = {}
  tasks.forEach((t) => {
    const answers =
      t.sprintAnswers instanceof Map ? Object.fromEntries(t.sprintAnswers.entries()) : { ...(t.sprintAnswers || {}) }
    if (Object.keys(answers).length > 0) {
      const questionLabels = {}
      for (const q of t.sprintQuestions || []) {
        if (q?.id && q?.question) {
          questionLabels[q.id] = q.question
        }
      }
      sprintAnswers[t.masterTaskId] = {
        taskId: t.masterTaskId,
        taskTitle: t.title,
        stage: t.stageName,
        completedAt: t.completedAt || t.updatedAt || null,
        questionLabels,
        answers,
      }
    }
  })

  const buildStageTasks = (stageNum) =>
    tasks
      .filter((t) => t.stageNumber === stageNum && sprintAnswers[t.masterTaskId])
      .map((t) => ({
        taskId: t.masterTaskId,
        taskTitle: t.title,
        completedAt: sprintAnswers[t.masterTaskId].completedAt,
        questionLabels: sprintAnswers[t.masterTaskId].questionLabels,
        answers: sprintAnswers[t.masterTaskId].answers,
      }))

  const stagesList = [
    {
      stageNumber: 1,
      title: 'Validation & Problem-Solution Fit',
      tasks: buildStageTasks(1),
    },
    {
      stageNumber: 2,
      title: 'Legal, Corporate Structuring & Tax',
      tasks: buildStageTasks(2),
    },
    {
      stageNumber: 3,
      title: 'Financial Architecture & CapEx Feasibility',
      tasks: buildStageTasks(3),
    },
    {
      stageNumber: 4,
      title: 'Go-To-Market & Traction Engine',
      tasks: buildStageTasks(4),
    },
  ]

  const executiveSummary = sprintAnswers['val-01']
    ? Object.values(sprintAnswers['val-01'].answers || {}).join('. ')
    : 'A structured, actionable enterprise blueprint combining customer validation, statutory compliance, and disciplined unit economics.'

  return {
    ventureName: profile?.businessName || 'My Venture',
    businessName: profile?.businessName || 'My Venture',
    industry: formatDomainLabel('industry', profile?.industry, 'Technology & B2B SaaS'),
    industryCode: profile?.industry || 'saas',
    stage: formatDomainLabel('stage', profile?.stage, 'Idea Stage (Validating)'),
    stageCode: profile?.stage || 'idea',
    entityType: formatDomainLabel('entity', profile?.entityType, 'SECP Private Limited (Pvt. Ltd.)'),
    entityTypeCode: profile?.entityType || 'pvt_ltd',
    budgetRange: formatDomainLabel('budget', profile?.budgetRange, 'PKR 500,000 - 2,000,000'),
    budgetRangeCode: profile?.budgetRange || '500k_2m',
    compiledAt: new Date().toISOString(),
    sprintCardsCount: Object.keys(sprintAnswers).length,
    executiveSummary,
    stages: stagesList,
    sections: {
      executiveSummary: {
        title: '1. Executive Summary & Customer Validation',
        data: sprintAnswers['val-01'] || sprintAnswers['val-02'] || null,
      },
      marketStrategy: {
        title: '2. Market White Space & Value Proposition',
        data: sprintAnswers['val-03'] || sprintAnswers['val-04'] || null,
      },
      legalCompliance: {
        title: '3. Legal Entity & Regulatory Standing',
        data: sprintAnswers['leg-01'] || sprintAnswers['leg-02'] || sprintAnswers['leg-03'] || null,
      },
      financialArchitecture: {
        title: '4. Financial Architecture & CapEx Feasibility',
        data: sprintAnswers['fin-01'] || sprintAnswers['fin-02'] || sprintAnswers['fin-03'] || null,
      },
      goToMarket: {
        title: '5. Go-To-Market & Traction Engine',
        data: sprintAnswers['gtm-01'] || sprintAnswers['gtm-02'] || sprintAnswers['gtm-03'] || null,
      },
    },
    rawSprintAnswers: sprintAnswers,
  }
}

/* ─── GET /api/roadmap/business-plan ─── */
router.get('/business-plan', requireAuth, async (req, res) => {
  try {
    const plan = await buildBusinessPlanData(req.user._id)
    return res.json({
      success: true,
      plan,
      ...plan,
    })
  } catch (err) {
    logger.error({ err }, '[roadmap] Business plan error')
    return res.status(500).json({ message: 'Failed to compile business plan' })
  }
})

/* ─── GET /api/roadmap/business-plan/export (Server-Generated PDF Blueprint) ─── */
router.get('/business-plan/export', requireAuth, pdfExportLimiter, async (req, res) => {
  try {
    const sixMonthsAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)
    const [plan, profile, tasks, capexModel, rawDeadlines, grantApplications] = await Promise.all([
      buildBusinessPlanData(req.user._id),
      BusinessProfile.findOne({ user: req.user._id }).populate('region'),
      UserTask.find({ user: req.user._id }),
      CapexModel.findOne({ user: req.user._id }).sort({ createdAt: -1 }),
      ComplianceDeadline.find({
        active: true,
        reviewedAt: { $gte: sixMonthsAgo },
        sourceUrl: /^https:\/\//i,
      })
        .lean()
        .catch(() => []),
      GrantApplication.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .lean()
        .catch(() => []),
    ])

    const complianceDeadlines = (rawDeadlines || [])
      .map((dl) => ({ ...dl, daysLeft: computeDynamicDaysLeft(dl.dueDate) }))
      .filter((dl) => dl.daysLeft !== null)
      .sort((a, b) => a.daysLeft - b.daysLeft)

    const cleanVenture = (plan.businessName || profile?.businessName || 'Business-Plan').replace(/[^a-zA-Z0-9_-]/g, '_')
    const filename = `${cleanVenture}_Plan.pdf`

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)

    await generateBusinessPlanPdf(
      { plan, profile, tasks, capexModel, user: req.user, complianceDeadlines, grantApplications },
      res
    )
  } catch (err) {
    logger.error({ err }, '[roadmap] Export PDF plan error')
    if (!res.headersSent) {
      return res.status(500).json({ message: 'Failed to generate PDF business plan' })
    }
  }
})

/* ─── ADMIN: Master Task Editor Routes ─── */

router.get('/admin/master-tasks', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const tasks = await MasterTask.find().sort({ stageNumber: 1, order: 1, createdAt: 1 })
    return res.json({ tasks })
  } catch (err) {
    logger.error({ err }, '[roadmap] Admin fetch master tasks error')
    return res.status(500).json({ message: 'Failed to fetch master tasks' })
  }
})

router.post(
  '/admin/master-tasks',
  requireAuth,
  requireRole('admin'),
  validateBody(masterTaskSchema),
  async (req, res) => {
    try {
      const {
        stageNumber,
        stageName,
        title,
        description,
        tooltip,
        isMandatory,
        order,
        sprintQuestions,
        filterTags,
        taskId,
        prerequisites,
      } = req.body
      if (!title || !description || !stageNumber) {
        return res.status(400).json({ message: 'Stage number, title, and description are required.' })
      }
      const stageNum = Number(stageNumber)
      if (![1, 2, 3, 4].includes(stageNum)) {
        return res.status(400).json({ message: 'Stage number must be between 1 and 4.' })
      }

      const defaultStageNames = {
        1: 'Validation',
        2: 'Legal & Tax',
        3: 'Financial Setup',
        4: 'Go-To-Market',
      }

      const finalTaskId =
        taskId && typeof taskId === 'string' && taskId.trim()
          ? taskId
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9-_]/g, '-')
          : `task-${stageNum}-${Date.now().toString(36)}`

      const existing = await MasterTask.findOne({ taskId: finalTaskId })
      if (existing) {
        return res.status(409).json({ message: `A task with ID "${finalTaskId}" already exists.` })
      }

      const cleanPrereqs = Array.isArray(prerequisites)
        ? prerequisites.map((p) => String(p).trim()).filter(Boolean)
        : []

      // Validate that prerequisites point to existing task IDs
      if (cleanPrereqs.length > 0) {
        const existingPrereqs = await MasterTask.find({ taskId: { $in: cleanPrereqs } }, 'taskId').lean()
        const existingSet = new Set(existingPrereqs.map((t) => t.taskId))
        const unknown = cleanPrereqs.filter((p) => !existingSet.has(p))
        if (unknown.length > 0) {
          return res.status(400).json({ message: `Prerequisites point to unknown task IDs: ${unknown.join(', ')}` })
        }
      }

      // Validate that prerequisites do not create a cycle in the task graph
      const allTasks = await MasterTask.find({}, 'taskId prerequisites').lean()
      const taskGraph = [...allTasks, { taskId: finalTaskId, prerequisites: cleanPrereqs }]
      if (detectCycleInTasks(taskGraph)) {
        return res.status(400).json({ message: 'Circular prerequisite dependency detected.' })
      }

      const formattedQuestions = Array.isArray(sprintQuestions)
        ? sprintQuestions
            .filter((q) => q && q.question && typeof q.question === 'string' && q.question.trim())
            .map((q, idx) => ({
              id:
                q.id && typeof q.id === 'string' && q.id.trim()
                  ? q.id.trim()
                  : `q_${idx + 1}_${Date.now().toString(36)}`,
              question: q.question.trim(),
              placeholder: q.placeholder ? q.placeholder.trim() : '',
            }))
        : []

      const task = await MasterTask.create({
        taskId: finalTaskId,
        stageNumber: stageNum,
        stageName:
          stageName && typeof stageName === 'string' && stageName.trim()
            ? stageName.trim()
            : defaultStageNames[stageNum],
        title: title.trim(),
        description: description.trim(),
        tooltip: tooltip ? tooltip.trim() : '',
        isMandatory: isMandatory !== false,
        prerequisites: cleanPrereqs,
        order: Number(order) || 0,
        sprintQuestions: formattedQuestions,
        // Intake matching compares machine codes (e.g. 'saas', 'idea', 'pvt_ltd', '500k_2m').
        // Empty tag lists mean "applies to every profile"; the previous default used display
        // labels that no intake could ever match, hiding newly created tasks from every roadmap.
        filterTags: filterTags || {
          stages: [],
          industries: [],
          entityTypes: [],
          budgetTiers: [],
          countries: [],
        },
      })

      await logAuditEvent({
        action: 'MASTER_TASK_CREATED',
        targetType: 'MasterTask',
        targetId: task._id,
        req,
        metadata: { taskId: task.taskId, title: task.title, stageNumber: task.stageNumber },
      })

      return res.status(201).json({ success: true, message: 'Master task created successfully.', task })
    } catch (err) {
      logger.error({ err }, '[roadmap] Admin create master task error')
      return res.status(500).json({ message: 'Failed to create master task' })
    }
  }
)

router.put(
  '/admin/master-tasks/:id',
  requireAuth,
  requireRole('admin'),
  validateBody(masterTaskUpdateSchema),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid master task ID' })
      }

      const task = await MasterTask.findById(req.params.id)
      if (!task) {
        return res.status(404).json({ message: 'Master task not found' })
      }

      const {
        stageNumber,
        stageName,
        title,
        description,
        tooltip,
        isMandatory,
        order,
        sprintQuestions,
        filterTags,
        prerequisites,
      } = req.body
      if (stageNumber !== undefined) {
        const stageNum = Number(stageNumber)
        if (![1, 2, 3, 4].includes(stageNum)) {
          return res.status(400).json({ message: 'Stage number must be between 1 and 4.' })
        }
        task.stageNumber = stageNum
      }
      if (stageName !== undefined) task.stageName = String(stageName).trim()
      if (title !== undefined) {
        if (!String(title).trim()) return res.status(400).json({ message: 'Title cannot be empty.' })
        task.title = String(title).trim()
      }
      if (description !== undefined) {
        if (!String(description).trim()) return res.status(400).json({ message: 'Description cannot be empty.' })
        task.description = String(description).trim()
      }
      if (tooltip !== undefined) task.tooltip = String(tooltip).trim()
      if (isMandatory !== undefined) task.isMandatory = Boolean(isMandatory)
      if (order !== undefined) task.order = Number(order) || 0
      if (Array.isArray(sprintQuestions)) {
        task.sprintQuestions = sprintQuestions
          .filter((q) => q && q.question && typeof q.question === 'string' && q.question.trim())
          .map((q, idx) => ({
            id:
              q.id && typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `q_${idx + 1}_${Date.now().toString(36)}`,
            question: q.question.trim(),
            placeholder: q.placeholder ? q.placeholder.trim() : '',
          }))
      }
      if (prerequisites !== undefined) {
        const cleanPrereqs = Array.isArray(prerequisites)
          ? prerequisites.map((p) => String(p).trim()).filter(Boolean)
          : []

        // Validate that prerequisites do not create a self-reference cycle
        if (cleanPrereqs.includes(task.taskId)) {
          return res.status(400).json({ message: 'Circular prerequisite dependency detected.' })
        }

        // Validate that prerequisites point to existing task IDs
        if (cleanPrereqs.length > 0) {
          const existingPrereqs = await MasterTask.find(
            { taskId: { $in: cleanPrereqs }, _id: { $ne: task._id } },
            'taskId'
          ).lean()
          const existingSet = new Set(existingPrereqs.map((t) => t.taskId))
          const unknown = cleanPrereqs.filter((p) => !existingSet.has(p))
          if (unknown.length > 0) {
            return res.status(400).json({ message: `Prerequisites point to unknown task IDs: ${unknown.join(', ')}` })
          }
        }

        const allTasks = await MasterTask.find({}, 'taskId prerequisites').lean()
        const updatedList = allTasks.map((t) =>
          t.taskId === task.taskId ? { taskId: task.taskId, prerequisites: cleanPrereqs } : t
        )
        if (detectCycleInTasks(updatedList)) {
          return res.status(400).json({ message: 'Circular prerequisite dependency detected.' })
        }
        task.prerequisites = cleanPrereqs
      }
      if (filterTags && typeof filterTags === 'object') {
        task.filterTags = { ...task.filterTags, ...filterTags }
      }

      await task.save()

      await logAuditEvent({
        action: 'MASTER_TASK_UPDATED',
        targetType: 'MasterTask',
        targetId: task._id,
        req,
        metadata: { taskId: task.taskId, title: task.title },
      })

      return res.json({ success: true, message: 'Master task updated successfully.', task })
    } catch (err) {
      logger.error({ err }, '[roadmap] Admin update master task error')
      return res.status(500).json({ message: 'Failed to update master task' })
    }
  }
)

router.delete('/admin/master-tasks/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid master task ID' })
    }
    const task = await MasterTask.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Master task not found' })
    }

    // Block delete if other tasks depend on this task as a prerequisite
    const dependents = await MasterTask.find({ prerequisites: task.taskId }).select('taskId title')
    if (dependents.length > 0) {
      const dependentIds = dependents.map((t) => t.taskId).join(', ')
      return res.status(409).json({
        message: `Cannot delete task "${task.taskId}" because other tasks depend on it as a prerequisite: ${dependentIds}. Remove the prerequisite references first.`,
      })
    }

    await MasterTask.findByIdAndDelete(task._id)

    await logAuditEvent({
      action: 'MASTER_TASK_DELETED',
      targetType: 'MasterTask',
      targetId: task._id,
      req,
      metadata: { taskId: task.taskId, title: task.title },
    })

    return res.json({ success: true, message: 'Master task deleted successfully.', taskId: task.taskId })
  } catch (err) {
    logger.error({ err }, '[roadmap] Admin delete master task error')
    return res.status(500).json({ message: 'Failed to delete master task' })
  }
})

export default router

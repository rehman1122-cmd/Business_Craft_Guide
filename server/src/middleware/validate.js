import { expenseKeys } from '../utils/operatingExpenses.js'
import { z } from 'zod'
import { replyLanguages } from '../utils/advisorLanguage.js'
import mongoose from 'mongoose'

export const TERMS_VERSION = process.env.TERMS_VERSION || '1.0'

const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId identifier format',
})

/**
 * Reusable safe number schema rejecting NaN, Infinity, and out-of-range values.
 * Accepts numeric values or parseable numeric strings.
 */
export function safeNumberSchema(min = 0, max = Number.MAX_SAFE_INTEGER, fieldName = 'Value') {
  return z.preprocess(
    (val) => {
      if (typeof val === 'string' && val.trim() !== '') {
        const num = Number(val)
        return Number.isFinite(num) ? num : NaN
      }
      return val
    },
    z
      .number({ message: `${fieldName} must be a valid number` })
      .refine((n) => Number.isFinite(n) && !Number.isNaN(n), {
        message: `${fieldName} must be a finite number`,
      })
      .refine((n) => n >= min, {
        message: `${fieldName} must be at least ${min}`,
      })
      .refine((n) => n <= max, {
        message: `${fieldName} must be at most ${max}`,
      })
  )
}

/**
 * Middleware factory for validating request bodies
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const firstError = result.error.issues?.[0]
      const pathPrefix = firstError?.path?.length ? `${firstError.path.join('.')}: ` : ''
      return res.status(400).json({
        message: firstError ? `${pathPrefix}${firstError.message}` : 'Validation failed',
        errors: result.error.flatten().fieldErrors,
      })
    }
    req.body = result.data
    next()
  }
}

/**
 * Middleware factory for validating request queries
 */
export function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query)
    if (!result.success) {
      const firstError = result.error.issues?.[0]
      const pathPrefix = firstError?.path?.length ? `${firstError.path.join('.')}: ` : ''
      return res.status(400).json({
        message: firstError ? `${pathPrefix}${firstError.message}` : 'Query validation failed',
        errors: result.error.flatten().fieldErrors,
      })
    }
    req.query = result.data
    next()
  }
}

/**
 * Middleware factory for validating route parameters
 */
export function validateParams(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.params)
    if (!result.success) {
      const firstError = result.error.issues?.[0]
      const pathPrefix = firstError?.path?.length ? `${firstError.path.join('.')}: ` : ''
      return res.status(400).json({
        message: firstError ? `${pathPrefix}${firstError.message}` : 'Parameter validation failed',
        errors: result.error.flatten().fieldErrors,
      })
    }
    req.params = result.data
    next()
  }
}

/* ──────────────────── AUTH SCHEMAS ──────────────────── */

// bcrypt only processes 72 bytes. Do not silently truncate a new password.
const newPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters for the password')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Use a password of 72 UTF-8 bytes or fewer.')

const securityCheckFields = {
  securityCheckToken: z.string().max(512).optional(),
  securityCheckAnswer: z.string().max(32).optional(),
}

export const registerSchema = z.object({
  accountType: z.enum(['member', 'founder', 'mentor']).default('founder'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: newPasswordSchema,
  regionId: objectIdSchema,
  organization: z.string().trim().max(200).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  termsAccepted: z.literal(true, {
    message: 'You must accept the terms of service to create an account',
  }),
  ...securityCheckFields,
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  ...securityCheckFields,
})

export const sendOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
})

export const confirmAdminSchema = z.object({ challengeId: z.string().uuid(), code: z.string().regex(/^[0-9]{6}$/) })

export const loginOtpSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    otp: z.string().trim().length(6, 'One-time passcode must be exactly 6 digits').optional(),
    code: z.string().trim().length(6, 'One-time passcode must be exactly 6 digits').optional(),
  })
  .transform((data) => ({
    email: data.email,
    otp: data.otp || data.code,
  }))
  .refine((data) => Boolean(data.otp && data.otp.length === 6), {
    message: 'One-time passcode must be exactly 6 digits',
    path: ['otp'],
  })

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  ...securityCheckFields,
})

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    otp: z.string().trim().length(6, 'Reset code must be exactly 6 digits').optional(),
    code: z.string().trim().length(6, 'Reset code must be exactly 6 digits').optional(),
    newPassword: newPasswordSchema,
  })
  .transform((data) => ({
    email: data.email,
    otp: data.otp || data.code,
    newPassword: data.newPassword,
  }))
  .refine((data) => Boolean(data.otp && data.otp.length === 6), {
    message: 'Reset code must be exactly 6 digits',
    path: ['otp'],
  })

export const verifyEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the six-digit verification code'),
})

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(10, 'Valid refresh token is required'),
})

/* ──────────────────── ROADMAP SCHEMAS ──────────────────── */

export const roadmapIntakeSchema = z.object({
  regionId: objectIdSchema.optional(),
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters'),
  industry: z.string().trim().min(1, 'Industry sector is required'),
  stage: z.string().trim().min(1, 'Business stage is required'),
  facilitySize: z.enum(['micro', 'small', 'medium', 'large']).optional(),
  teamSize: safeNumberSchema(1, 500, 'Team size').default(1),
  country: z.string().trim().optional().default('Pakistan'),
  entityType: z.string().trim().optional().default('pvt_ltd'),
  budgetTier: z.string().trim().optional(),
  budgetRange: z.string().trim().optional(),
  primaryGoal: z.string().trim().optional().default('Validate customer problem and launch MVP'),
  confirmReset: z.boolean().optional(),
})

export const roadmapTaskUpdateSchema = z.object({
  status: z.enum(['ACTIVE', 'COMPLETED', 'LOCKED']).optional(),
  sprintAnswers: z.record(z.string().min(1).max(128), z.string().max(10000)).optional(),
})

export const masterTaskSchema = z.object({
  taskId: z.string().trim().optional(),
  stageNumber: z.union([
    z.number().int().min(1).max(4),
    z
      .string()
      .regex(/^[1-4]$/)
      .transform(Number),
  ]),
  stageName: z.string().trim().optional(),
  title: z.string().trim().min(2, 'Task title is required'),
  description: z.string().trim().min(5, 'Task description is required'),
  tooltip: z.string().trim().optional().default(''),
  isMandatory: z.boolean().optional().default(true),
  prerequisites: z.array(z.string().trim()).optional().default([]),
  order: safeNumberSchema(0, 10000, 'Order').optional().default(0),
  sprintQuestions: z
    .array(
      z.object({
        id: z.string().optional(),
        question: z.string().trim().min(1, 'Question text cannot be empty'),
        placeholder: z.string().optional().default(''),
      })
    )
    .optional()
    .default([]),
  filterTags: z.record(z.any()).optional(),
})

export const masterTaskUpdateSchema = z
  .object({
    stageNumber: z
      .union([
        z.number().int().min(1).max(4),
        z
          .string()
          .regex(/^[1-4]$/)
          .transform(Number),
      ])
      .optional(),
    stageName: z.string().trim().optional(),
    title: z.string().trim().min(2, 'Task title cannot be empty').optional(),
    description: z.string().trim().min(5, 'Task description cannot be empty').optional(),
    tooltip: z.string().trim().optional(),
    isMandatory: z.boolean().optional(),
    prerequisites: z.array(z.string().trim()).optional(),
    order: safeNumberSchema(0, 10000, 'Order').optional(),
    sprintQuestions: z
      .array(
        z.object({
          id: z.string().optional(),
          question: z.string().trim().min(1, 'Question text cannot be empty'),
          placeholder: z.string().optional().default(''),
        })
      )
      .optional(),
    filterTags: z.record(z.any()).optional(),
  })
  .strict()

/* ──────────────────── MENTOR SCHEMAS ──────────────────── */

export const mentorBookingSchema = z.object({
  mentorId: objectIdSchema,
  scheduledStartUtc: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Valid ISO-8601 UTC date string is required',
  }),
  durationMins: safeNumberSchema(30, 60, 'Duration').refine((val) => [30, 45, 60].includes(val), {
    message: 'Duration must be 30, 45, or 60 minutes',
  }),
  notes: z.string().max(1000).optional().default(''),
  termsAccepted: z.literal(true, {
    message: 'You must accept the published session and cancellation terms',
  }),
  shareSprintBriefConsent: z.boolean().optional().default(false),
})

export const mentorOnboardSchema = z.object({
  name: z.string().trim().min(2).optional(),
  title: z.string().trim().min(2, 'Professional title is required'),
  domain: z.string().trim().min(2, 'Advisory domain is required'),
  bio: z.string().trim().min(10, 'Biography must be at least 10 characters'),
  expertiseTags: z.array(z.string()).optional().default([]),
  hourlyRate: safeNumberSchema(100, 1000000, 'Hourly rate'),
  experience: z.string().optional().default('5+ years'),
  location: z.string().optional().default('Remote'),
  availability: z.array(z.any()).optional(),
})

/* ──────────────────── COMPLIANCE SCHEMAS ──────────────────── */

export const applicabilityRulesSchema = z
  .object({
    industries: z.array(z.string().trim()).optional().default([]),
    stages: z.array(z.string().trim()).optional().default([]),
    entityTypes: z.array(z.string().trim()).optional().default([]),
    regions: z.array(objectIdSchema).optional().default([]),
    requiresProfile: z.boolean().optional().default(false),
  })
  .optional()
  .default({})

export const complianceDeadlineSchema = z
  .object({
    title: z.string().trim().min(3, 'Title is required'),
    agency: z.string().trim().min(2, 'Agency name is required'),
    dueDate: z.string().trim().min(2, 'Due date rule is required'),
    desc: z.string().trim().min(5, 'Description is required'),
    sourceUrl: z
      .string()
      .trim()
      .url('Must be a valid official HTTPS URL')
      .startsWith('https://', 'Source URL must use HTTPS protocol'),
    applicability: z.string().trim().optional().default('All businesses'),
    applicabilityRules: applicabilityRulesSchema,
    reminderDays: z.array(z.number().int().min(1).max(365)).optional().default([30, 14, 3]),
  })
  .strict()

/* ──────────────────── CAPEX SCHEMAS ──────────────────── */

export const capexPreviewSchema = z
  .object({
    templateId: objectIdSchema,
    facilitySize: z.enum(['micro', 'small', 'medium', 'large']).optional().default('small'),
    quantities: z
      .record(
        z.string(),
        z
          .union([
            z.number(),
            z
              .string()
              .trim()
              .regex(/^[0-9]+$/, 'Enter a whole number of units.')
              .transform(Number),
          ])
          .pipe(z.number().int().min(0).max(100000))
      )
      .optional(),
    unitCosts: z.record(z.string().regex(/^[\w-]{1,80}$/), z.number().int().min(0).max(100000000)).optional(),
    expenses: z.partialRecord(z.enum(expenseKeys), z.number().int().min(0).max(100000000)).optional(),
    salesFeePercent: z.number().min(0).max(100).optional(),
    extraExpenses: z
      .array(
        z
          .object({
            label: z
              .string()
              .trim()
              .min(1)
              .max(45)
              .regex(/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .,'&()/-]*$/u, 'Start the expense name with a letter or number.'),
            period: z.enum(['monthly', 'annual', 'once']),
            amount: z.number().int().min(0).max(100000000),
          })
          .strict()
      )
      .max(10)
      .optional(),
    materialPercent: z.number().min(0).max(100).optional(),
    rent: z.number().int().min(0).max(100000000).optional(),
    utilities: z.number().int().min(0).max(100000000).optional(),
    employees: safeNumberSchema(1, 500, 'Employees').optional(),
    avgSalary: safeNumberSchema(15000, 2000000, 'Average salary').optional(),
    utilization: safeNumberSchema(10, 100, 'Utilization').optional(),
    wcMonths: safeNumberSchema(1, 12, 'Working capital months').optional(),
    pricePerUnit: safeNumberSchema(1, 100000000, 'Price per unit').optional(),
  })
  .strict()

export const capexCreateSchema = capexPreviewSchema.extend({
  regionId: objectIdSchema,
  title: z.string().trim().min(3, 'Give the venture a name of at least 3 characters'),
  notes: z.string().max(1000).optional().default(''),
})

/* ──────────────────── USERS SCHEMAS ──────────────────── */

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, { message: 'Current password is required' }),
  newPassword: newPasswordSchema,
})

export const changeEmailSchema = z.object({
  newEmail: z.string().trim().toLowerCase().email({ message: 'Enter a valid email address' }),
  currentPassword: z.string().min(1, { message: 'Current password is required' }),
})

export const verifyChangeEmailSchema = z.object({
  code: z.string().trim().min(6, { message: 'Verification code must be at least 6 digits' }),
})

/** True for any IANA zone the runtime knows (Asia/Karachi, Europe/London, UTC, ...). */
function isValidTimeZone(value) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const userProfileUpdateSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    businessName: z.string().trim().min(2).optional(),
    industry: z.string().trim().optional(),
    stage: z.string().trim().optional(),
    entityType: z.string().trim().optional(),
    budgetRange: z.string().trim().optional(),
    facilitySize: z.enum(['micro', 'small', 'medium', 'large']).optional(),
    timezone: z
      .string()
      .trim()
      .refine(isValidTimeZone, { message: 'Choose a valid IANA time zone, for example Asia/Karachi' })
      .optional(),
    teamSize: safeNumberSchema(1, 500, 'Team size').optional(),
    primaryGoal: z.string().trim().max(1000).optional(),
    notificationPreferences: z
      .object({
        statutoryReminders: z.boolean().optional(),
        sessionAlerts: z.boolean().optional(),
        weeklyDigest: z.boolean().optional(),
      })
      .optional(),
  })
  .strict()

export const userRoleUpdateSchema = z.object({
  role: z.enum(['admin', 'consultant', 'sme_owner', 'founder', 'mentor', 'member'], {
    message: 'Role must be one of: admin, consultant, sme_owner, founder, mentor, member',
  }),
})

export const idParamSchema = z.object({
  id: objectIdSchema,
})

/* ──────────────────── OUTREACH SCHEMAS ──────────────────── */

export const outreachEventSchema = z
  .object({
    title: z.string().trim().min(3, 'Add a short title for the activity').max(200),
    serviceType: z.enum(['workshop', 'advisory', 'feasibility_clinic', 'training', 'cluster_visit'], {
      message: 'Invalid service type',
    }),
    regionId: objectIdSchema,
    venue: z.string().trim().max(200).optional().default(''),
    attendeeCap: safeNumberSchema(1, 10000, 'Attendee capacity').optional().default(50),
    smeCount: safeNumberSchema(1, 100000, 'SME count'),
    womenLedCount: safeNumberSchema(0, 100000, 'Women-led SME count').optional().default(0),
    date: z.string().refine((d) => !isNaN(Date.parse(d)), { message: 'Choose a valid date' }),
    notes: z.string().max(800).optional().default(''),
  })
  .strict()

/* ──────────────────── ADVISOR SCHEMAS ──────────────────── */

export const advisorChatSchema = z.object({
  language: z.enum(replyLanguages).default('Auto'),
  message: z.string().trim().min(1, 'Message is required').max(3000, 'Message too long (max 3000 characters)'),
  history: z
    .array(
      z.object({
        role: z.string().optional(),
        content: z
          .string()
          .max(20000)
          .transform((val) => val.slice(0, 1500))
          .optional(),
      })
    )
    .max(100)
    .optional()
    .default([]),
  model: z.string().trim().max(100).optional().nullable(),
  provider: z.string().trim().max(50).optional().nullable(),
  apiKey: z.string().trim().max(200).optional().nullable(),
})

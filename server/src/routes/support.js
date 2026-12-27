import crypto from 'crypto'
import mongoose from 'mongoose'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { SupportTicket } from '../models/SupportTicket.js'
import { sendEmail, renderEmailTemplate } from '../services/emailService.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { requireSecurityCheck } from '../middleware/securityCheck.js'
import { escapeHtml, escapeRegex, stripNewlines } from '../utils/escapeHtml.js'
import { logger } from '../config/logger.js'

const router = Router()

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many contact requests from this IP. Please try again after 15 minutes.' },
})

const noAngleOrNewlines = (val) => !/[<>\r\n]/.test(val || '')

const contactSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100)
    .refine(noAngleOrNewlines, { message: 'Name cannot contain <, > or newline characters' }),
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  category: z.enum(['general', 'technical', 'billing', 'mentor', 'compliance']).default('general'),
  subject: z
    .string()
    .min(3, 'Subject must be at least 3 characters')
    .max(200)
    .refine(noAngleOrNewlines, { message: 'Subject cannot contain <, > or newline characters' }),
  message: z.string().min(10, 'Message must be at least 10 characters').max(2000),
  securityCheckToken: z.string().max(512).optional(),
  securityCheckAnswer: z.string().max(32).optional(),
})

router.post(
  '/contact',
  contactLimiter,
  (req, res, next) => {
    const result = contactSchema.safeParse(req.body)
    if (!result.success) {
      const firstIssue = result.error.issues?.[0]?.message || 'Invalid form submission'
      return res.status(400).json({ message: firstIssue })
    }
    req.body = result.data
    next()
  },
  requireSecurityCheck,
  async (req, res, next) => {
    try {
      const { name, email, category, subject, message } = req.body

      const cleanName = stripNewlines(name)
      const cleanEmail = stripNewlines(email)
      const cleanSubject = stripNewlines(subject)

      const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase()
      const ticketNumber = `TICK-${Date.now().toString(36).toUpperCase()}-${randomSuffix}`

      const ticket = await SupportTicket.create({
        ticketNumber,
        name: cleanName,
        email: cleanEmail,
        category,
        subject: cleanSubject,
        message,
        status: 'OPEN',
      })

      const safeNameHtml = escapeHtml(cleanName)
      const safeSubjectHtml = escapeHtml(cleanSubject)
      const safeMessageHtml = escapeHtml(message)
      const safeCategoryHtml = escapeHtml(category)

      // Send acknowledgement email to the submitter
      try {
        await sendEmail({
          to: cleanEmail,
          type: 'ACCOUNT_NOTICE',
          subject: `Support Request Received [${ticketNumber}]`,
          html: `<p>Dear ${safeNameHtml},</p><p>We have received your support request regarding "<strong>${safeSubjectHtml}</strong>". Your ticket number is <strong>${ticketNumber}</strong>.</p><p>Our operations team will review your message and reply within 1 to 2 business days.</p>`,
          text: `Dear ${cleanName},\n\nWe have received your support request regarding "${cleanSubject}". Your ticket number is ${ticketNumber}.\n\nOur operations team will review your message and reply within 1 to 2 business days.`,
        })
      } catch (err) {
        logger.warn(`[support] Failed to dispatch sender acknowledgment email: ${err.message}`)
      }

      // Send notification email to the platform support address
      const adminEmail = process.env.SUPPORT_EMAIL || 'support@businesscraftguide.com'
      try {
        await sendEmail({
          to: adminEmail,
          type: 'ACCOUNT_NOTICE',
          subject: `[New Support Ticket] ${ticketNumber} - ${category.toUpperCase()}: ${cleanSubject}`,
          html: `<p>New support ticket submitted by ${safeNameHtml} (${escapeHtml(cleanEmail)}):</p><p><strong>Category:</strong> ${safeCategoryHtml}</p><p><strong>Subject:</strong> ${safeSubjectHtml}</p><p><strong>Message:</strong></p><blockquote>${safeMessageHtml}</blockquote>`,
          text: `New support ticket submitted by ${cleanName} (${cleanEmail}):\nCategory: ${category}\nSubject: ${cleanSubject}\n\nMessage:\n${message}`,
        })
      } catch (err) {
        logger.warn(`[support] Failed to dispatch admin support notification email: ${err.message}`)
      }

      return res.status(201).json({
        ok: true,
        ticketNumber: ticket.ticketNumber,
        message:
          'Your message has been received. Our advisory operations team will respond to your registered email address within 1 to 2 business days.',
      })
    } catch (error) {
      next(error)
    }
  }
)

/* ─── GET /api/support/tickets (Admin Only) ─── */
router.get('/tickets', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { status, category, search } = req.query
    const filter = {}

    // Only plain strings are accepted, so query objects such as status[$ne]= cannot inject operators.
    if (typeof status === 'string' && status && status !== 'ALL') {
      filter.status = status
    }
    if (typeof category === 'string' && category && category !== 'ALL') {
      filter.category = category
    }
    if (search && typeof search === 'string' && search.trim()) {
      const term = escapeRegex(search.trim().slice(0, 200))
      filter.$or = [
        { ticketNumber: { $regex: term, $options: 'i' } },
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { subject: { $regex: term, $options: 'i' } },
      ]
    }

    const tickets = await SupportTicket.find(filter).sort({ createdAt: -1 }).limit(200).lean()

    const openCount = await SupportTicket.countDocuments({ status: 'OPEN' })

    return res.json({
      tickets: tickets.map((t) => ({
        id: t._id,
        ticketNumber: t.ticketNumber,
        name: t.name,
        email: t.email,
        category: t.category,
        subject: t.subject,
        message: t.message,
        status: t.status,
        adminNotes: t.adminNotes,
        replies: t.replies || [],
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      })),
      openCount,
    })
  } catch (error) {
    next(error)
  }
})

/* ─── PATCH /api/support/tickets/:id (Admin Status & Email Reply Dispatch) ─── */
router.patch('/tickets/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid support ticket ID' })
    }

    const { status, adminNotes, replyMessage } = req.body
    const ticket = await SupportTicket.findById(req.params.id)
    if (!ticket) {
      return res.status(404).json({ message: 'Support ticket not found' })
    }

    if (status && ['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(status)) {
      ticket.status = status
    }
    if (typeof adminNotes === 'string') {
      ticket.adminNotes = adminNotes.trim()
    }

    let emailSent = false
    if (replyMessage && typeof replyMessage === 'string' && replyMessage.trim()) {
      const cleanReply = replyMessage.trim()
      if (!ticket.replies) ticket.replies = []
      ticket.replies.push({
        message: cleanReply,
        senderRole: 'admin',
        sentAt: new Date(),
      })

      // Default to RESOLVED if not explicitly specified otherwise
      if (!status) {
        ticket.status = 'RESOLVED'
      }

      const emailSubject = `Re: [${ticket.ticketNumber}] ${ticket.subject} — Business Craft Guide Support`
      const emailHtml = renderEmailTemplate({
        title: 'Support Request Update',
        subtitle: `Update regarding ticket ${ticket.ticketNumber}`,
        contentHtml: `
          <p style="margin: 0 0 16px; color: #1f2722; font-size: 15px; line-height: 1.6;">Dear <strong>${escapeHtml(ticket.name)}</strong>,</p>
          <p style="margin: 0 0 16px; color: #1f2722; font-size: 14px; line-height: 1.6;">Our operations advisory team has reviewed your inquiry (Ticket: <strong>${escapeHtml(ticket.ticketNumber)}</strong>) regarding "<strong>${escapeHtml(ticket.subject)}</strong>".</p>
          <div style="margin: 0 0 20px; padding: 16px; background-color: #f8fafc; border-left: 4px solid #1a382b; border-radius: 6px; font-size: 14px; color: #1e293b; line-height: 1.6;">
            ${escapeHtml(cleanReply).replace(/\n/g, '<br/>')}
          </div>
          <p style="margin: 0 0 10px; color: #64748b; font-size: 13px; line-height: 1.6;">Original Message:</p>
          <blockquote style="margin: 0; padding: 10px 14px; background: #f1f5f9; color: #475569; font-size: 12px; border-radius: 4px; line-height: 1.5;">
            ${escapeHtml(ticket.message).replace(/\n/g, '<br/>')}
          </blockquote>
        `,
      })

      try {
        const emailResult = await sendEmail({
          to: ticket.email,
          type: 'ACCOUNT_NOTICE',
          subject: emailSubject,
          html: emailHtml,
          text: `Dear ${ticket.name},\n\nOur operations advisory team has replied to your support ticket [${ticket.ticketNumber}]:\n\n${cleanReply}\n\nOriginal Inquiry:\n${ticket.message}`,
        })
        emailSent = Boolean(emailResult?.success)
        if (!emailSent) {
          logger.warn(
            { ticketNumber: ticket.ticketNumber, reason: emailResult?.error || 'unknown' },
            '[support] Ticket reply email could not be delivered'
          )
        }
      } catch (err) {
        logger.warn(`[support] Failed to dispatch ticket reply email: ${err.message}`)
      }
    }

    await ticket.save()

    return res.json({
      success: true,
      message: emailSent ? 'Reply dispatched to submitter and ticket updated.' : 'Ticket updated successfully.',
      ticket: {
        id: ticket._id,
        ticketNumber: ticket.ticketNumber,
        status: ticket.status,
        adminNotes: ticket.adminNotes,
        replies: ticket.replies,
        updatedAt: ticket.updatedAt,
      },
    })
  } catch (error) {
    next(error)
  }
})

export default router

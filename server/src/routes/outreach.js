import mongoose from 'mongoose'
import { Router } from 'express'
import { Outreach } from '../models/Outreach.js'
import { Region } from '../models/Region.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, outreachEventSchema } from '../middleware/validate.js'
import { logAuditEvent } from '../utils/auditLogger.js'

const router = Router()

router.use(requireAuth)

router.get('/summary', async (req, res, next) => {
  try {
    const [byProvince, byMonth, byService, totals] = await Promise.all([
      Outreach.aggregate([
        { $lookup: { from: 'regions', localField: 'region', foreignField: '_id', as: 'region' } },
        { $unwind: '$region' },
        {
          $group: {
            _id: '$region.province',
            smeCount: { $sum: '$smeCount' },
            womenLedCount: { $sum: '$womenLedCount' },
            events: { $sum: 1 },
          },
        },
        { $sort: { smeCount: -1 } },
      ]),
      Outreach.aggregate([
        {
          $group: {
            _id: { y: { $year: '$date' }, m: { $month: '$date' } },
            smeCount: { $sum: '$smeCount' },
            events: { $sum: 1 },
          },
        },
        { $sort: { '_id.y': 1, '_id.m': 1 } },
      ]),
      Outreach.aggregate([
        { $group: { _id: '$serviceType', smeCount: { $sum: '$smeCount' }, events: { $sum: 1 } } },
        { $sort: { smeCount: -1 } },
      ]),
      Outreach.aggregate([
        {
          $group: {
            _id: null,
            smeCount: { $sum: '$smeCount' },
            womenLedCount: { $sum: '$womenLedCount' },
            events: { $sum: 1 },
          },
        },
      ]),
    ])

    res.json({
      totals: totals[0] || { smeCount: 0, womenLedCount: 0, events: 0 },
      byProvince: byProvince.map((row) => ({
        province: row._id,
        smeCount: row.smeCount,
        womenLedCount: row.womenLedCount,
        events: row.events,
      })),
      byMonth: byMonth.map((row) => ({
        label: `${row._id.y}-${String(row._id.m).padStart(2, '0')}`,
        smeCount: row.smeCount,
        events: row.events,
      })),
      byService: byService.map((row) => ({
        serviceType: row._id,
        smeCount: row.smeCount,
        events: row.events,
      })),
    })
  } catch (error) {
    next(error)
  }
})

router.get('/events', requireRole('admin', 'consultant'), async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { consultant: req.user._id }
    const events = await Outreach.find(filter)
      .sort({ date: -1 })
      .limit(100)
      .populate('region', 'name province code')
      .populate('consultant', 'name')
      .lean()
    res.json({
      events: events.map((event) => ({
        id: event._id,
        title: event.title,
        venue: event.venue || '',
        attendeeCap: event.attendeeCap || 50,
        serviceType: event.serviceType,
        smeCount: event.smeCount,
        womenLedCount: event.womenLedCount,
        date: event.date,
        notes: event.notes,
        region: event.region
          ? { id: event.region._id, name: event.region.name, province: event.region.province }
          : null,
        consultant: event.consultant?.name || '',
      })),
    })
  } catch (error) {
    next(error)
  }
})

router.post(
  '/events',
  requireRole('admin', 'consultant'),
  validateBody(outreachEventSchema),
  async (req, res, next) => {
    try {
      const { title, venue, attendeeCap, serviceType, smeCount, womenLedCount, date, notes, regionId } = req.body
      const region = await Region.findById(regionId)
      if (!region) return res.status(400).json({ message: 'Choose a region' })
      if (womenLedCount > smeCount) {
        return res.status(400).json({ message: 'Women-led count cannot exceed total SMEs' })
      }

      const event = await Outreach.create({
        region: region._id,
        consultant: req.user._id,
        serviceType,
        title,
        venue: (venue || '').trim(),
        attendeeCap: Number(attendeeCap) || 50,
        smeCount,
        womenLedCount,
        date: new Date(date),
        notes: (notes || '').slice(0, 800),
      })

      await logAuditEvent({
        action: 'OUTREACH_EVENT_CREATED',
        actor: req.user._id,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        targetType: 'Outreach',
        targetId: event._id,
        metadata: { title, region: region.name, serviceType },
        req,
      })

      res.status(201).json({ id: event._id })
    } catch (error) {
      next(error)
    }
  }
)

router.put(
  '/events/:id',
  requireRole('admin', 'consultant'),
  validateBody(outreachEventSchema),
  async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid event ID' })
      }

      const event = await Outreach.findById(req.params.id)
      if (!event) return res.status(404).json({ message: 'Event not found' })

      // Non-admin consultants can only edit their own events
      if (req.user.role !== 'admin' && String(event.consultant) !== String(req.user._id)) {
        return res.status(403).json({ message: 'You do not have permission to edit this outreach event' })
      }

      const { title, venue, attendeeCap, serviceType, smeCount, womenLedCount, date, notes, regionId } = req.body
      const region = await Region.findById(regionId)
      if (!region) return res.status(400).json({ message: 'Choose a valid region' })
      if (womenLedCount > smeCount) {
        return res.status(400).json({ message: 'Women-led count cannot exceed total SMEs' })
      }

      event.title = title
      event.venue = (venue || '').trim()
      event.attendeeCap = Number(attendeeCap) || 50
      event.serviceType = serviceType
      event.smeCount = smeCount
      event.womenLedCount = womenLedCount
      event.date = new Date(date)
      event.notes = (notes || '').slice(0, 800)
      event.region = region._id

      await event.save()

      await logAuditEvent({
        action: 'OUTREACH_EVENT_UPDATED',
        actor: req.user._id,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        targetType: 'Outreach',
        targetId: event._id,
        metadata: { title, region: region.name, serviceType },
        req,
      })

      res.json({ success: true, message: 'Event updated successfully' })
    } catch (error) {
      next(error)
    }
  }
)

router.delete('/events/:id', requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid event ID' })
    }

    const event = await Outreach.findById(req.params.id)
    if (!event) return res.status(404).json({ message: 'Event not found' })

    const title = event.title
    await Outreach.findByIdAndDelete(req.params.id)

    await logAuditEvent({
      action: 'OUTREACH_EVENT_DELETED',
      actor: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'Outreach',
      targetId: req.params.id,
      metadata: { title },
      req,
    })

    res.json({ success: true, message: 'Event deleted successfully' })
  } catch (error) {
    next(error)
  }
})

export default router

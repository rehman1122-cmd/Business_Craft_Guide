import { Router } from 'express'
import { Cluster } from '../models/Cluster.js'
import { Outreach } from '../models/Outreach.js'
import { Region } from '../models/Region.js'
// Side-effect import: registers the Sector schema before Cluster.populate('sector') runs.
import '../models/Sector.js'

const router = Router()

router.get('/', async (req, res, next) => {
  try {
    const regionList = await Region.find().sort({ province: 1, name: 1 }).lean()

    const [clusters, outreach] = await Promise.all([
      Cluster.find().populate('sector').lean(),
      Outreach.aggregate([
        {
          $group: {
            _id: '$region',
            events: { $sum: 1 },
            smeCount: { $sum: '$smeCount' },
            womenLedCount: { $sum: '$womenLedCount' },
          },
        },
      ]),
    ])

    const outreachByRegion = new Map(outreach.map((row) => [String(row._id), row]))
    const reached = regionList.map((region) => outreachByRegion.get(String(region._id))?.smeCount || 0)
    const sorted = [...reached].sort((a, b) => a - b)
    const cutoff = sorted[Math.min(3, sorted.length - 1)] ?? 0

    const payload = regionList.map((region) => {
      const stats = outreachByRegion.get(String(region._id)) || { events: 0, smeCount: 0, womenLedCount: 0 }
      return {
        id: region._id,
        name: region.name,
        province: region.province,
        code: region.code,
        events: stats.events,
        smeCount: stats.smeCount,
        womenLedCount: stats.womenLedCount,
        underserved: stats.smeCount <= cutoff,
        clusters: clusters
          .filter((cluster) => String(cluster.region) === String(region._id))
          .map((cluster) => ({
            id: cluster._id,
            name: cluster.name,
            smeCount: cluster.smeCount,
            formalizationRate: cluster.formalizationRate,
            description: cluster.description,
            sectorSlug: cluster.sector?.slug,
            sector: cluster.sector?.name || '',
          })),
      }
    })

    res.json({ regions: payload })
  } catch (error) {
    next(error)
  }
})

export default router

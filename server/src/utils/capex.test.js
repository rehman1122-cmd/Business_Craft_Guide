import assert from 'node:assert/strict'
import { calculateCapex } from './capex.js'

const garments = {
  title: 'Ready-made garments unit',
  unitLabel: 'pieces',
  capacityMode: 'fixed',
  monthlyCapacity: 3500,
  pricePerUnit: 700,
  cogsRatio: 0.6,
  utilityBase: 45000,
  rentBase: 80000,
  inventoryDays: 21,
  minRoi: 0.18,
  employeesBase: 12,
  avgSalary: 32000,
  lineItems: [
    {
      key: 'sewing',
      category: 'equipment',
      name: 'Sewing',
      unitCost: 85000,
      baseQty: 8,
      unit: 'units',
      scalable: true,
    },
    { key: 'deposit', category: 'civil', name: 'Deposit', unitCost: 400000, baseQty: 1, unit: 'lump', scalable: true },
  ],
}

const result = calculateCapex(garments, { facilitySize: 'small', utilization: 70, wcMonths: 3 })

assert.equal(result.employees, 12)
assert.equal(result.monthly.revenue, Math.round(3500 * 0.7 * 700))
assert.ok(result.totalInvestment > result.fixedCapital)
assert.equal(result.viability, 'Viable')
assert.ok(result.paybackMonths > 12 && result.paybackMonths < 40)
assert.match(result.narrative, /Viable|viable/)
assert.equal(result.sensitivity.length, 3)
assert.equal(result.sensitivity[1].isBase, true)
assert.equal(result.sensitivity[1].net, result.monthly.net)
assert.ok(result.operating.breakevenUnits > 0)
assert.ok(result.insights.length >= 1)

const stalled = calculateCapex(garments, { facilitySize: 'small', utilization: 20, pricePerUnit: 400 })
assert.equal(stalled.viability, 'Not viable')

console.log('capex engine ok', {
  investment: result.totalInvestment,
  paybackMonths: Number(result.paybackMonths.toFixed(1)),
  roi: Number((result.annualRoi * 100).toFixed(1)),
})

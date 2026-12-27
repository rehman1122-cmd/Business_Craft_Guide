import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { scoreVentureReadiness } from '../../utils/readiness.js'

describe('UT-READY: venture readiness score', () => {
  it('UT-READY-01 scores an empty founder at foundation and lists the first actions', () => {
    const score = scoreVentureReadiness({})
    assert.equal(score.readinessIndex, 0)
    assert.equal(score.readinessTier, 'Foundation & Discovery')
    assert.equal(
      score.scoreBreakdown.reduce((sum, part) => sum + part.max, 0),
      100
    )
    assert.ok(score.actions.length >= 1)
    assert.equal(score.actions[0].to, '/app/roadmap')
  })

  it('UT-READY-02 reaches investment ready when profile, roadmap, viable model, and governance are in place', () => {
    const score = scoreVentureReadiness({
      hasProfile: true,
      mandatoryProgress: 100,
      modelCount: 1,
      viableCount: 1,
      grantCount: 1,
      stage2Completed: 2,
      stage2Total: 2,
      evidence: { observations: 10, positive: 5, income: 1200, expenses: 800, customers: 5 },
    })
    assert.equal(score.readinessIndex, 100)
    assert.equal(score.readinessTier, 'Investment Ready')
    assert.equal(score.actions.length, 0)
  })

  it('UT-READY-03 gives partial CapEx credit for a saved model that is not yet viable', () => {
    const score = scoreVentureReadiness({ hasProfile: true, modelCount: 1, viableCount: 0, mandatoryProgress: 40 })
    assert.equal(score.scoreBreakdown.find((part) => part.key === 'capex').score, 15)
    assert.equal(score.scoreBreakdown.find((part) => part.key === 'roadmap').score, 4)
    assert.equal(score.readinessTier, 'Foundation & Discovery')
  })
})

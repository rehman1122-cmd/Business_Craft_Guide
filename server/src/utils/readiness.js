// A planning indicator based on self-reported evidence. Scheduled payments never count as actuals.
export function scoreVentureReadiness({
  hasProfile = false,
  mandatoryProgress = 0,
  modelCount = 0,
  viableCount = 0,
  stage2Completed = 0,
  stage2Total = 0,
  evidence = {},
} = {}) {
  const { observations = 0, positive = 0, income = 0, expenses = 0, customers = 0 } = evidence
  const progress = Math.max(0, Math.min(100, Number(mandatoryProgress) || 0))
  const legal = stage2Total ? Math.floor(15 * Math.min(1, stage2Completed / stage2Total)) : 0
  const parts = [
    [
      'capex',
      'Financial feasibility',
      viableCount ? 25 : modelCount ? 15 : 0,
      25,
      'Save a viable model with realistic costs.',
      '/app/studio/discover',
    ],
    [
      'market',
      'Market validation',
      Math.min(10, observations) + Math.min(10, positive * 2),
      20,
      'Collect 10 interviews or responses, including 5 willing buyers.',
      '/app/studio/research',
    ],
    [
      'cash',
      'Cash flow',
      income && expenses ? (income >= expenses ? 20 : 12) : income || expenses ? 5 : 0,
      20,
      'Log income and expenses this month and cover costs.',
      '/app/studio/money',
    ],
    ['legal', 'Legal readiness', legal, 15, 'Complete the Legal & Tax roadmap tasks.', '/app/roadmap'],
    [
      'roadmap',
      'Operational readiness',
      hasProfile ? Math.floor(progress / 10) : 0,
      10,
      'Complete mandatory roadmap milestones.',
      '/app/roadmap',
    ],
    [
      'customers',
      'Customer acquisition',
      Math.min(10, customers * 2),
      10,
      'Record 5 new paying customers with this month’s receipts.',
      '/app/studio/money',
    ],
  ]
  const scoreBreakdown = parts.map(([key, label, score, max, hint]) => ({ key, label, score, max, hint }))
  const readinessIndex = scoreBreakdown.reduce((sum, p) => sum + p.score, 0)
  const checks = [
    ['Score of at least 75', readinessIndex >= 75, readinessIndex + '/100', '/app/studio'],
    ['Business profile', Boolean(hasProfile), hasProfile ? 'Saved' : 'Missing', '/app/roadmap'],
    ['Viable financial model', viableCount > 0, viableCount + ' viable of ' + modelCount, '/app/lab'],
    ['At least 5 interviews or survey responses', observations >= 5, String(observations), '/app/studio/research'],
    ['At least 3 willing buyers', positive >= 3, String(positive), '/app/studio/research'],
    ['At least 1 new paying customer this month', customers > 0, String(customers), '/app/studio/money'],
    [
      'Record and cover expenses this month',
      income >= expenses && expenses > 0,
      'PKR ' + income.toLocaleString('en-PK') + ' in / ' + expenses.toLocaleString('en-PK') + ' out',
      '/app/studio/money',
    ],
    [
      'Complete all Legal & Tax tasks',
      legal === 15,
      stage2Total ? stage2Completed + '/' + stage2Total : 'No tasks set up',
      '/app/roadmap',
    ],
  ].map(([label, met, detail, to]) => ({ label, met, detail, to }))
  const ready = checks.every((check) => check.met)
  const actions = parts.filter(([, , score, max]) => score < max).map(([, , , , label, to]) => ({ label, to }))
  if (!hasProfile) actions.unshift({ label: 'Set up your business profile and roadmap.', to: '/app/roadmap' })
  return {
    readinessIndex,
    readinessTier: ready ? 'Investment Ready' : readinessIndex >= 40 ? 'Active Execution' : 'Foundation & Discovery',
    scoreBreakdown,
    checks,
    actions: actions.slice(0, 4),
  }
}

// Each independent projection uses the same rules as the recorded score, without writing to the database.
export function readinessReview(input) {
  const current = scoreVentureReadiness(input)
  const evidence = input.evidence || {}
  const legalRemaining = input.stage2MandatoryRemaining || 0
  const progressAfterLegal = input.mandatoryTotal
    ? Math.round((100 * ((input.mandatoryCompleted || 0) + legalRemaining)) / input.mandatoryTotal)
    : input.mandatoryProgress
  const options = [
    [
      'Save a viable financial model',
      { modelCount: (input.modelCount || 0) + 1, viableCount: (input.viableCount || 0) + 1 },
    ],
    [
      'Collect 5 more responses, including 3 willing buyers',
      {
        evidence: {
          ...evidence,
          observations: (evidence.observations || 0) + 5,
          positive: (evidence.positive || 0) + 3,
        },
      },
    ],
    [
      'Finish all remaining Legal & Tax tasks',
      { stage2Completed: input.stage2Total || 0, mandatoryProgress: progressAfterLegal },
    ],
    ...(input.mandatoryTotal && input.hasProfile
      ? [
          [
            'Complete all mandatory milestones',
            { mandatoryProgress: 100, stage2Completed: (input.stage2Completed || 0) + legalRemaining },
          ],
        ]
      : []),
  ]
  const scenarios = options
    .map(([label, change]) => {
      const result = scoreVentureReadiness({ ...input, ...change })
      return {
        label,
        score: result.readinessIndex,
        tier: result.readinessTier,
        remaining: result.checks.filter((c) => !c.met).map((c) => c.label),
      }
    })
    .filter(
      (option) =>
        option.score > current.readinessIndex || option.remaining.length < current.checks.filter((c) => !c.met).length
    )
  return { ...current, scenarios }
}

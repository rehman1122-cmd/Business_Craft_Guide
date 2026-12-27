import { demandReport, monthlyReport, pkr, todayPK } from './finance.js'
export function fundingMatch(p) {
  const failures = []
  const min = p.tech ? 18 : 21
  if (!p.resident) failures.push('Confirm Pakistani residency, citizenship and CNIC.')
  if (p.age < min || p.age > 45) failures.push('The individual age range is ' + min + '–45.')
  if (p.tech && !p.matric) failures.push('Confirm matriculation or equivalent for IT or e-commerce.')
  if (p.government) failures.push('Government employees are excluded.')
  if (p.amount > 25000000 || p.amount <= 0)
    failures.push('Requested financing must be positive and at most PKR 25 million.')
  const tier = p.amount <= 500000 ? 1 : p.amount <= 1500000 ? 2 : p.amount <= 7500000 ? 3 : 4
  const grant = []
  if (!p.incorporated) grant.push('A Pakistani company incorporated within the last 10 years is needed.')
  if (!p.filer) grant.push('Confirm active FBR filer status.')
  if (!p.innovative) grant.push('Demonstrate innovation or a scalable model.')
  if (!p.investor) grant.push('Document a secured or advanced private investment round.')
  if (p.previous) grant.push('Prior PSF recipients are excluded.')
  return { failures, tier, grant }
}
export function evidenceText({ entries, model, summary, surveys }) {
  const month = todayPK().slice(0, 7)
  const m = monthlyReport(entries, month)
  const observations = [...entries.filter((e) => e.kind === 'interview'), ...surveys.flatMap((s) => s.responses)]
  const d = demandReport(observations, 0)
  const r = model?.result
  const low = entries.filter((e) => e.kind === 'stock' && e.quantity <= e.threshold)
  const details = [
    summary.profile?.businessName || model?.title || 'My venture',
    summary.profile?.primaryGoal,
    r
      ? `${model.title} in ${model.region?.name}. Startup cost ${pkr(r.totalInvestment)}. Projected monthly sales ${pkr(r.monthly.revenue)}, costs ${pkr(r.monthly.cogs + r.monthly.opex)}, net ${pkr(r.monthly.net)}. Break-even sales ${r.breakevenRevenue == null ? 'unreachable' : pkr(r.breakevenRevenue)}.`
      : 'No financial model selected.',
    r?.monthly?.expenses?.length
      ? 'Monthly overhead detail (included in costs) · ' +
        r.monthly.expenses
          .filter((x) => x.monthlyAmount)
          .map((x) => x.label + ' ' + pkr(x.monthlyAmount))
          .join(', ')
      : null,
    `${month} · ${m.actual.length} cash records. Income ${pkr(m.income)}, expenses ${pkr(m.expense)}, net ${pkr(m.net)}.`,
    `${d.n} survey responses and interviews across the workspace. ${d.positive} willing buyers, ${d.orders} pre-order signals. No orders verified.`,
    `${entries.filter((e) => e.kind === 'competitor').length} competitors tracked. ${low.length} stock items at reorder level. Health ${summary.readinessIndex}/100.`,
  ]
    .filter(Boolean)
    .join('\n')
  return { details, m, d, low }
}
export function documentDraft(ctx, type, form) {
  const { details } = evidenceText(ctx)
  const { model, summary } = ctx
  const name = summary.profile?.businessName || model?.title || ctx.user.organization || ctx.user.name
  const bm = model?.businessModel
  const header = [name, type + ' · ' + form.reference, todayPK()].join('\n')
  if (type === 'Business plan')
    return [
      header,
      'Objective\n' + (summary.profile?.primaryGoal || 'Test the offer with paying customers.'),
      'Customers and offer\n' +
        (bm ? [bm.valueProposition, ...bm.customerSegments].join('\n') : 'Describe your target customer and offer.'),
      'Sales channels\n' + (bm?.channels.join('\n') || 'Choose one acquisition channel to test.'),
      'Evidence and finances\n' + details,
      'Competition\n' +
        (ctx.entries
          .filter((e) => e.kind === 'competitor')
          .map((e) => e.name + ' · ' + pkr(e.price) + ' · ' + e.difference)
          .join('\n') || 'Interview customers about current alternatives.'),
      'Operations\n' + (bm?.keyActivities.join('\n') || 'Confirm delivery steps and costs.'),
      'Risks and next actions\n' + summary.actions.map((a) => '• ' + a.label).join('\n'),
      form.terms,
    ].join('\n\n')
  const line = form.item + ' · ' + form.quantity + ' × ' + pkr(form.price) + ' = ' + pkr(form.quantity * form.price)
  return [
    header,
    (type === 'Purchase order' ? 'Supplier · ' : 'Customer · ') + form.party,
    line,
    (type === 'Receipt' ? 'Amount received · ' : 'Total · ') + pkr(form.quantity * form.price),
    type === 'Quotation'
      ? 'Valid through ' + form.due
      : type === 'Receipt'
        ? 'Payment date ' + form.due
        : 'Due ' + form.due,
    form.terms,
    'Authorized by __________________',
  ].join('\n\n')
}
export function advice(ctx, language) {
  const { d, m, low } = evidenceText(ctx)
  const key = !ctx.model ? 0 : d.positive < 3 ? 1 : !m.income || !m.expense ? 2 : m.net < 0 ? 3 : low.length ? 4 : 5
  const prompts = [
    [
      'Save a model and check break-even sales before buying equipment.',
      'مشینری خریدنے سے پہلے مالی منصوبہ بنائیں اور اخراجات پورے کرنے کے لیے درکار فروخت دیکھیں۔',
      'Samaan khareedne se pehle maali mansuba banayen aur kharch poora karne ke liye darkaar farokht dekhen.',
    ],
    [
      'Test your price with more buyers. Aim for three willing customers before scaling.',
      'مزید خریداروں سے قیمت پر رائے لیں۔ توسیع سے پہلے تین خریداروں کی رضامندی حاصل کریں۔',
      'Mazeed khareedaron se qeemat par raye lein. Kaam barhane se pehle teen grahak talaash karein.',
    ],
    [
      'Record both receipts and costs this month to check cash flow.',
      'نقدی کی صورت حال جاننے کے لیے اس ماہ کی آمدن اور خرچ درج کریں۔',
      'Is mahine ki aamdani aur kharch darj karein taake naqdi ka hisaab dekh sakein.',
    ],
    [
      'Cash flow is negative. Review the largest expense and shorten collection times.',
      'خرچ آمدن سے زیادہ ہے۔ سب سے بڑا خرچ دیکھیں اور وصولی کا وقت کم کریں۔',
      'Kharch aamdani se zyada hai. Sab se bara kharch dekhein aur wasooli ka waqt kam karein.',
    ],
    [
      'Check low stock and compare supplier quotes before reordering.',
      'کم اسٹاک دیکھیں اور خریداری سے پہلے قیمتوں کا موازنہ کریں۔',
      'Kam stock dekhein aur khareedari se pehle qeematon ka muqabla karein.',
    ],
    [
      'Test repeat purchases with existing buyers. Review weekly cash and profit.',
      'موجودہ خریداروں سے دوبارہ آرڈر لیں اور ہر ہفتے نقدی اور منافع کا جائزہ لیں۔',
      'Maujooda grahakon se dobara order lein aur har haftay naqdi aur munafa dekhein.',
    ],
  ]
  return prompts[key][['English', 'Urdu', 'Roman Urdu'].indexOf(language)]
}

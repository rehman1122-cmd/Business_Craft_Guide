import { z } from 'zod'
const short = z.string().trim().min(1).max(120)
const note = z.string().trim().max(800).default('')
const amount = z.number().int().min(0).max(1e9)
const date = z.iso.date()
export function pakistanDate(now = new Date()) {
  return new Date(now.getTime() + 5 * 3600000).toISOString().slice(0, 10)
}
const past = date.refine((value) => value <= pakistanDate(), 'Choose today or an earlier date')
const entry = (kind, fields) => z.strictObject({ kind: z.literal(kind), name: short, ...fields })
export const entrySchema = z
  .discriminatedUnion('kind', [
    entry('money', {
      date: past,
      flow: z.enum(['Income', 'Expense']),
      category: short,
      amount: amount.positive(),
      monthly: z.boolean(),
      until: date.or(z.literal('')).default(''),
      customers: amount.max(1000000).default(0),
    }),
    entry('stock', {
      quantity: amount.max(1000000),
      threshold: amount.max(1000000),
      cost: amount.max(1000000),
      unit: short,
    }),
    entry('supplier', {
      city: short,
      item: short,
      unit: short,
      contact: short,
      cost: amount.positive(),
      date: past,
      source: short,
      published: z.boolean().default(false),
    }),
    entry('competitor', { price: amount, channel: short, strength: short, weakness: short, difference: short }),
    entry('interview', { date: past, price: amount, intent: z.enum(['No', 'Maybe', 'Buy', 'Pre-order']), notes: note }),
    entry('task', { assignee: short, due: date, done: z.boolean(), notes: note }),
    entry('document', { body: z.string().trim().min(1).max(16000) }),
    entry('check', { name: z.string().trim().min(1).max(400), done: z.boolean() }),
  ])
  .refine(
    (v) =>
      v.kind !== 'money' || ((!v.until || (v.monthly && v.until >= v.date)) && (v.flow === 'Income' || !v.customers)),
    'Check the recurring end date and customer count'
  )
export const surveySchema = z.strictObject({
  title: short,
  price: amount,
  questions: z.array(z.string().trim().min(1).max(200)).min(1).max(5),
})
export const responseSchema = z.strictObject({
  intent: z.enum(['No', 'Maybe', 'Buy', 'Pre-order']),
  price: amount,
  answers: z.array(z.string().trim().min(1).max(400)).min(1).max(5),
})
export const reminderSchema = z.strictObject({
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  subject: short.regex(/^[^\r\n\t]+$/),
  due: z.iso
    .datetime()
    .refine(
      (v) => Date.parse(v) > Date.now() && Date.parse(v) <= Date.now() + 366 * 86400000,
      'Choose a future time within one year'
    ),
  consent: z.literal(true),
})
export function studioEvidence(entries = [], surveys = [], today = pakistanDate()) {
  const observations = [...entries.filter((e) => e.kind === 'interview'), ...surveys.flatMap((s) => s.responses)]
  const paid = entries.filter((e) => e.kind === 'money' && e.date.startsWith(today.slice(0, 7)) && e.date <= today)
  const total = (flow) => paid.filter((e) => e.flow === flow).reduce((sum, e) => sum + e.amount, 0)
  return {
    observations: observations.length,
    positive: observations.filter((r) => ['Buy', 'Pre-order'].includes(r.intent)).length,
    income: total('Income'),
    expenses: total('Expense'),
    customers: paid.filter((e) => e.flow === 'Income').reduce((sum, e) => sum + e.customers, 0),
  }
}

import { User } from '../models/User.js'
import { Reminder } from '../models/Studio.js'
import { logger } from '../config/logger.js'
export function whatsappConfigured(env = process.env) {
  return Boolean(
    env.WHATSAPP_TOKEN &&
    /^\d+$/.test(env.WHATSAPP_PHONE_ID) &&
    /^v\d+\.\d+$/.test(env.WHATSAPP_VERSION) &&
    /^[a-z0-9_]+$/.test(env.WHATSAPP_TEMPLATE || '')
  )
}
export function permittedPhone(user, env = process.env) {
  if (!user?.phone || !whatsappConfigured(env)) return false
  return (env.WHATSAPP_RECIPIENTS || '')
    .split(',')
    .some((entry) => entry.trim() === String(user._id) + '=' + user.phone)
}
async function deliverApproved(reminder) {
  const user = await User.findById(reminder.owner).select('phone').lean()
  if (!permittedPhone(user) || user.phone !== reminder.phone) throw Error('Approval changed')
  return sendReminder(reminder)
}
export async function sendReminder(reminder, env = process.env, send = fetch) {
  if (!whatsappConfigured(env) || !reminder.consentedAt) throw Error('Messaging disabled')
  const response = await send(`https://graph.facebook.com/${env.WHATSAPP_VERSION}/${env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    signal: AbortSignal.timeout(12000),
    headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: reminder.phone.slice(1),
      type: 'template',
      template: {
        name: env.WHATSAPP_TEMPLATE,
        language: { code: env.WHATSAPP_LANGUAGE || 'en_US' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: reminder.subject }] }],
      },
    }),
  })
  if (!response.ok || !(await response.json()).messages?.[0]?.id) throw Error('Provider did not accept reminder')
}
// Only claim a scheduled reminder once, even when several server replicas poll together.
export async function dispatchReminders(deliver = deliverApproved, owner) {
  const scope = owner ? { owner } : {}
  await Reminder.updateMany(
    { ...scope, state: 'processing', updatedAt: { $lt: new Date(Date.now() - 600000) } },
    { $set: { state: 'failed' } }
  )
  for (let n = 0; n < 25; n++) {
    const reminder = await Reminder.findOneAndUpdate(
      { ...scope, state: 'scheduled', due: { $lte: new Date() }, consentedAt: { $ne: null } },
      { $set: { state: 'processing' } },
      { returnDocument: 'after', sort: { due: 1 } }
    )
    if (!reminder) break
    let state = 'sent'
    try {
      await deliver(reminder)
    } catch {
      state = 'failed'
    }
    await Reminder.updateOne({ _id: reminder._id, state: 'processing' }, { $set: { state } })
  }
}
export function startReminders() {
  if (!whatsappConfigured()) return
  const tick = () => dispatchReminders().catch(() => logger.error('Reminder queue unavailable'))
  tick()
  setInterval(tick, 60000).unref()
}

import assert from 'node:assert/strict'
import { validateBookingStatusTransition } from './bookingStatusTransition.js'

const past = new Date(Date.now() - 60_000)
const base = {
  currentStatus: 'CONFIRMED',
  nextStatus: 'COMPLETED',
  paymentStatus: 'CONFIRMED',
  scheduledStartUtc: past,
  refundStatus: 'NOT_REQUESTED',
}

assert.deepEqual(validateBookingStatusTransition(base), { allowed: true, message: '' })
assert.equal(validateBookingStatusTransition({ ...base, currentStatus: 'REQUESTED' }).allowed, false)
assert.equal(validateBookingStatusTransition({ ...base, paymentStatus: 'PENDING_PAYMENT' }).allowed, false)
assert.equal(
  validateBookingStatusTransition({ ...base, scheduledStartUtc: new Date(Date.now() + 60_000) }).allowed,
  false
)
assert.equal(validateBookingStatusTransition({ ...base, refundStatus: 'REQUESTED' }).allowed, false)
assert.equal(
  validateBookingStatusTransition({ ...base, currentStatus: 'COMPLETED', nextStatus: 'CANCELLED' }).allowed,
  false
)
assert.equal(
  validateBookingStatusTransition({ ...base, currentStatus: 'COMPLETED', nextStatus: 'CANCELLED', isAdmin: true })
    .allowed,
  true
)

console.log('booking status transitions ok')

export function validateBookingStatusTransition({
  currentStatus,
  nextStatus,
  paymentStatus,
  scheduledStartUtc,
  refundStatus,
  isAdmin = false,
  now = new Date(),
}) {
  if (!isAdmin && ['CANCELLED', 'DECLINED', 'COMPLETED'].includes(currentStatus)) {
    return { allowed: false, message: `A ${currentStatus.toLowerCase()} booking cannot be changed.` }
  }

  if (nextStatus === 'COMPLETED') {
    if (currentStatus !== 'CONFIRMED') {
      return { allowed: false, message: 'Only a confirmed session can be completed.' }
    }
    if (paymentStatus !== 'CONFIRMED' || new Date(scheduledStartUtc) > now) {
      return { allowed: false, message: 'Only a paid session whose scheduled time has passed can be completed.' }
    }
    if (!['NOT_REQUESTED', 'REJECTED'].includes(refundStatus)) {
      return { allowed: false, message: 'A session with an active refund request cannot be completed.' }
    }
  }

  return { allowed: true, message: '' }
}

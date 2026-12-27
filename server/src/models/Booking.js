import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema(
  {
    founder: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'MentorProfile', default: null },
    scheduledStartUtc: { type: Date, required: true },
    durationMins: { type: Number, default: 45 },
    paymentExpiresAt: { type: Date, default: null },
    termsAcceptedAt: { type: Date, default: null },
    termsUrl: { type: String, default: '' },
    meetingUrl: { type: String, default: '' },
    meetingHostUrl: { type: String, default: '', select: false },
    meetingId: { type: String, default: '' },
    meetingPasscode: { type: String, default: '', select: false },
    meetingProvisioningStatus: {
      type: String,
      enum: ['NOT_REQUIRED', 'PENDING', 'READY', 'FAILED'],
      default: 'NOT_REQUIRED',
    },
    slotKeys: [{ type: String }],
    paymentStatus: {
      type: String,
      enum: ['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'REFUNDED'],
      default: 'PENDING_PAYMENT',
    },
    paymentMethod: {
      type: String,
      enum: ['JAZZCASH', 'EASYPAISA', 'CARD_PAYFAST', 'MOCK_GATEWAY'],
      default: 'JAZZCASH',
    },
    paymentAmountMinor: { type: Number, min: 0, default: null },
    paymentReference: { type: String, default: '', index: true },
    transactionId: { type: String, default: '' },
    status: {
      type: String,
      enum: ['REQUESTED', 'CONFIRMED', 'COMPLETED', 'DECLINED', 'CANCELLED'],
      default: 'REQUESTED',
    },
    paidAt: { type: Date, default: null },
    amountPaid: { type: Number, required: true },
    platformFeeAmount: { type: Number, min: 0, default: 0 },
    mentorPayoutAmount: { type: Number, min: 0, default: 0 },
    refundStatus: {
      type: String,
      enum: ['NOT_REQUESTED', 'REQUESTED', 'PROCESSING', 'REFUNDED', 'REJECTED'],
      default: 'NOT_REQUESTED',
    },
    refundReason: { type: String, default: '' },
    refundReference: { type: String, default: '' },
    refundRequestedAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    payoutStatus: { type: String, enum: ['NOT_DUE', 'PENDING', 'PROCESSING', 'PAID', 'FAILED'], default: 'NOT_DUE' },
    payoutReference: { type: String, default: '' },
    paidOutAt: { type: Date, default: null },
    sprintBrief: {
      businessName: { type: String, default: '' },
      industry: { type: String, default: '' },
      stage: { type: String, default: '' },
      keyHighlights: [{ type: String }],
      sprintAnswersSummary: { type: Map, of: Object, default: {} },
    },
    shareSprintBriefConsent: { type: Boolean, default: false },
    briefEmailedAt: { type: Date, default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
)

bookingSchema.index({ mentor: 1, scheduledStartUtc: 1 })
bookingSchema.index({ founder: 1, createdAt: -1 })
// Slot reservations are exclusive per mentor, ignoring empty arrays on cancelled bookings
bookingSchema.index(
  { mentor: 1, slotKeys: 1 },
  { unique: true, partialFilterExpression: { 'slotKeys.0': { $exists: true } }, name: 'mentor_1_slotKeys_1' }
)

export const Booking = mongoose.model('Booking', bookingSchema)

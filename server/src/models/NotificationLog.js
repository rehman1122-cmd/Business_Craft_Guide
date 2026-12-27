import mongoose from 'mongoose'

const notificationLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recipientEmail: { type: String, required: true },
    type: {
      type: String,
      required: true,
    },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    htmlMessage: { type: String, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    idempotencyKey: { type: String, default: undefined },
    status: {
      type: String,
      enum: ['SENT', 'PENDING', 'FAILED', 'DELIVERED', 'DEAD_LETTER'],
      default: 'PENDING',
    },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    nextRetryAt: { type: Date, default: null },
    lastError: { type: String, default: '' },
    sentAt: { type: Date, default: null },
    seenAt: { type: Date, default: null },
  },
  { timestamps: true }
)

notificationLogSchema.index({ user: 1, createdAt: -1 })
notificationLogSchema.index({ user: 1, seenAt: 1, createdAt: -1 })
notificationLogSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true })
notificationLogSchema.index({ status: 1, nextRetryAt: 1 })
notificationLogSchema.index({
  type: 1,
  'metadata.deadlineId': 1,
  'metadata.reminderDay': 1,
  'metadata.targetDueDate': 1,
})

export const NotificationLog =
  mongoose.models.NotificationLog || mongoose.model('NotificationLog', notificationLogSchema)

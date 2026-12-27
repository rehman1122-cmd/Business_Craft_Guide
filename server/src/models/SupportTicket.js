import mongoose from 'mongoose'

const supportTicketSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    category: {
      type: String,
      enum: ['general', 'technical', 'billing', 'mentor', 'compliance'],
      default: 'general',
    },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'],
      default: 'OPEN',
      index: true,
    },
    adminNotes: { type: String, default: '', trim: true },
    replies: [
      {
        message: { type: String, required: true },
        senderRole: { type: String, default: 'admin' },
        sentAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
)

export const SupportTicket = mongoose.model('SupportTicket', supportTicketSchema)

import mongoose from 'mongoose'

const reviewSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    founder: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    founderName: { type: String, default: 'Founder' },
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'MentorProfile', required: true, index: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: ['APPROVED', 'HIDDEN', 'PENDING'], default: 'APPROVED', index: true },
  },
  { timestamps: true }
)

reviewSchema.index({ booking: 1, founder: 1 }, { unique: true })

export const Review = mongoose.model('Review', reviewSchema)

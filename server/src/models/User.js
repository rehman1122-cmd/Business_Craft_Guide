import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    googleSubject: { type: String, unique: true, sparse: true, select: false },
    password: { type: String, required: true, minlength: 8 },
    role: {
      type: String,
      enum: ['admin', 'consultant', 'sme_owner', 'founder', 'mentor', 'member'],
      default: 'founder',
    },
    region: { type: mongoose.Schema.Types.ObjectId, ref: 'Region' },
    organization: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationCode: { type: String, default: null },
    emailVerificationExpires: { type: Date, default: null },
    loginChallenge: { type: String, default: null },
    pendingGoogleSubject: { type: String, select: false },
    loginChallengeVersion: Number,
    loginCodeSentAt: Date,
    sessions: [
      {
        _id: false,
        sid: String,
        createdAt: Date,
        expiresAt: Date,
        userAgent: String,
        ip: String,
        adminVerified: Boolean,
        version: Number,
      },
    ],
    loginOtp: { type: String, default: null },
    loginOtpExpires: { type: Date, default: null },
    resetPasswordOtp: { type: String, default: null },
    resetPasswordExpires: { type: Date, default: null },
    timezone: { type: String, default: 'Asia/Karachi' },
    termsAcceptedAt: { type: Date, default: null },
    termsVersion: { type: String, default: '1.0' },
    deletionOtp: { type: String, default: null },
    deletionOtpExpires: { type: Date, default: null },
    deletionOtpAttempts: { type: Number, default: 0 },
    pendingEmail: { type: String, lowercase: true, trim: true, default: null },
    pendingEmailOtp: { type: String, default: null },
    pendingEmailExpires: { type: Date, default: null },
    pendingEmailAttempts: { type: Number, default: 0 },
    notificationPreferences: {
      statutoryReminders: { type: Boolean, default: true },
      sessionAlerts: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: false },
    },
    loginAttempts: { type: Number, default: 0 },
    loginLockedUntil: { type: Date, default: null },
    otpAttempts: { type: Number, default: 0 },
    emailOtpAttempts: { type: Number, default: 0 },
    loginOtpAttempts: { type: Number, default: 0 },
    resetAttempts: { type: Number, default: 0 },
    lastOtpSentAt: { type: Date, default: null },
    lastResetSentAt: { type: Date, default: null },
    lastDeletionOtpSentAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    lastLoginRole: { type: String, default: null },
    lastActiveAt: { type: Date, default: null, index: true },
    tokenVersion: { type: Number, default: 0 },
    revokedRefreshTokens: [
      {
        tokenHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        rotatedAt: { type: Date, default: null },
      },
    ],
  },
  { timestamps: true }
)

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 10)
})

userSchema.methods.checkPassword = function checkPassword(plain) {
  return bcrypt.compare(plain, this.password)
}

export const User = mongoose.model('User', userSchema)

export function presentUser(user) {
  const region = user.region && user.region._id ? user.region : null
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    organization: user.organization || '',
    phone: user.phone || '',
    isEmailVerified: Boolean(user.isEmailVerified),
    timezone: user.timezone || 'Asia/Karachi',
    notificationPreferences: user.notificationPreferences || {
      statutoryReminders: true,
      sessionAlerts: true,
      weeklyDigest: false,
    },
    region: region
      ? { id: region._id, name: region.name, province: region.province, code: region.code }
      : user.region || null,
  }
}

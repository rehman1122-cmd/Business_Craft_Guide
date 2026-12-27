import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'
import { User } from '../models/User.js'

const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || '15m'
const REFRESH_TOKEN_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || '7d'

function getRefreshSecret() {
  const secret = process.env.JWT_REFRESH_SECRET
  if (!secret) {
    throw new Error('JWT_REFRESH_SECRET must be defined in environment variables')
  }
  if (process.env.JWT_SECRET && secret === process.env.JWT_SECRET) {
    throw new Error('JWT_REFRESH_SECRET must not be identical to JWT_SECRET')
  }
  return secret
}

export function adminCodeRequired(user) {
  return user.role === 'admin' && (process.env.NODE_ENV === 'production' || process.env.REQUIRE_ADMIN_2FA === 'true')
}

export function sessionValid(user, payload) {
  if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) return false
  // Old sessions without a browser ID must sign in again on deployment.
  if (!payload.sid) return process.env.NODE_ENV !== 'production' && !adminCodeRequired(user)
  return (
    user.sessions?.some(
      (s) =>
        s.sid === payload.sid &&
        s.version === (user.tokenVersion || 0) &&
        s.expiresAt > new Date() &&
        (!adminCodeRequired(user) || s.adminVerified)
    ) || false
  )
}

export async function startSession(user, req, adminVerified = false) {
  if (adminCodeRequired(user) && !adminVerified) throw new Error('Admin verification required')
  const sid = randomUUID()
  const refreshToken = signRefreshToken(user, sid)
  const entry = {
    sid,
    createdAt: new Date(),
    expiresAt: new Date(jwt.decode(refreshToken).exp * 1000),
    userAgent: (req.get('user-agent') || 'Browser').slice(0, 240),
    ip: req.ip,
    version: user.tokenVersion || 0,
    adminVerified,
  }
  await user.updateOne({ $push: { sessions: { $each: [entry], $slice: -10 } } })
  return { token: signAccessToken(user, sid), refreshToken }
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) {
    return res.status(401).json({ message: 'Sign in to continue' })
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    if (payload.type && payload.type !== 'access') {
      return res.status(401).json({ message: 'Invalid token type for authorization header' })
    }
    const user = await User.findById(payload.id)
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists' })
    }
    if (!sessionValid(user, payload)) {
      return res.status(401).json({ message: 'Session expired or password changed. Please sign in again.' })
    }
    if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() >= 15 * 60 * 1000) {
      user.lastActiveAt = new Date()
      await user.save()
    }
    req.sessionId = payload.sid
    req.user = user
    next()
  } catch {
    return res.status(401).json({ message: 'Session expired. Sign in again.' })
  }
}

export function requireBusinessAccount(req, res, next) {
  if (!['founder', 'sme_owner', 'admin', 'consultant', 'mentor'].includes(req.user?.role))
    return res.status(403).json({ message: 'Activate your founder workspace to use this tool.' })
  next()
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Your role cannot perform this action' })
    }
    next()
  }
}

export function signAccessToken(user, sid) {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
      type: 'access',
      sid,
    },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  )
}

export function signRefreshToken(user, sid) {
  return jwt.sign(
    {
      id: user._id.toString(),
      tokenVersion: user.tokenVersion || 0,
      type: 'refresh',
      sid,
      jti: randomUUID(),
    },
    getRefreshSecret(),
    { expiresIn: REFRESH_TOKEN_EXPIRY }
  )
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, getRefreshSecret())
  if (payload.type !== 'refresh') {
    throw new Error('Provided token is not a valid refresh token')
  }
  return payload
}

// Backward-compatible alias
export function signToken(user) {
  return signAccessToken(user)
}

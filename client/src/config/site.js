export function getSiteUrl() {
  const envUrl = import.meta.env.VITE_SITE_URL
  if (envUrl && typeof envUrl === 'string' && envUrl.trim() !== '') {
    return envUrl.trim().replace(/\/$/, '')
  }
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin
  }
  return 'https://businesscraftguide.com'
}

export function getSiteDomain() {
  try {
    const parsed = new URL(getSiteUrl())
    return parsed.hostname
  } catch {
    return 'businesscraftguide.com'
  }
}

export const SITE_URL = getSiteUrl()

export const CONTACT_EMAILS = {
  support: 'support@businesscraftguide.com',
  billing: 'billing@businesscraftguide.com',
  mentors: 'mentors@businesscraftguide.com',
  legal: 'legal@businesscraftguide.com',
  privacy: 'privacy@businesscraftguide.com',
}

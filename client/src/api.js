export const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '')

const pendingRefresh = new Map()
const sessionId = () => localStorage.getItem('bcg_session')
const access = () => localStorage.getItem('bcg_token')

function ensureCurrent(session) {
  if (sessionId() !== session) throw new Error('Your session changed. Please retry from the current account.')
}

async function requestNewToken(failedToken, session) {
  ensureCurrent(session)
  if (access() !== failedToken) return access()
  if (pendingRefresh.has(session)) return pendingRefresh.get(session)
  const refreshToken = localStorage.getItem('bcg_refresh_token')
  if (!refreshToken) return null
  const renewal = (async () => {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(15000),
    })
    ensureCurrent(session)
    if (!response.ok) {
      // A second tab may have rotated this token while this request was in flight.
      if (response.status !== 401) throw new Error('Could not renew the session. Please try again.')
      for (let attempt = 0; attempt < 3 && access() === failedToken; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 100))
        ensureCurrent(session)
      }
      return access() === failedToken ? null : access()
    }
    const data = await response.json()
    ensureCurrent(session)
    if (access() !== failedToken || localStorage.getItem('bcg_refresh_token') !== refreshToken) return access()
    if (!data?.token || !data?.refreshToken) throw new Error('Session renewal was incomplete. Please retry.')
    localStorage.setItem('bcg_refresh_token', data.refreshToken)
    localStorage.setItem('bcg_token', data.token)
    window.dispatchEvent(new CustomEvent('bcg:token_refreshed', { detail: data }))
    return data.token
  })().finally(() => pendingRefresh.delete(session))
  pendingRefresh.set(session, renewal)
  return renewal
}

export async function api(path, { method = 'GET', body, token, timeoutMs = 15000, _isRetry = false } = {}) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  const activeToken = token || localStorage.getItem('bcg_token')
  const session = sessionId()
  const endpoint = path.startsWith('/') ? path : `/${path}`

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })

    const data = await response.json().catch(() => ({}))
    if (activeToken) ensureCurrent(session)

    if (!response.ok) {
      if (
        response.status === 401 &&
        activeToken &&
        !_isRetry &&
        !path.startsWith('/auth/login') &&
        !path.startsWith('/auth/refresh') &&
        !path.startsWith('/auth/logout')
      ) {
        const refreshedToken = await requestNewToken(activeToken, session)
        ensureCurrent(session)
        if (refreshedToken) {
          return api(path, { method, body, token: refreshedToken, timeoutMs, _isRetry: true })
        }
      }

      if (response.status === 401 && activeToken && activeToken === access() && !path.startsWith('/auth/login')) {
        // Broadcast unauthorized event for session auto-logout
        window.dispatchEvent(new CustomEvent('bcg:unauthorized'))
      }
      const fallbackMessage =
        response.status >= 500 ? 'Backend service unavailable (server may be offline or restarting)' : 'Request failed'
      const err = new Error(data.message || data.error || fallbackMessage)
      err.status = response.status
      err.data = data
      throw err
    }

    return data
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Request timed out. Please check your network connection.')
      timeoutErr.status = 408
      throw timeoutErr
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Downloads a file from a protected API route with Authorization header,
 * token refresh on 401, timeout protection, and JSON error parsing.
 */
export async function downloadWithAuth(path, filename = 'business-plan.pdf', options = {}) {
  const opts = typeof options === 'string' ? { token: options } : options || {}
  const { token, timeoutMs = 30000, _isRetry = false } = opts

  const authToken = token || localStorage.getItem('bcg_token')
  const session = sessionId()
  const endpoint = path.startsWith('/') ? path : `/${path}`

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      signal: controller.signal,
    })

    if (!response.ok) {
      if (response.status === 401 && authToken && !_isRetry) {
        const refreshedToken = await requestNewToken(authToken, session)
        ensureCurrent(session)
        if (refreshedToken) {
          return downloadWithAuth(path, filename, { token: refreshedToken, timeoutMs, _isRetry: true })
        }
      }

      const data = await response.json().catch(() => ({}))
      const err = new Error(data.message || `Download failed with HTTP ${response.status}`)
      err.status = response.status
      err.data = data
      throw err
    }

    const blob = await response.blob()
    if (authToken) ensureCurrent(session)
    const url = window.URL.createObjectURL(blob)

    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => window.URL.revokeObjectURL(url), 1000)
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Download timed out. Please check your network connection.')
      timeoutErr.status = 408
      throw timeoutErr
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { API_BASE_URL, api } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('bcg_token'))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('bcg_token')))

  // Older consultant accounts may also own an approved mentor profile.
  const [approvedConsultant, setApprovedConsultant] = useState(null)
  useEffect(() => {
    if (user?.role !== 'consultant' || !token) return
    let active = true
    api('/mentors/application', { token })
      .then(({ profile }) => {
        if (active) setApprovedConsultant(profile?.isVerified ? user.id : null)
      })
      .catch(() => {
        if (active) setApprovedConsultant(null)
      })
    return () => {
      active = false
    }
  }, [user?.role, user?.id, token])

  // Listen to 401 unauthorized broadcast event from api helper
  useEffect(() => {
    function handleUnauthorized() {
      localStorage.removeItem('bcg_session')
      localStorage.removeItem('bcg_token')
      localStorage.removeItem('bcg_refresh_token')
      setToken(null)
      setUser(null)
    }
    function handleTokenRefreshed(event) {
      if (event.detail?.token) {
        setToken(event.detail.token)
        if (event.detail.user) {
          setUser(event.detail.user)
        }
      }
    }
    function syncSession(event) {
      if (event.storageArea !== localStorage) return
      if (event.key === 'bcg_session' || event.key === null) {
        setUser(null)
        setApprovedConsultant(null)
        setLoading(Boolean(localStorage.getItem('bcg_token')))
        setToken(localStorage.getItem('bcg_token'))
      } else if (event.key === 'bcg_token') {
        setToken(localStorage.getItem('bcg_token'))
        if (!localStorage.getItem('bcg_token')) setUser(null)
      }
    }
    window.addEventListener('storage', syncSession)
    window.addEventListener('bcg:unauthorized', handleUnauthorized)
    window.addEventListener('bcg:token_refreshed', handleTokenRefreshed)
    return () => {
      window.removeEventListener('storage', syncSession)
      window.removeEventListener('bcg:unauthorized', handleUnauthorized)
      window.removeEventListener('bcg:token_refreshed', handleTokenRefreshed)
    }
  }, [])

  useEffect(() => {
    if (!token) {
      setUser(null)
      setLoading(false)
      return undefined
    }
    let active = true
    api('/auth/me', { token })
      .then((data) => {
        if (active) setUser(data.user)
      })
      .catch(() => {
        // Only the API helper can expire the current session. An older response may arrive after sign-in.
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  // A reviewer may have changed access while the user was signed in.
  useEffect(() => {
    if (!token || !user?.id) return
    let active = true
    const checkRole = () => {
      if (document.hidden || localStorage.getItem('bcg_token') !== token) return
      api('/auth/me', { token })
        .then(({ user: fresh }) => {
          if (active && fresh.id === user.id && fresh.role !== user.role) setUser(fresh)
        })
        .catch(() => {})
    }
    window.addEventListener('focus', checkRole)
    const timer = setInterval(checkRole, 60000)
    return () => {
      active = false
      window.removeEventListener('focus', checkRole)
      clearInterval(timer)
    }
  }, [token, user?.id, user?.role])
  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      canMentor: user?.role === 'mentor' || (user?.role === 'consultant' && approvedConsultant === user.id),
      accept(session) {
        localStorage.setItem('bcg_session', crypto.getRandomValues(new Uint32Array(4)).join('-'))
        localStorage.setItem('bcg_token', session.token)
        if (session.refreshToken) {
          localStorage.setItem('bcg_refresh_token', session.refreshToken)
        }
        setToken(session.token)
        setUser(session.user)
      },
      /** Replace the signed-in user's details after a profile change (token unchanged). */
      updateUser(nextUser) {
        if (nextUser) setUser(nextUser)
      },
      logout() {
        const refreshToken = localStorage.getItem('bcg_refresh_token')
        if (refreshToken) {
          fetch(`${API_BASE_URL}/auth/logout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          }).catch((err) => {
            if (import.meta.env.DEV) {
              console.warn('[auth] Remote logout failed:', err)
            }
          })
        }
        localStorage.removeItem('bcg_session')
        localStorage.removeItem('bcg_token')
        localStorage.removeItem('bcg_refresh_token')
        setToken(null)
        setUser(null)
      },
      async logoutAll() {
        const currentSession = localStorage.getItem('bcg_session')
        const currentToken = token || localStorage.getItem('bcg_token')
        if (currentToken) {
          try {
            await fetch(`${API_BASE_URL}/auth/logout-all`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${currentToken}`,
              },
            })
          } catch (err) {
            if (import.meta.env.DEV) {
              console.warn('[auth] Remote logout-all failed:', err)
            }
          }
        }
        if (currentSession !== localStorage.getItem('bcg_session')) return
        localStorage.removeItem('bcg_session')
        localStorage.removeItem('bcg_token')
        localStorage.removeItem('bcg_refresh_token')
        setToken(null)
        setUser(null)
      },
    }),
    [user, token, loading, approvedConsultant]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

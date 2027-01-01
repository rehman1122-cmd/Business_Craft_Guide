import { UiText } from '../context/I18nContext'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function Protected({ children, roles }) {
  const { user, loading } = useAuth()
  if (loading) {
    return <div className="grid min-h-screen place-items-center text-sm text-ink/60"><UiText text={"Opening your workspace…"} /></div>
  }
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/app" replace />
  return children
}

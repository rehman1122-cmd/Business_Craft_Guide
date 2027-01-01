import { UiText } from '../context/I18nContext'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Calculator, Users, BookOpen, MessageSquare, Briefcase, Compass } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button, Panel, Notice } from '../components/ui'
import { api } from '../api'

const links = [
  ['/app/toolkits', Calculator, 'Try the calculators', 'Work out break-even sales, runway and costs.'],
  ['/app/studies', BookOpen, 'Explore sectors', 'Compare business ideas and sector case studies.'],
  ['/app/mentors', Users, 'Find a mentor', 'Browse approved professionals and manage your sessions.'],
  ['/app/advisor', MessageSquare, 'Ask the advisor', 'Talk through an idea in English, Urdu or Roman Urdu.'],
]
export default function Member() {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  async function activate() {
    setBusy(true)
    setError('')
    try {
      const data = await api('/users/me/become-founder', { method: 'POST' })
      updateUser(data.user)
      navigate('/app/founder', { replace: true })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-6 text-ink dark:text-sand">
      <div className="rounded-3xl bg-pine text-sand p-6 sm:p-8">
        <p className="font-semibold text-xs uppercase tracking-widest text-amber-200">
          <UiText text="Member panel" />
        </p>
        <h1 className="mt-2 font-serif text-4xl">
          <UiText text="Welcome," />
          {user.name.split(' ')[0]}.
        </h1>
        <p className="mt-3 text-sm">
          <UiText text="Explore a business idea or get advice before starting your own venture." />
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {links.map(([href, Icon, title, help]) => (
          <Link
            to={href}
            key={href}
            className="group flex items-center gap-4 rounded-3xl border border-line bg-paper p-5 hover:border-moss dark:border-white/20 dark:bg-white/5"
          >
            <span className="rounded-2xl bg-moss/10 p-3 text-pine dark:text-green-200">
              <Icon size={21} />
            </span>
            <span className="flex-1">
              <strong className="block">{title}</strong>
              <span className="mt-1 block text-sm">{help}</span>
            </span>
            <ArrowRight size={17} />
          </Link>
        ))}
      </div>
      {error && <Notice>{error}</Notice>}
      <Panel className="grid gap-6 p-6 sm:grid-cols-2">
        <div className="space-y-3">
          <Compass aria-hidden />
          <h2 className="font-serif text-2xl">
            <UiText text="Starting a business?" />
          </h2>
          <p className="text-sm">
            <UiText text="Switch this account to Founder to open Venture Studio, financial models and your roadmap. You keep your login and bookings." />
          </p>
          <Button onClick={activate} disabled={busy}>
            <UiText text="Switch to Founder" />
          </Button>
        </div>
        <div className="space-y-3">
          <Briefcase aria-hidden />
          <h2 className="font-serif text-2xl">
            <UiText text="Want to advise founders?" />
          </h2>
          <p className="text-sm">
            <UiText text="Submit your professional profile or check its status. Your Mentor panel opens after approval." />
          </p>
          <Link className="inline-flex items-center gap-2 underline" to="/app/mentors/onboard">
            <UiText text="Mentor application" />
            <ArrowRight size={15} />
          </Link>
        </div>
      </Panel>
    </div>
  )
}

import { UiText } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api'
import { Button, Field, Notice, Panel, inputClass } from '../components/ui'
import { Seo } from '../components/Seo'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { SERVICE_LABELS, formatDate } from '../lib/format'

export function Outreach() {
  const { token, user } = useAuth()
  const { dark } = useTheme()
  const canManageEvents = user.role === 'admin' || user.role === 'consultant'
  const [summary, setSummary] = useState(null)
  const [events, setEvents] = useState([])
  const [regions, setRegions] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({
    title: '',
    serviceType: 'workshop',
    regionId: '',
    smeCount: 25,
    womenLedCount: 8,
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  })

  function load() {
    const calls = [api('/outreach/summary', { token }), api('/regions')]
    if (canManageEvents) calls.push(api('/outreach/events', { token }))
    Promise.all(calls)
      .then(([summaryData, regionData, eventData]) => {
        setSummary(summaryData)
        setRegions(regionData.regions)
        setEvents(eventData?.events || [])
        setForm((current) => ({
          ...current,
          regionId: current.regionId || user.region?.id || regionData.regions[0]?.id || '',
        }))
      })
      .catch((err) => setError(err.message))
  }

  // Reload only when the session or role changes.
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user.role])

  async function onSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      await api('/outreach/events', {
        method: 'POST',
        token,
        body: { ...form, smeCount: Number(form.smeCount), womenLedCount: Number(form.womenLedCount) },
      })
      setMessage('Activity added to the regional log.')
      setForm((current) => ({ ...current, title: '', notes: '' }))
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  if (!summary && !error) return <p className="text-sm text-ink/60 dark:text-sand/50"><UiText text={"Loading outreach…"} /></p>

  // Dark-mode chart colors
  const barColorProvince = dark ? '#1f6b4a' : '#0c3b2e'
  const barColorMonth = dark ? '#c9a76a' : '#b08d4a'
  const tooltipStyle = dark
    ? { backgroundColor: '#1a2d20', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#d4e8db' }
    : { backgroundColor: '#fff', borderRadius: 12 }
  const axisColor = dark ? '#6b8f74' : '#9ca3af'

  return (
    <div className="space-y-6">
      <Seo
        title="Mentor & Outreach Activity | Business Craft Guide"
        description="Regional mentorship workshops, feasibility clinics, and SME reach logs."
        path="/app/outreach"
        noindex
      />
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400/80"> <UiText text={"Mentorship Activity"} /> </p>
        <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100"><UiText text={"Mentor & Outreach Activity"} /></h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60">
          {summary
            ? `${summary.totals.events} activities reached ${summary.totals.smeCount.toLocaleString('en-PK')} founders, including ${summary.totals.womenLedCount.toLocaleString('en-PK')} women-led startups.`
            : ''}
        </p>
      </div>

      {error ? <Notice>{error}</Notice> : null}
      {message ? <Notice tone="ok">{message}</Notice> : null}

      {summary ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel className="p-5">
            <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"Founders reached by region"} /></h2>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byProvince} margin={{ left: 8, right: 8, bottom: 40 }}>
                  <XAxis
                    dataKey="province"
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={70}
                    tick={{ fontSize: 11, fill: axisColor }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: axisColor }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="smeCount" fill={barColorProvince} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel className="p-5">
            <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"Reach over time"} /></h2>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byMonth}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                  <YAxis tick={{ fontSize: 11, fill: axisColor }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="smeCount" fill={barColorMonth} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>
      ) : null}

      {summary ? (
        <div className="flex flex-wrap gap-2">
          {summary.byService.map((row) => (
            <span
              key={row.serviceType}
              className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm dark:border-white/15 dark:bg-white/8 dark:text-sand/80"
            >
              {SERVICE_LABELS[row.serviceType]} · {row.events}
            </span>
          ))}
        </div>
      ) : null}

      {canManageEvents ? (
        <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <form onSubmit={onSubmit} className="space-y-3">
            <Panel className="space-y-3 p-5">
              <h2 className="font-serif text-2xl dark:text-sand"><UiText text={"Log a mentor session"} /></h2>
              <Field label="Title">
                <input
                  className={inputClass}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </Field>
              <Field label="Service">
                <select
                  className={inputClass}
                  value={form.serviceType}
                  onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                >
                  {Object.entries(SERVICE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Region">
                <select
                  className={inputClass}
                  value={form.regionId}
                  onChange={(e) => setForm({ ...form, regionId: e.target.value })}
                >
                  {regions.map((region) => (
                    <option key={region.id} value={region.id}>
                      <UiText text={region.name} />
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Founders">
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    value={form.smeCount}
                    onChange={(e) => setForm({ ...form, smeCount: e.target.value })}
                  />
                </Field>
                <Field label="Women-led">
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    value={form.womenLedCount}
                    onChange={(e) => setForm({ ...form, womenLedCount: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Date">
                <input
                  className={inputClass}
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </Field>
              <Field label="Notes">
                <textarea
                  className={inputClass}
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </Field>
              <Button type="submit"><UiText text={"Save to log"} /></Button>
            </Panel>
          </form>
          <Panel className="p-5">
            <h2 className="font-serif text-2xl dark:text-sand">{user.role === 'admin' ? <UiText text={"Recent log"} /> : <UiText text={"Your log"} />}</h2>
            <ul className="mt-3 divide-y divide-line dark:divide-white/10">
              {events.map((item) => (
                <li key={item.id} className="py-3 text-sm">
                  <div className="font-medium dark:text-sand">{item.title}</div>
                  <div className="text-ink/55 dark:text-sand/45">
                    {item.region?.name} · {SERVICE_LABELS[item.serviceType]} · {item.smeCount} <UiText text={"founders ·"} />{' '}
                    {formatDate(item.date)}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      ) : null}
    </div>
  )
}

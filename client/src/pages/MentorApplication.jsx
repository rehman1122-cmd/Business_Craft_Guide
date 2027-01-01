import { UiText, useI18n } from '../context/I18nContext'
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Panel, Button, Notice, Field, inputClass } from '../components/ui'
import { api } from '../api'

export default function MentorApplication() {
  const { tr: translateStaticUi } = useI18n()
  const { user, updateUser } = useAuth()
  const [profile, setProfile] = useState(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [loaded, setLoaded] = useState(false)
  async function refresh() {
    setBusy(true)
    setError('')
    try {
      const [data, session] = await Promise.all([api('/mentors/application'), api('/auth/me')])
      updateUser(session.user)
      setProfile(data.profile)
      setLoaded(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    let active = true
    api('/mentors/application')
      .then((data) => {
        if (active) {
          setProfile(data.profile)
          setLoaded(true)
        }
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [user.id])
  async function submit(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try {
      const data = await api('/mentors/onboard', {
        method: 'POST',
        body: {
          ...fields,
          hourlyRate: Number(fields.hourlyRate),
          expertiseTags: fields.expertiseTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        },
      })
      setProfile(data.profile)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const approved = profile?.isVerified
  const rejected = profile?.status === 'REJECTED'
  const status = approved
    ? 'Approved'
    : rejected
      ? 'Changes requested'
      : profile?.status === 'RE_REVIEW'
        ? 'Under review again'
        : profile
          ? 'Pending review'
          : 'New application'
  return (
    <div className="max-w-3xl space-y-5 text-ink dark:text-sand">
      <h1 className="font-serif text-4xl">
        <UiText text="Mentor application" />
      </h1>
      {error && <Notice>{error}</Notice>}
      <Panel className="space-y-3 p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 role="status" className="font-semibold">
            {loaded ? status : <UiText text={"Checking application…"} />}
          </h2>
          <Button size="sm" variant="ghost" disabled={busy} onClick={refresh}> <UiText text={"Refresh status"} /> </Button>
        </div>
        {loaded && (
          <p className="text-sm">
            {approved
              ? <UiText text={"Your mentor profile is approved."} />
              : rejected
                ? profile.rejectionReason
                : profile
                  ? 'An administrator will review your application. You can keep using your current account while you wait.'
                  : 'Your profile will appear in the mentor directory after an administrator approves it.'}
          </p>
        )}
        {approved && ['mentor', 'consultant'].includes(user.role) && (
          <Link className="block underline" to="/app/mentor"> <UiText text={"Open Mentor panel →"} /> </Link>
        )}
        {profile && (
          <p className="text-sm">
            {profile.title} · {profile.domain} <UiText text={"· PKR"} /> {profile.hourlyRate} <UiText text={"per hour"} /> </p>
        )}
      </Panel>
      {loaded && (!profile || rejected) && (
        <Panel className="p-6">
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <Field label="Professional title">
              <input
                className={inputClass}
                name="title"
                required
                minLength={2}
                maxLength={100}
                defaultValue={profile?.title}
              />
            </Field>
            <Field label="Advisory domain">
              <select className={inputClass} name="domain" defaultValue={profile?.domain}>
                {[
                  'Financial & Tax',
                  'Growth & Marketing',
                  'Legal & Compliance',
                  'Operations & SME',
                  'Technology & Product',
                ].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Experience">
              <input
                className={inputClass}
                name="experience"
                placeholder={translateStaticUi("e.g. 6 years in retail")}
                required
                maxLength={100}
                defaultValue={profile?.experience}
              />
            </Field>
            <Field label="Hourly rate in PKR">
              <input
                className={inputClass}
                name="hourlyRate"
                required
                type="number"
                min={100}
                max={1000000}
                defaultValue={profile?.hourlyRate}
              />
            </Field>
            <Field label="City or remote">
              <input
                className={inputClass}
                name="location"
                required
                maxLength={100}
                defaultValue={profile?.location || user.region?.name || 'Remote'}
              />
            </Field>
            <Field label="Expertise, separated by commas">
              <input
                className={inputClass}
                name="expertiseTags"
                maxLength={240}
                required
                defaultValue={profile?.expertiseTags.join(', ')}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Professional biography">
                <textarea
                  rows={5}
                  required
                  minLength={10}
                  maxLength={1500}
                  className={inputClass}
                  name="bio"
                  defaultValue={profile?.bio}
                />
              </Field>
            </div>
            <p className="sm:col-span-2 text-sm"> <UiText text={"Your name and these details will be public after approval. Set your working hours in the Mentor panel before taking bookings."} /> </p>
            <div>
              <Button disabled={busy}>{rejected ? <UiText text={"Resubmit application"} /> : <UiText text={"Submit application"} />}</Button>
            </div>
          </form>
        </Panel>
      )}
    </div>
  )
}

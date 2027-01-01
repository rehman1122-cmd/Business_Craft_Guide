import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Compass,
  Activity,
  Wallet,
  MessagesSquare,
  Boxes,
  Landmark,
  Files,
  Users,
  RefreshCw,
  Store,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useI18n, UiText } from '../../context/I18nContext'
import { api } from '../../api'
import { Button, Field, inputClass } from '../../components/ui'
import { Discover, Stress } from './Planning'
import { Money, Stock, Directory, Team } from './Operations'
import { Research } from './Research'
import { Funding, Plans } from './Guidance.jsx'
const sections = [
  ['discover', 'Find a business', 'کاروبار چنیں', Compass, Discover],
  ['risk', 'Stress test', 'خطرات', Activity, Stress],
  ['money', 'Cash book', 'آمدن و خرچ', Wallet, Money, true],
  ['research', 'Research', 'تحقیق', MessagesSquare, Research, true],
  ['directory', 'Suppliers', 'سپلائر', Store, Directory, true],
  ['stock', 'Inventory', 'ذخیرہ', Boxes, Stock, true],
  ['funding', 'Funding & setup', 'سرمایہ اور رجسٹریشن', Landmark, Funding],
  ['plans', 'Plans & advice', 'منصوبہ اور مشورہ', Files, Plans],
  ['team', 'Team & reminders', 'ٹیم اور یاد دہانی', Users, Team, true],
]
export default function Studio() {
  const { tr: translateStaticUi } = useI18n()
  const { user } = useAuth(),
    { lang } = useI18n(),
    { section } = useParams()
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [info, setInfo] = useState(''),
    [busy, setBusy] = useState(false),
    [choice, choose] = useState(''),
    [modelId, setModelId] = useState('')
  const request = useRef(0)
  const catalog = useRef(null)
  const load = useCallback(
    async (id) => {
      const n = ++request.current
      const [root, summary, modelData, regionData, templateData] = await Promise.all([
        api('/studio'),
        api('/dashboard/venture-summary'),
        api('/capex?mine=true'),
        catalog.current?.regionData || api('/regions'),
        catalog.current?.templateData || api('/templates'),
      ])
      const workspace = root.workspaces.find((w) => w.id === id) || root.workspaces[0]
      const space = await api('/studio/spaces/' + workspace.id)
      if (n !== request.current) return
      catalog.current = { regionData, templateData }
      const models = modelData.models.filter((m) => m.owner?.id === user.id)
      setData({
        ...root,
        space,
        workspace,
        models,
        summary,
        regions: regionData.regions,
        templates: templateData.templates,
      })
      choose(workspace.id)
    },
    [user.id]
  )
  useEffect(() => {
    load().catch((e) => setError(e.message))
  }, [load])
  const [key, , , , View, shared] = sections.find(([slug]) => slug === section) || sections[0]
  async function run(fn, message = 'Saved') {
    if (busy) return false
    setBusy(true)
    setInfo('')
    setError('')
    try {
      const result = await fn()
      try {
        await load(result?.workspace || choice)
      } catch {
        setError(
          'The operation finished but the latest records could not be loaded. Refresh before making another change.'
        )
      }
      setInfo(result?.notice || message)
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      setBusy(false)
    }
  }
  const refresh = (id) => run(async () => ({ workspace: id }), 'Up to date')
  if (!data)
    return (
      <div className="p-4" role="status">
        {error || 'Opening Venture Studio…'} {error && <Button onClick={() => refresh()}><UiText text={"Retry"} /></Button>}
      </div>
    )
  const { space, summary, models } = data
  const mine = space.role === 'owner'
  const model = models.find((m) => m.id === modelId) || models[0]
  const entries = space.entries.map((e) => ({ ...e.data, id: e._id, by: e.updatedBy }))
  const change = (body, id, version = space.version) =>
    run(
      () =>
        api(`/studio/spaces/${space.id}/entries${id ? '/' + id : ''}?version=${version}`, {
          method: !body ? 'DELETE' : id ? 'PUT' : 'POST',
          body,
        }),
      body ? 'Saved' : 'Removed'
    )
  const props = {
    ...data,
    user,
    entries,
    mine,
    editable: space.role !== 'viewer',
    change,
    run,
    busy,
    model,
    setModelId,
    lang,
  }
  const ur = lang === 'ur'
  return (
    <div className="space-y-5 text-sm text-ink dark:text-sand [overflow-wrap:anywhere]">
      <div className="rounded-3xl bg-pine px-6 py-6 text-sand flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="text-xs uppercase tracking-[.16em] text-amber-200">
            {summary.profile?.businessName || 'Business Craft Guide'}
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl">{ur ? 'کاروباری مرکز' : <UiText text={"Venture Studio"} />}</h1>
          <p className="mt-2">
            {ur
              ? 'اپنے کاروبار کا انتخاب کریں، اخراجات جانچیں اور فروخت درج کریں۔'
              : <UiText text={"Choose an idea, test the numbers and track your first sales."} />}
          </p>
        </div>
        <Link to="/app/health" className="rounded-2xl bg-white/10 px-4 py-3 hover:bg-white/20">
          <span className="block text-xs"><UiText text={"My business health"} /></span>
          <strong className="font-serif text-2xl">{summary.readinessIndex} / 100</strong>
          <span className="block text-xs">{summary.readinessTier} →</span>
        </Link>
      </div>
      <nav aria-label={translateStaticUi("Studio sections")} className="flex flex-wrap gap-2">
        {sections.map(([slug, en, urdu, Icon]) => (
          <Link
            key={slug}
            to={'/app/studio/' + slug}
            aria-current={key === slug ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 font-medium ${key === slug ? 'border-pine bg-pine text-white dark:border-green-200' : 'border-line bg-paper hover:border-moss dark:bg-white/5 dark:border-white/25'}`}
          >
            <Icon size={15} aria-hidden />
            {ur ? urdu : en}
          </Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-end gap-3">
        {data.workspaces.length > 1 && (
          <Field label="Workspace">
            <select className={inputClass} value={choice} disabled={busy} onChange={(e) => refresh(e.target.value)}>
              {data.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} · {w.role}
                </option>
              ))}
            </select>
          </Field>
        )}
        {mine && ['risk', 'money', 'plans', 'funding'].includes(key) && models.length > 0 && (
          <Field label="Financial model">
            <select className={inputClass} value={model.id} onChange={(e) => setModelId(e.target.value)}>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} · {m.region?.name} · {new Date(m.createdAt).toLocaleDateString()}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Button size="sm" variant="ghost" onClick={() => refresh(choice)} disabled={busy}>
          <RefreshCw size={14} /> <UiText text={"Refresh"} /> </Button>
        <span role="status" className="py-1">
          {busy ? <UiText text={"Updating…"} /> : info}
        </span>
      </div>
      {error && (
        <div role="alert" className="rounded-2xl border border-rust p-3 text-rust dark:text-red-200">
          {error}
        </div>
      )}
      {!mine && (
        <p className="rounded-2xl bg-black/5 dark:bg-white/10 p-3"> <UiText text={"Shared workspace ·"} /> {data.workspace.name} · {space.role}<UiText text={". Models, surveys, health and reminders stay private to their owner."} /> </p>
      )}
      {!mine && !shared ? (
        <Button onClick={() => refresh(data.mine)}><UiText text={"Switch to my business to use this tool"} /></Button>
      ) : (
        <View key={space.id + '-' + key} {...props} />
      )}
    </div>
  )
}

import { UiText } from '../../context/I18nContext'
import { Documents } from './Guidance.jsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Button, Field, inputClass } from '../../components/ui'
import { Card, Fields, Metric, RecordBook } from './Controls'
import { monthlyReport, pkr, todayPK } from './finance'
const amount = ['amount', 'Amount in PKR', 'number', '', { min: 1 }]
const date = ['date', 'Date', 'date', todayPK(), { max: todayPK() }]
export function Money(ctx) {
  const [month, setMonth] = useState(todayPK().slice(0, 7))
  const { actual, scheduled, net, income, expense, forecast } = monthlyReport(ctx.entries, month)
  const planned = ctx.mine && ctx.model?.result.monthly
  const categories = [...new Set(actual.map((e) => e.flow + ' · ' + e.category))].map((key) => [
    key,
    actual.filter((e) => e.flow + ' · ' + e.category === key).reduce((s, e) => s + e.amount, 0),
  ])
  async function download() {
    const { default: write } = await import('write-excel-file/browser')
    const rows = [
      ['Date', 'Entry', 'Flow', 'Category', 'PKR', 'New customers', 'Status'],
      ...[...actual, ...scheduled].map((e) => [
        e.date,
        e.name,
        e.flow,
        e.category,
        e.amount,
        e.customers,
        actual.includes(e) ? 'Recorded' : 'Expected',
      ]),
      [],
      ['Actual income', income],
      ['Actual expenses', expense],
      ['Actual net', net],
      ['Forecast net', forecast],
    ]
    if (planned) rows.push(['Planned net', planned.net], ['Actual less plan', net - planned.net])
    await write(rows, { columns: [16, 30, 14, 22, 18, 18, 14].map((width) => ({ width })) }).toFile(
      'Cash-book-' + month + '.xlsx'
    )
  }
  return (
    <>
      <Card
        title="Monthly cash book"
        help="Recorded cash and recurring forecasts are separate. All amounts are in PKR."
      >
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Report month">
            <input
              className={inputClass}
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value)
              }}
            />
          </Field>
          <Button variant="secondary" onClick={() => ctx.run(download, 'Workbook downloaded')}> <UiText text={"Export Excel"} /> </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric label="Income">{pkr(income)}</Metric>
          <Metric label="Expenses">{pkr(expense)}</Metric>
          <Metric label="Actual net">{pkr(net)}</Metric>
          <Metric label="Forecast net">{pkr(forecast)}</Metric>
        </div>
        {planned && (
          <div>
            <p> <UiText text={"Against"} /> {ctx.model.title} <UiText text={"· planned profit"} /> {pkr(planned.net)} <UiText text={"· net variance"} />{' '}
              <strong>{pkr(net - planned.net)}</strong>
            </p>
            <p> <UiText text={"Sales variance"} /> {pkr(income - planned.revenue)} <UiText text={"· cost variance"} />{' '}
              {pkr(expense - planned.cogs - planned.opex)}
            </p>
          </div>
        )}
        {categories.map(([label, value]) => (
          <div key={label}>
            <div className="flex justify-between gap-3">
              <span>{label}</span>
              <span>{pkr(value)}</span>
            </div>
            <div className="mt-1 h-2 rounded bg-black/10">
              <div
                className={'h-2 rounded ' + (label.startsWith('Income') ? 'bg-moss' : 'bg-rust')}
                style={{ width: (100 * value) / Math.max(income, expense) + '%' }}
              />
            </div>
          </div>
        ))}
        {scheduled.map((e) => (
          <div className="flex items-center flex-wrap gap-2" key={e.id}> <UiText text={"Expected"} /> {e.date} · {e.name} · {e.flow} {pkr(e.amount)}
            {ctx.editable && month <= todayPK().slice(0, 7) && (
              <Button
                size="sm"
                disabled={ctx.busy}
                onClick={() =>
                  ctx.change({
                    kind: 'money',
                    name: e.name,
                    date: e.date > todayPK() ? todayPK() : e.date,
                    category: e.category,
                    amount: e.amount,
                    customers: 0,
                    flow: e.flow,
                    monthly: false,
                  })
                }
              > <UiText text={"Record payment"} /> </Button>
            )}
          </div>
        ))}
      </Card>
      <RecordBook
        ctx={ctx}
        kind="money"
        title="Transaction"
        help="Use a unique recurring name and category. Recording a matching payment replaces that month's forecast. Enter new customers only for income."
        fields={[
          ['name', 'Description'],
          date,
          ['flow', 'Flow', ['Income', 'Expense']],
          ['category', 'Category', 'text', 'Sales'],
          amount,
          ['customers', 'New paying customers', 'number', 0, { max: 1e6 }],
          ['monthly', 'Repeat monthly', 'checkbox'],
          ['until', 'Repeat until (optional)', 'date', '', { required: false }],
        ]}
        display={(e) => (
          <>
            {e.date} · {e.flow} {pkr(e.amount)} · {e.category}
            {e.monthly ? ' · monthly ' + (e.until ? 'through ' + e.until : '') : ''}
            {e.customers ? ' · ' + e.customers + ' new customers' : ''}
          </>
        )}
      />
    </>
  )
}
export function Stock(ctx) {
  const stock = ctx.entries.filter((e) => e.kind === 'stock')
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Metric label="Inventory at cost">{pkr(stock.reduce((s, e) => s + e.quantity * e.cost, 0))}</Metric>
        <Metric label="At or below reorder level">
          {stock.filter((e) => e.quantity <= e.threshold).length}
          <UiText text="of" />
          {stock.length}
        </Metric>
      </div>
      <RecordBook
        ctx={ctx}
        title="Stock item"
        kind="stock"
        help="Edit quantities after a sale or delivery. Stock changes do not post cash transactions."
        fields={[
          ['name', 'Item or SKU'],
          ['unit', 'Unit', 'text', 'piece'],
          ['quantity', 'On hand', 'number', 0, { max: 1e6 }],
          ['cost', 'Unit cost in PKR', 'number', 0, { max: 1e6 }],
          ['threshold', 'Reorder level', 'number', 5, { max: 1e6 }],
        ]}
        display={(e) => (
          <>
            {e.quantity} × {e.unit} · {pkr(e.cost)} <UiText text={"each ·"} /> {pkr(e.quantity * e.cost)} <UiText text={"on hand · reorder at"} /> {e.threshold}{' '}
            {e.quantity <= e.threshold && <strong className="text-rust dark:text-red-200"><UiText text={"Restock now"} /></strong>}
          </>
        )}
      />
    </>
  )
}
export function Directory(ctx) {
  const own = ctx.entries.filter((e) => e.kind === 'supplier' && !e.published)
  const quotes = [...own, ...ctx.publicQuotes]
  const [term, setTerm] = useState('')
  const filtered = quotes.filter((e) => [e.name, e.item, e.city].join(' ').toLowerCase().includes(term.toLowerCase()))
  const key = (e) => (e.item.trim() + ' / ' + e.unit.trim()).toLowerCase()
  const groups = Array.from(new Set(filtered.map(key)))
  return (
    <>
      <Card
        title="Compare city quotes"
        help="Prices come from your workspace and administrator-published quotes. Match the exact item and unit across cities. Confirm availability and delivery charges directly."
      >
        <Field label="Search supplier, item or city">
          <input className={inputClass} value={term} onChange={(e) => setTerm(e.target.value)} />
        </Field>
        {groups.length === 0 && <p><UiText text={"No matching quotes. Add a dated supplier quote below."} /></p>}
        {groups.map((group) => (
          <div key={group} className="space-y-2">
            <h3 className="font-semibold capitalize">{group}</h3>
            {filtered
              .filter((e) => key(e) === group)
              .sort((a, b) => a.cost - b.cost)
              .map((e, i) => (
                <div className="rounded-xl bg-pine/5 dark:bg-white/10 p-3" key={i}>
                  <strong>
                    {e.city} · {pkr(e.cost)}
                  </strong>{' '}
                  · {e.name} · {e.contact}
                  <br />
                  {e.date} · {e.source} · {e.published ? <UiText text={"Administrator"} /> : <UiText text={"Workspace"} />}
                </div>
              ))}
          </div>
        ))}
      </Card>
      <RecordBook
        ctx={ctx}
        title="Supplier"
        kind="supplier"
        fields={[
          ['name', 'Supplier name'],
          ['city', 'City'],
          ['item', 'Item or service'],
          ['unit', 'Unit'],
          ['cost', 'Quoted PKR per unit', 'number', '', { min: 1 }],
          ['contact', 'Business contact'],
          ['source', 'Source or quote reference'],
          date,
          ...(ctx.mine && ctx.user.role === 'admin'
            ? [['published', 'Publish quote and contact to all users', 'checkbox']]
            : []),
        ]}
        display={(e) => (
          <>
            {e.item} · {e.city} · {pkr(e.cost)} <UiText text={"per"} /> {e.unit} · {e.date}
            {e.published ? ' · Published' : ''}
          </>
        )}
      />
    </>
  )
}
export function Team(ctx) {
  const [code, setCode] = useState(''),
    [message, setMessage] = useState(''),
    [role, setRole] = useState('viewer')
  const { space, mine, busy, run } = ctx
  const request = (url, method = 'POST', body) => api('/studio/' + url, { method, body })
  function invite() {
    run(async () => {
      const result = await request('invite', 'POST', { role })
      setCode(result.code)
    }, 'Invitation created')
  }
  function join(event) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('code')
    run(async () => ({ workspace: (await request('join', 'POST', { code: value })).id }), 'Joined workspace')
  }
  function schedule(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    run(
      () =>
        request('reminders', 'POST', {
          subject: message,
          phone: ctx.user.phone,
          due: new Date(form.get('due')).toISOString(),
          consent: form.has('consent'),
        }),
      'Reminder scheduled'
    )
  }
  return (
    <>
      <Card
        title="Workspace access"
        help="Members can see cash entries, interviews, competitors, inventory, suppliers, saved documents and tasks. Editors can change and remove those records. Share codes privately."
      >
        {mine && (
          <>
            <div className="flex gap-3 flex-wrap items-end">
              <Field label="Invite role">
                <select className={inputClass} value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="viewer"><UiText text={"Viewer"} /></option>
                  <option value="editor"><UiText text={"Editor"} /></option>
                </select>
              </Field>
              <Button disabled={busy} onClick={invite}> <UiText text={"Create one-time code"} /> </Button>
            </div>
            {space.inviteExpires && new Date(space.inviteExpires) > new Date() && (
              <div className="space-y-2">
                <p><UiText text={"Expires"} /> {new Date(space.inviteExpires).toLocaleString()}<UiText text={". A new code replaces the previous one."} /></p>
                {code && <code className="block select-all rounded-xl p-3 bg-pine text-white">{code}</code>}
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => run(() => request('invite', 'DELETE'), 'Revoked')}
                > <UiText text={"Revoke code"} /> </Button>
              </div>
            )}
          </>
        )}
        {space.members.map((m) => (
          <div key={m.id} className="flex items-center gap-3">
            {m.name} · {m.role}{' '}
            {mine && (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => run(() => request('members/' + m.id, 'DELETE'), 'Access removed')}
              > <UiText text={"Remove access"} /> </Button>
            )}
          </div>
        ))}
        <form onSubmit={join} className="flex items-end gap-3 flex-wrap">
          <Fields fields={[['code', 'Invitation code', 'text', '', { minLength: 48, maxLength: 48 }]]} />
          <Button variant="secondary" disabled={busy}> <UiText text={"Join workspace"} /> </Button>
        </form>
      </Card>
      <RecordBook
        title="Team task"
        ctx={ctx}
        kind="task"
        fields={[
          ['name', 'Task'],
          ['assignee', 'Assigned to', 'text', ctx.user.name],
          ['due', 'Due date', 'date'],
          ['notes', 'Notes', 'textarea', '', { required: false }],
          ['done', 'Completed', 'checkbox'],
        ]}
        display={(e) => (
          <>
            {e.assignee} · {e.due} · {e.done ? 'Complete' : e.due < todayPK() ? 'Overdue' : 'Open'} · {e.notes}
          </>
        )}
      />
      {!mine && <Documents ctx={ctx} />}
      {mine && (
        <Card
          title="WhatsApp reminders"
          help="Open a draft in WhatsApp and choose the recipient yourself. Scheduled messages require an approved profile number and a configured WhatsApp provider."
        >
          <Field label="Reminder">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={inputClass}
              maxLength={120}
            />
          </Field>
          {message.trim() && (
            <a
              href={'https://wa.me/?text=' + encodeURIComponent(message)}
              className="underline"
              rel="noreferrer"
              target="_blank"
            > <UiText text={"Open WhatsApp draft ↗"} /> </a>
          )}
          {ctx.whatsapp ? (
            <form className="space-y-3" onSubmit={schedule}>
              <Fields
                fields={[
                  ['due', 'Send at (device time)', 'datetime-local'],
                  ['consent', 'I consent to this reminder at ' + ctx.user.phone, 'checkbox', false, { required: true }],
                ]}
              />
              <Button disabled={!message.trim() || busy}><UiText text={"Schedule reminder"} /></Button>
            </form>
          ) : (
            <p> <UiText text={"Automatic delivery unavailable."} />{' '}
              <Link className="underline" to="/app/settings"> <UiText text={"Review profile"} /> </Link>
            </p>
          )}
          {ctx.reminders.map((r) => (
            <div key={r._id} className="flex items-center gap-3 flex-wrap">
              {r.subject} · {new Date(r.due).toLocaleString()} · {r.state === 'sent' ? <UiText text={"Accepted by provider"} /> : r.state}
              <Button
                size="sm"
                variant="ghost"
                disabled={busy || r.state === 'processing'}
                onClick={() => run(() => request('reminders/' + r._id, 'DELETE'), 'Removed')}
              >
                {r.state === 'scheduled' ? <UiText text={"Cancel"} /> : <UiText text={"Remove"} />}
              </Button>
            </div>
          ))}
        </Card>
      )}
    </>
  )
}

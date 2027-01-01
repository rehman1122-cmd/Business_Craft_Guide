import { UiText, useI18n } from '../../context/I18nContext'
import { useState } from 'react'
import { Button, Field, inputClass, Panel } from '../../components/ui'
import { todayPK } from './finance'
export function Card({ title, help, children }) {
  return (
    <Panel className="min-w-0 p-5 space-y-4">
      <div>
        <h2 className="font-serif text-2xl text-pine dark:text-sand">{title}</h2>
        {help && <p className="mt-1 leading-relaxed">{help}</p>}
      </div>
      {children}
    </Panel>
  )
}
export function Metric({ label, children }) {
  return (
    <div className="min-w-0 rounded-2xl bg-pine/[.06] dark:bg-white/10 p-4">
      <div className="text-xs font-medium">{label}</div>
      <div className="mt-1 font-semibold text-lg tabular-nums">{children}</div>
    </div>
  )
}
export function Fields({ fields, initial = {} }) {
  const { tr } = useI18n()
  return fields.map(([name, label, type = 'text', base, extra = {}]) => {
    const value = initial[name] ?? base ?? (type === 'date' ? todayPK() : '')
    const { localizeLabel = true, ...inputOptions } = extra
    const props = { name, defaultValue: value, required: true, className: inputClass, ...inputOptions }
    if (type === 'checkbox')
      return (
        <label key={name} className="flex items-center gap-2">
          <input type="checkbox" name={name} defaultChecked={Boolean(value)} {...extra} />
          {localizeLabel ? tr(label) : label}
        </label>
      )
    return (
      <Field key={name} label={label} localize={localizeLabel}>
        {Array.isArray(type) ? (
          <select {...props}>
            {type.map((o) => (
              <option key={o} value={o}>
                {tr(o)}
              </option>
            ))}
          </select>
        ) : type === 'textarea' ? (
          <textarea rows={3} maxLength={800} {...props} />
        ) : (
          <input {...(type === 'number' ? { min: 0, max: 1e9, step: 1 } : { maxLength: 120 })} {...props} type={type} />
        )}
      </Field>
    )
  })
}
export function RecordBook({ ctx, kind, title, help, fields, display, extra }) {
  const { entries, editable, busy, change, space } = ctx
  const [edit, setEdit] = useState(null)
  const items = entries.filter((e) => e.kind === kind).reverse()
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget,
      values = new FormData(form)
    const body = { kind }
    for (const [name, , type] of fields) {
      const v = values.get(name)
      body[name] = type === 'checkbox' ? Boolean(v) : type === 'number' ? Number(v) : v
    }
    if (await change(body, edit?.id, edit?.version)) {
      form.reset()
      setEdit(null)
    }
  }
  return (
    <Card title={title} help={help}>
      {editable && (
        <form key={edit?.id || 'new'} onSubmit={submit} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Fields fields={fields} initial={edit || {}} />
          <div className="flex items-end gap-2">
            <Button disabled={busy}>{edit ? <UiText text={"Save changes"} /> : 'Add ' + title.toLowerCase()}</Button>
            {edit && (
              <Button type="button" variant="ghost" onClick={() => setEdit(null)}>
                <UiText text="Cancel" />
              </Button>
            )}
          </div>
        </form>
      )}
      {extra}
      <div className="divide-y divide-line dark:divide-white/20">
        {items.length ? (
          items.map((item) => (
            <div key={item.id} className="py-3 flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0 flex-1">
                <strong>{item.name}</strong>
                <div className="mt-1 leading-relaxed">{display(item)}</div>
                <small><UiText text={"Last update by"} /> {item.by}</small>
              </div>
              {editable && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setEdit({ ...item, version: space.version })}
                  >
                    <UiText text="Edit" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        window.confirm('Remove ' + item.name + '?') &&
                        (await change(null, item.id)) &&
                        edit?.id === item.id
                      )
                        setEdit(null)
                    }}
                  > <UiText text={"Remove"} /> </Button>
                </div>
              )}
            </div>
          ))
        ) : (
          <p><UiText text={"No records yet."} /></p>
        )}
      </div>
    </Card>
  )
}

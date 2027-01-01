import { UiText } from '../../context/I18nContext'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '../../api'
import { Button } from '../../components/ui'
import { Card, RecordBook, Fields, Metric } from './Controls'
import { demandReport, pkr, todayPK } from './finance'
function Report({ rows, price }) {
  const d = demandReport(rows, price)
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      <Metric label="Willing buyers">
        {d.positive} / {d.n}
      </Metric>
      <Metric label={'Buyers at ' + pkr(price)}>
        {d.atPrice} / {d.n}
      </Metric>
      <Metric label="Median willingness to pay">{d.n ? pkr(d.median) : '—'}</Metric>
      <Metric label="Pre-order interest">{d.orders}</Metric>
    </div>
  )
}
export function Research(ctx) {
  const { mine, surveys, busy, run } = ctx
  const interviews = ctx.entries.filter((e) => e.kind === 'interview')
  async function create(e) {
    e.preventDefault()
    const form = e.currentTarget,
      values = new FormData(form)
    if (
      await run(
        () =>
          api('/studio/surveys', {
            method: 'POST',
            body: {
              title: values.get('title'),
              questions: values
                .get('questions')
                .split('\n')
                .map((q) => q.trim())
                .filter(Boolean),
              price: Number(values.get('price')),
            },
          }),
        'Survey published'
      )
    )
      form.reset()
  }
  return (
    <>
      {mine && (
        <>
          <Card
            title="Test demand"
            help="Write one question per line, up to five. Anyone with the link can respond. Ask about recent purchases and current alternatives."
          >
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={create}>
              <Fields
                fields={[
                  ['title', 'Survey title'],
                  ['price', 'Target price in PKR', 'number'],
                  [
                    'questions',
                    'Questions',
                    'textarea',
                    'What do you use today?\nWhat would make you switch?',
                    { maxLength: 1004 },
                  ],
                ]}
              />
              <div className="flex items-end">
                <Button disabled={busy}><UiText text={"Publish survey"} /></Button>
              </div>
            </form>
          </Card>
          {surveys.map((s) => {
            const url = window.location.origin + '/survey/' + s.token
            return (
              <Card
                key={s._id}
                title={s.title}
                help={
                  (s.open ? 'Open' : 'Closed') +
                  ' · ' +
                  s.responses.length +
                  '/500 anonymous responses. Purchase intent is unverified.'
                }
              >
                <Report rows={s.responses} price={s.price} />
                {s.open && (
                  <div className="flex flex-wrap gap-4 items-center">
                    <div className="bg-white p-3">
                      <QRCodeSVG title="Survey QR code" value={url} size={112} />
                    </div>
                    <a className="flex-1 min-w-40 underline" href={url} target="_blank" rel="noreferrer">
                      {url}
                    </a>
                  </div>
                )}
                <details>
                  <summary className="cursor-pointer"><UiText text={"Read responses"} /></summary>
                  {s.responses.map((r) => (
                    <div key={r._id} className="mt-3 space-y-2 border-t pt-2">
                      <strong>
                        {r.intent} · {pkr(r.price)}
                      </strong>
                      {r.answers.map((a, i) => (
                        <p key={i}>
                          {s.questions[i]} · {a}
                        </p>
                      ))}
                    </div>
                  ))}
                </details>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy}
                    variant="secondary"
                    onClick={() =>
                      run(() => api('/studio/surveys/' + s._id, { method: 'PATCH', body: { open: !s.open } }))
                    }
                  >
                    {s.open ? <UiText text={"Close survey"} /> : <UiText text={"Reopen survey"} />}
                  </Button>
                  <Button
                    disabled={busy}
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm('Delete this survey and all its responses?'))
                        run(() => api('/studio/surveys/' + s._id, { method: 'DELETE' }), 'Deleted')
                    }}
                  > <UiText text={"Delete survey"} /> </Button>
                </div>
              </Card>
            )
          })}
        </>
      )}
      <RecordBook
        ctx={ctx}
        kind="interview"
        title="Interview"
        help="Use an alias or customer segment. Avoid personal data."
        fields={[
          ['name', 'Customer segment'],
          ['date', 'Interview date', 'date', todayPK(), { max: todayPK() }],
          ['price', 'Willing to pay in PKR', 'number'],
          ['intent', 'Purchase intent', ['No', 'Maybe', 'Buy', 'Pre-order']],
          ['notes', 'Findings', 'textarea'],
        ]}
        display={(e) => (
          <>
            {e.date} · {e.intent} · {pkr(e.price)} · {e.notes}
          </>
        )}
        extra={
          interviews.length > 0 && (
            <Report rows={interviews} price={ctx.mine && ctx.model ? ctx.model.result.pricePerUnit : 0} />
          )
        }
      />
      <RecordBook
        ctx={ctx}
        kind="competitor"
        title="Competitor"
        help="Compare the same unit and customer segment. Record one reason a buyer would switch."
        fields={[
          ['name', 'Competitor name'],
          ['channel', 'Sales channel'],
          ['price', 'Price in PKR', 'number'],
          ['strength', 'Strength'],
          ['weakness', 'Weakness'],
          ['difference', 'Our advantage'],
        ]}
        display={(e) => (
          <>
            {pkr(e.price)} · {e.channel}
            {ctx.mine && ctx.model ? ' · Our price difference ' + pkr(ctx.model.result.pricePerUnit - e.price) : ''}
            <br /> <UiText text={"Strength ·"} /> {e.strength}
            <br /> <UiText text={"Weakness ·"} /> {e.weakness}
            <br /> <UiText text={"Our advantage ·"} /> {e.difference}
          </>
        )}
      />
    </>
  )
}

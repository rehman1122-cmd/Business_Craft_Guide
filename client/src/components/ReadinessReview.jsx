import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Printer, CheckCircle2, Circle } from 'lucide-react'
import { Button, inputClass } from './ui'
import { printDraft } from '../lib/printDraft'

export function ReadinessReview({ summary }) {
  const [choice, setChoice] = useState('')
  const { checks, scenarios, readinessIndex, readinessTier, scoreBreakdown } = summary
  const remaining = checks.filter((check) => !check.met)
  const projection = scenarios.find((s) => s.label === choice)
  const date = new Date(summary.assessedAt).toLocaleString('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Karachi',
  })
  function print() {
    const lines = [
      summary.profile?.businessName || 'Business profile pending',
      date + ' PKT',
      '',
      readinessIndex + '/100 · ' + readinessTier,
      '',
      'Score breakdown',
      ...scoreBreakdown.map((s) => s.label + '   ' + s.score + '/' + s.max),
      '',
      'Evidence review',
      ...checks.map((c) => (c.met ? 'Met — ' : 'Open — ') + c.label + ' (' + c.detail + ')'),
      '',
      'Next actions',
      ...(summary.actions.length ? summary.actions.map((a) => a.label) : ['Review the records each month.']),
      '',
      'Based on self-reported information. Scheduled payments and hypothetical results are excluded. This is a planning aid.',
    ]
    printDraft('Business readiness review', lines.join('\n'))
  }
  return (
    <section className="mt-5 border-t border-line pt-4 dark:border-white/20" aria-label="Readiness review">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl">Readiness review</h3>
          <p className="text-xs mt-1">
            {checks.length - remaining.length} of {checks.length} conditions met · {date} PKT
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={print}>
          <Printer size={15} aria-hidden />
          Print review or save PDF
        </Button>
      </div>
      <details className="mt-3">
        <summary className="text-sm cursor-pointer font-semibold">
          {remaining.length ? 'See what is missing (' + remaining.length + ')' : 'Review all conditions'}
        </summary>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {[...remaining, ...checks.filter((c) => c.met)].map((c) => (
            <li key={c.label} className="rounded-xl border border-line dark:border-white/15 p-3 text-sm">
              <div className="flex items-start gap-2">
                {c.met ? (
                  <CheckCircle2 size={16} aria-hidden className="mt-1 shrink-0" />
                ) : (
                  <Circle size={16} aria-hidden className="mt-1 shrink-0" />
                )}
                <div>
                  <Link to={c.to} className="underline">
                    {c.label}
                  </Link>
                  <p className="mt-1 text-xs">
                    {c.met ? 'Met' : 'Open'} · {c.detail}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </details>
      {scenarios.length > 0 && (
        <div className="mt-4 rounded-2xl bg-pine/5 dark:bg-white/5 p-4">
          <label htmlFor="readiness-scenario" className="font-semibold text-sm">
            What would change my score?
          </label>
          <select
            className={inputClass + ' mt-2 w-full min-w-0 max-w-full text-sm'}
            id="readiness-scenario"
            value={projection?.label || ''}
            onChange={(e) => setChoice(e.target.value)}
          >
            <option value="">Choose one hypothetical change</option>
            {scenarios.map((s) => (
              <option key={s.label} value={s.label}>
                {s.label}
              </option>
            ))}
          </select>
          <div aria-live="polite">
            {projection && (
              <div className="mt-3 space-y-1">
                <p className="text-lg font-semibold">
                  Current {readinessIndex}/100 → Projected {projection.score}/100
                </p>
                <p className="text-sm">
                  {projection.tier} · {projection.remaining.length} conditions still open
                </p>
                {projection.remaining.length > 0 && (
                  <ul className="list-disc pl-5 text-xs">
                    {projection.remaining.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <p className="text-xs mt-2">
            Each estimate starts from your saved records. This preview changes neither your records nor your printed
            score.
          </p>
        </div>
      )}
    </section>
  )
}

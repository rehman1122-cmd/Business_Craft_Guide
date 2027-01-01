import { UiText, useI18n } from '../context/I18nContext'
import { useRef, useState } from 'react'
import { Printer, RotateCcw } from 'lucide-react'
import { Button, Field, inputClass } from './ui'
import { printPage } from '../lib/printDraft'
import './report.css'

const accents = { Forest: '#165542', Ink: '#252c3a', Ocean: '#1e5075', Clay: '#873f2e' }
const headings = new Set([
  'Objective',
  'Customers and offer',
  'Sales channels',
  'Evidence and finances',
  'Competition',
  'Operations',
  'Risks and next actions',
])

function ReportBody({ body }) {
  return body.split(/\r?\n/).map((line, index) => {
    if (!line.trim()) return <div key={index} className="report-space" />
    const section = /^#{1,4}\s+/.test(line) || headings.has(line)
    const Tag = section ? 'h3' : 'p'
    const text = line.replace(/^#{1,4}\s+/, '').replace(/^[-*]\s+/, '• ')
    return (
      <Tag dir="auto" key={index}>
        {text.split(/(\*\*[^*]+\*\*)/).map((part, i) => (i % 2 ? <strong key={i}>{part.slice(2, -2)}</strong> : part))}
      </Tag>
    )
  })
}

export function ReportEditor({ title, body, onSave, onDownload, busy = false }) {
  const { tr: translateStaticUi } = useI18n()
  const [name, setName] = useState(title)
  const [draft, setDraft] = useState(body)
  const [byline, setByline] = useState('')
  const [accent, setAccent] = useState('Forest')
  const [dated, setDated] = useState(false)
  const [error, setError] = useState('')
  const page = useRef(null)
  const ready = Boolean(name.trim() && draft.trim())
  const changed = name !== title || draft !== body || byline || dated || accent !== 'Forest'
  function reset() {
    if (!window.confirm('Restore the original draft and remove your edits?')) return
    setName(title)
    setDraft(body)
    setByline('')
    setDated(false)
    setAccent('Forest')
    setError('')
  }
  function print() {
    setError('')
    try {
      printPage(page.current.cloneNode(true))
    } catch {
      setError('The print window could not open. Your draft is still here.')
    }
  }
  return (
    <section aria-label={translateStaticUi("PDF editor")} className="min-w-0 space-y-4 border-t border-line pt-5 dark:border-white/15">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl"><UiText text={"Edit your document"} /></h2>
        <Button size="sm" variant="ghost" disabled={!changed} onClick={reset}>
          <RotateCcw size={14} /> <UiText text={"Restore original"} /> </Button>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Field label="Draft title">
            <input
              dir="auto"
              className={inputClass}
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Editable draft" hint="Start a line with ## for a heading. Use **bold** for emphasis.">
            <textarea
              dir="auto"
              className={inputClass + ' resize-y leading-6'}
              rows={12}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </Field>
          <Field label="Prepared by (optional)">
            <input
              dir="auto"
              className={inputClass}
              value={byline}
              maxLength={100}
              onChange={(e) => setByline(e.target.value)}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-4">
            <Field label="Accent colour">
              <select className={inputClass} value={accent} onChange={(e) => setAccent(e.target.value)}>
                {Object.keys(accents).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={dated} onChange={(e) => setDated(e.target.checked)} /> <UiText text={"Show today’s date"} /> </label>
          </div>
        </div>
        <div className="min-w-0 rounded-2xl bg-black/5 p-3 dark:bg-white/10">
          <div className="mb-3 flex flex-wrap justify-between gap-2 px-1 text-xs">
            <strong><UiText text={"Print preview"} /></strong>
            <span>{draft.trim().split(/\s+/).filter(Boolean).length} <UiText text={"words"} /></span>
          </div>
          <div
            className="max-h-[36rem] overflow-y-auto rounded-sm shadow-sm"
            tabIndex={0}
            role="region"
            aria-label={translateStaticUi("Document preview")}
          >
            <article ref={page} className="report-paper" style={{ '--report-accent': accents[accent] }}>
              <header>
                <h2 dir="auto">{name}</h2>
                {(byline.trim() || dated) && (
                  <div className="report-credit">
                    {byline.trim() && <span dir="auto">{byline}</span>}
                    {dated && (
                      <span>
                        {new Date().toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          timeZone: 'Asia/Karachi',
                        })}
                      </span>
                    )}
                  </div>
                )}
              </header>
              <ReportBody body={draft} />
            </article>
          </div>
        </div>
      </div>
      <p className="text-xs leading-5">
        {onSave
          ? <UiText text={"Shared documents keep the title and text. Colour, author and date appear only in the PDF."} />
          : <UiText text={"Editing this copy leaves your roadmap answers unchanged."} />}{' '} <UiText text={"Choose “Save as PDF” in the print window."} /> </p>
      {!ready && <p role="alert"><UiText text={"Add a title and some text to continue."} /></p>}
      {onSave && draft.length > 16000 && (
        <p role="alert"><UiText text={"Shorten the draft to 16,000 characters to share it. You can still print the full copy."} /></p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button disabled={!ready} onClick={print}>
          <Printer size={16} />
          <UiText text="Print or save PDF" />
        </Button>
        {onDownload && (
          <Button variant="ghost" disabled={!ready} onClick={() => onDownload(name, draft)}> <UiText text={"Download text"} /> </Button>
        )}
        {onSave && (
          <Button
            variant="secondary"
            disabled={busy || !ready || draft.length > 16000}
            onClick={() => onSave(name, draft)}
          > <UiText text={"Save to shared documents"} /> </Button>
        )}
      </div>
    </section>
  )
}

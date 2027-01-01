import { UiText } from '../../context/I18nContext'
import { api } from '../../api'
import { useAdvisorLanguage } from '../../lib/advisorLanguage'
import { ReportEditor } from '../../components/ReportEditor'
import { printDraft } from '../../lib/printDraft'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Field, inputClass } from '../../components/ui'
import { Card, Fields, RecordBook } from './Controls'
import { advice, documentDraft, evidenceText, fundingMatch } from './guidance.js'
import { pkr, todayPK } from './finance'
function Source({ to, children }) {
  return (
    <a className="underline" href={to} rel="noreferrer" target="_blank">
      {children} ↗
    </a>
  )
}
export function Funding(ctx) {
  const [match, setMatch] = useState(null),
    [entity, setEntity] = useState(ctx.summary.profile?.entityType?.includes('Sole') ? 'Individual' : 'Company')
  const [quotes, setQuotes] = useState(null)
  const checklist = [
    ...(entity === 'Company' ? ['Check name availability and incorporation with SECP'] : []),
    'Confirm FBR Iris registration and tax status',
    'Check sales tax and provincial requirements',
    'Confirm local permits in ' + (ctx.model?.region?.name || ctx.summary.profile?.region || 'your city'),
    ...(ctx.model?.businessModel?.regulatoryChecklist || []).filter(
      (step) => entity === 'Company' || !step.includes('SECP')
    ),
  ]
  function screen(e) {
    e.preventDefault()
    const answers = Object.fromEntries(new FormData(e.currentTarget))
    setMatch(fundingMatch({ ...answers, age: Number(answers.age), amount: Number(answers.amount) }))
  }
  function compare(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setQuotes(
      ['bank', 'sale', 'lease'].map(
        (key) => Number(form.get(key)) * Number(form.get('months')) + Number(form.get(key + 'extra'))
      )
    )
  }
  return (
    <>
      <Card
        title="Funding eligibility"
        help="Preliminary checks for individual borrowers and startups. Verify conditions, current availability and documents with the provider. The result is not a lending decision."
      >
        <form onSubmit={screen} onChange={() => setMatch(null)} className="grid gap-4 sm:grid-cols-2">
          <Fields
            fields={[
              ['age', 'Applicant age', 'number', '', { min: 1, max: 120 }],
              [
                'amount',
                'Business loan requested in PKR',
                'number',
                ctx.model?.result.totalInvestment || 300000,
                { min: 1 },
              ],
              ['resident', 'Resident Pakistani citizen with CNIC', 'checkbox'],
              ['government', 'Government employee', 'checkbox'],
              ['tech', 'IT or e-commerce venture', 'checkbox'],
              ['matric', 'Matriculation or equivalent', 'checkbox'],
              ['incorporated', 'Incorporated in Pakistan within 10 years', 'checkbox'],
              ['filer', 'Active FBR filer', 'checkbox'],
              ['innovative', 'Innovative or scalable business', 'checkbox'],
              ['investor', 'Private investment committed or advanced', 'checkbox'],
              ['previous', 'Previously funded by Pakistan Startup Fund', 'checkbox'],
            ]}
          />
          <div>
            <Button><UiText text={"Check eligibility"} /></Button>
          </div>
        </form>
        {match && (
          <div role="status" className="space-y-4 rounded-2xl bg-pine/5 p-4 dark:bg-white/10">
            <h3 className="font-semibold"><UiText text={"PM Youth Business & Agriculture Loan"} /></h3>
            <p>
              {match.failures.join(' ') ||
                'Potential Tier ' + match.tier + ' match. Confirm equity, guarantees and sector rules with a bank.'}
            </p>
            <h3 className="font-semibold"><UiText text={"Ignite Pakistan Startup Fund"} /></h3>
            <p>
              {match.grant.join(' ') ||
                'Potential match. Verify the grant size and round structure. Prepare a term sheet, incorporation and tax records.'}
            </p>
          </div>
        )}
        <p> <UiText text={"Criteria reviewed 18 Dec 2026 ·"} /> <Source to="https://pmybals.pmyp.gov.pk/"><UiText text={"PM Youth Programme"} /></Source> ·{' '}
          <Source to="https://www.sbp.org.pk/circulars/ihsmefd-circular-no-12-of-2022"><UiText text={"SBP eligibility"} /></Source> ·{' '}
          <Source to="https://www.sbp.org.pk/circulars/shsfd-circular-no-10-of-2026"><UiText text={"SBP Tier 4 update"} /></Source> ·{' '}
          <Source to="https://ignite.org.pk/pakistan-startup-fund/"><UiText text={"Ignite"} /></Source>
        </p>
        <Link className="underline" to="/app/compliance"> <UiText text={"Track grant applications →"} /> </Link>
      </Card>
      <Card
        title="Compare financing quotes"
        help="Use written offers for the same asset and term. Murabaha is a disclosed cost-plus sale. Ijarah is a lease. Include upfront costs, fees and any final buyout. Verify ownership and Shariah terms with the provider."
      >
        <form onSubmit={compare} onChange={() => setQuotes(null)} className="grid gap-3 sm:grid-cols-2">
          <Fields
            fields={[
              ['months', 'Term in months', 'number', 12, { min: 1, max: 360 }],
              ...[
                ['bank', 'Loan'],
                ['sale', 'Murabaha'],
                ['lease', 'Ijarah'],
              ].flatMap(([key, label]) => [
                [key, label + ' monthly PKR', 'number'],
                [key + 'extra', label + ' other payments PKR', 'number', 0],
              ]),
            ]}
          />
          <div className="self-end">
            <Button><UiText text={"Compare totals"} /></Button>
          </div>
        </form>
        {quotes && (
          <p> <UiText text={"Nominal cash paid · Loan"} /> {pkr(quotes[0])} <UiText text={"· Murabaha"} /> {pkr(quotes[1])} <UiText text={"· Ijarah"} /> {pkr(quotes[2])}<UiText text={". Excludes time value and any unquoted charges."} /> </p>
        )}
        <Source to="https://www.sbp.org.pk/faqs/faqs-islamic-banking"><UiText text={"SBP Islamic banking guidance"} /></Source>
      </Card>
      <Card
        title="Registration checklist"
        help="Confirm which steps apply to your location and activity. Ticking a box only records your own progress."
      >
        <Field label="Structure">
          <select value={entity} onChange={(e) => setEntity(e.target.value)} className={inputClass}>
            <option value={"Individual"}><UiText text={"Individual"} /></option>
            <option value={"Company"}><UiText text={"Company"} /></option>
          </select>
        </Field>
        {[...new Set(checklist)].map((name) => {
          const row = ctx.entries.find((e) => e.kind === 'check' && e.name === name)
          return (
            <label key={name} className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={row?.done || false}
                disabled={ctx.busy}
                onChange={(e) => ctx.change({ kind: 'check', name, done: e.target.checked }, row?.id)}
              />
              {name}
            </label>
          )
        })}
        <p>
          <Source to="https://www.secp.gov.pk/company-formation/registration-of-company/"><UiText text={"SECP registration"} /></Source> ·{' '}
          <Source to="https://iris.fbr.gov.pk/NewRegistration"><UiText text={"FBR Iris"} /></Source>
        </p>
      </Card>
    </>
  )
}
function download(name, body) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob(['\uFEFF' + body], { type: 'text/plain;charset=utf-8' }))
  link.href = url
  link.download = name.replace(/[^\p{L}\p{N} -]/gu, '_') + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function Documents({ ctx }) {
  return (
    <RecordBook
      ctx={ctx}
      kind="document"
      title="Document"
      fields={[
        ['name', 'Document title'],
        ['body', 'Contents', 'textarea', '', { maxLength: 16000, rows: 6 }],
      ]}
      help="These documents are visible to workspace members."
      display={(e) => (
        <details>
          <summary className="cursor-pointer"><UiText text={"View document"} /></summary>
          <p dir="auto" className="my-3 whitespace-pre-wrap">
            {e.body}
          </p>
          <Button size="sm" variant="secondary" onClick={() => download(e.name, e.body)}>
            <UiText text="Download" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => printDraft(e.name, e.body)}>
            <UiText text="Print or save PDF" />
          </Button>
        </details>
      )}
    />
  )
}
export function Plans(ctx) {
  const { studioLanguage: language, setLanguage } = useAdvisorLanguage()
  const [original, setOriginal] = useState(null),
    [question, setQuestion] = useState(''),
    [reply, setReply] = useState(''),
    [type, setType] = useState('Business plan')
  const { details } = evidenceText(ctx)
  const tip = advice(ctx, language)
  function generate(e) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget))
    setOriginal({
      title: type + ' ' + form.reference,
      body: documentDraft(ctx, type, form),
      id: (original?.id || 0) + 1,
    })
  }
  function ask(plan) {
    ctx.run(async () => {
      const task = plan
        ? 'Draft a practical business plan with an executive summary, target audience, offer, competitors, sales channels, operating plan, financial assumptions, risks and 30-day milestones.'
        : question
      const result = await api('/advisor/chat', {
        method: 'POST',
        timeoutMs: 65000,
        body: {
          language,
          message: `${task}\nUse the following workspace data only as evidence. Distinguish unknowns and estimates. Never invent verified figures.\n${details.slice(0, 1600)}`,
        },
      })
      if (result.provider === 'Business Craft Advisor') {
        if (!plan) setReply(tip)
        return { notice: 'AI provider unavailable. The local guide and template generator work without AI.' }
      }
      if (plan) {
        setOriginal({ title: 'Business plan ' + todayPK(), body: result.text, id: (original?.id || 0) + 1 })
      } else setReply(result.text)
      return { notice: 'Generated by ' + result.provider + '. Review before use.' }
    })
  }
  return (
    <>
      <Card
        title="Personal business advisor"
        help="The local suggestion uses your cash book, model, stock and research. AI requests send the summary below, your venture profile and your question to the configured provider."
      >
        <Field label="Response language">
          <select
            className={inputClass}
            disabled={ctx.busy}
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value)
              setReply('')
            }}
          >
            <option value={"English"}><UiText text={"English"} /></option>
            <option value={"Urdu"}><UiText text={"Urdu"} /></option>
            <option value={"Roman Urdu"}><UiText text={"Roman Urdu"} /></option>
          </select>
        </Field>
        <p dir="auto" className="rounded-2xl bg-pine/5 p-4 dark:bg-white/10">
          {tip}
        </p>
        <details>
          <summary className="cursor-pointer"><UiText text={"Review summary sent to AI"} /></summary>
          <p className="mt-2 whitespace-pre-wrap">{details}</p>
        </details>
        <Field label="Your question">
          <textarea
            className={inputClass}
            dir="auto"
            value={question}
            maxLength={900}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button disabled={ctx.busy || !question.trim()} onClick={() => ask(false)}> <UiText text={"Ask with AI"} /> </Button>
          <Button disabled={ctx.busy} variant="secondary" onClick={() => ask(true)}> <UiText text={"Generate AI business plan"} /> </Button>
        </div>
        {reply && (
          <p dir="auto" className="whitespace-pre-wrap">
            {reply}
          </p>
        )}
      </Card>
      <Card
        title="Document generator"
        help="Choose a template, then edit the draft and preview your PDF. Check prices, tax and payment details before sharing."
      >
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={generate}>
          <Field label="Document type">
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {['Business plan', 'Invoice', 'Quotation', 'Purchase order', 'Receipt'].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Field>
          <Fields
            fields={[
              ['reference', 'Reference', 'text', todayPK(), { maxLength: 80 }],
              ...(type === 'Business plan'
                ? []
                : [
                    ['party', 'Customer or supplier'],
                    ['item', 'Product or service'],
                    ['quantity', 'Quantity', 'number', 1, { min: 1, max: 1e6 }],
                    ['price', 'Unit price in PKR', 'number', ctx.model?.result.pricePerUnit, { max: 1e8 }],
                    ['due', type === 'Receipt' ? 'Payment date' : 'Due or validity date', 'date'],
                  ]),
              ['terms', 'Notes or terms', 'textarea', '', { required: false }],
            ]}
          />
          <div className="self-end">
            <Button><UiText text={"Create draft"} /></Button>
          </div>
        </form>
        {original && (
          <ReportEditor
            key={original.id}
            title={original.title}
            body={original.body}
            busy={ctx.busy}
            onDownload={download}
            onSave={(name, body) => ctx.change({ kind: 'document', name, body })}
          />
        )}
      </Card>
      <Documents ctx={ctx} />
    </>
  )
}

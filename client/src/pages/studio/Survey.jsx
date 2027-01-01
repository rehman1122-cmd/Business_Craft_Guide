import { LanguageToggle } from '../../components/LanguageToggle'
import { useI18n, UiText } from '../../context/I18nContext'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '../../components/ui'
import { API_BASE_URL } from '../../api'
import { Card, Fields } from './Controls'
import { pkr } from './finance'
export default function Survey() {
  const { token } = useParams()
  const { tr, lang } = useI18n()
  const [survey, setSurvey] = useState(null),
    [done, setDone] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const url = API_BASE_URL + '/studio/survey/' + encodeURIComponent(token)
  useEffect(() => {
    const controller = new AbortController()
    setDone(false)
    setSurvey(null)
    setError('')
    fetch(url, { signal: controller.signal, credentials: 'omit' })
      .then(async (r) => {
        if (!r.ok) throw Error('This survey is unavailable.')
        setSurvey(await r.json())
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message)
      })
    return () => controller.abort()
  }, [url])
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: survey.questions.map((_, i) => form.get('q' + i)),
          intent: form.get('intent'),
          price: Number(form.get('price')),
        }),
      })
      if (!response.ok) throw Error((await response.json()).message || 'Could not save your response.')
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="min-h-screen bg-sand px-4 py-12 text-ink dark:bg-[#0d1710] dark:text-sand">
      <div className="mx-auto max-w-xl space-y-4 [overflow-wrap:anywhere]">
        <div className="flex justify-end">
          <LanguageToggle />
        </div>
        <h1 className="text-center font-serif text-3xl"><UiText text={"Business Craft Guide"} /></h1>
        {error && <p role="alert">{error}</p>}
        {done ? (
          <p role="status">{tr('Thank you. Your response was saved.')}</p>
        ) : survey ? (
          <Card
            title={survey.title}
            help={
              lang === 'ur'
                ? 'مجوزہ قیمت ' +
                  pkr(survey.price) +
                  '۔ منتظم آپ کے جوابات پڑھ سکتا ہے۔ ذاتی معلومات شامل نہ کریں۔ پری آرڈر صرف دلچسپی کا اظہار ہے؛ کوئی ادائیگی یا آرڈر نہیں لیا جائے گا۔'
                : 'Proposed price ' +
                  pkr(survey.price) +
                  '. The organizer can read your answers. Leave out personal information. Pre-order means interest only. No payment or order will be taken.'
            }
          >
            <form onSubmit={submit} className="space-y-4">
              <Fields
                fields={[
                  ...survey.questions.map((q, i) => [
                    'q' + i,
                    q,
                    'textarea',
                    '',
                    { maxLength: 400, localizeLabel: false },
                  ]),
                  ['price', tr('Maximum you would pay in PKR'), 'number'],
                  ['intent', tr('Would you buy?'), ['No', 'Maybe', 'Buy', 'Pre-order']],
                ]}
              />
              <Button disabled={busy}>{tr('Submit anonymously')}</Button>
            </form>
          </Card>
        ) : (
          !error && <p>{tr('Opening survey…')}</p>
        )}
      </div>
    </main>
  )
}

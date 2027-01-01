import { UiText } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Calculator, Download, Trash2 } from 'lucide-react'
import { api, downloadWithAuth } from '../api'
import { ResultView } from '../components/ResultView'
import { BusinessModelSection } from '../components/BusinessModelSection'
import { Button, Notice, Panel } from '../components/ui'
import { Seo } from '../components/Seo'
import { useAuth } from '../context/AuthContext'
import { formatDate, formatExactPKR, formatPKR } from '../lib/format'

export function ModelDetail() {
  const { id } = useParams()
  const { token, user } = useAuth()
  const navigate = useNavigate()
  const [model, setModel] = useState(null)
  const [error, setError] = useState('')
  const [exportingPdf, setExportingPdf] = useState(false)

  useEffect(() => {
    api(`/capex/${id}`, { token })
      .then((data) => setModel(data.model))
      .catch((err) => setError(err.message))
  }, [id, token])

  async function remove() {
    if (!window.confirm('Delete this saved feasibility plan?')) return
    try {
      await api(`/capex/${id}`, { method: 'DELETE', token })
      navigate('/app/models')
    } catch (err) {
      setError(err.message)
    }
  }

  async function exportPdf() {
    setExportingPdf(true)
    setError('')
    try {
      const cleanName = String(model?.title || 'CapEx_Feasibility').replace(/[^a-zA-Z0-9_-]/g, '_')
      await downloadWithAuth(`/capex/${id}/export-pdf`, `${cleanName}_Feasibility.pdf`, { token })
    } catch (err) {
      setError(err.message || 'Failed to download CapEx PDF report')
    } finally {
      setExportingPdf(false)
    }
  }

  if (error) return <Notice>{error}</Notice>
  if (!model) return <p className="text-sm text-ink/60 dark:text-sand/50"><UiText text={"Opening your plan…"} /></p>

  const canDelete = user.role === 'admin' || user.id === model.owner?.id
  const res = model.result || {}

  return (
    <div className="space-y-4">
      <Seo
        title={`${model.title} | Business Craft Guide`}
        description={`${model.sectorName} CapEx feasibility projection for ${model.region?.name || 'Pakistan'}.`}
        path={`/app/models/${id}`}
        noindex
      />
      <Link to="/app/models" className="text-sm text-pine hover:underline dark:text-moss"> <UiText text={"← Back to Saved Plans"} /> </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded-full bg-pine/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-pine dark:bg-moss/20 dark:text-moss">
            {model.facilitySize} <UiText text={"Scale ·"} /> {model.sectorName}
          </span>
          <h1 className="mt-2 font-serif text-4xl text-pine dark:text-green-100">{model.title}</h1>
          <p className="mt-1 text-sm text-ink/60 dark:text-sand/50">
            {model.region?.name}, {model.region?.province} <UiText text={"· Prepared by"} /> {model.owner?.name} ·{' '}
            {formatDate(model.createdAt)}
          </p>
          {model.notes ? <p className="mt-3 max-w-2xl text-sm text-ink/75 dark:text-sand/65">{model.notes}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={exportPdf} disabled={exportingPdf}>
            <Download size={14} className={exportingPdf ? 'animate-bounce' : ''} />
            {exportingPdf ? <UiText text={"Generating PDF…"} /> : <UiText text={"Download Feasibility PDF"} />}
          </Button>
          <Link to="/app/lab">
            <Button variant="secondary">
              <Calculator size={14} /> <UiText text={"New Model in Lab"} /> </Button>
          </Link>
          {canDelete ? (
            <Button variant="danger" onClick={remove}>
              <Trash2 size={14} />
              <UiText text="Delete" />
            </Button>
          ) : null}
        </div>
      </div>

      {/* Operating Parameters Snapshot */}
      <Panel className="grid grid-cols-2 gap-3 p-4 text-xs sm:grid-cols-5">
        <div>
          <div className="uppercase tracking-wider text-ink/50 dark:text-sand/45"><UiText text={"Staffing"} /></div>
          <div className="mt-0.5 font-semibold text-ink dark:text-sand">{res.employees || 1} <UiText text={"FTE"} /></div>
        </div>
        <div>
          <div className="uppercase tracking-wider text-ink/50 dark:text-sand/45"><UiText text={"Avg Monthly Wage"} /></div>
          <div className="mt-0.5 font-semibold text-ink dark:text-sand">{formatPKR(res.avgSalary || 0)}</div>
        </div>
        <div>
          <div className="uppercase tracking-wider text-ink/50 dark:text-sand/45"><UiText text={"Utilization"} /></div>
          <div className="mt-0.5 font-semibold text-ink dark:text-sand">{res.utilization || 70}%</div>
        </div>
        <div>
          <div className="uppercase tracking-wider text-ink/50 dark:text-sand/45"><UiText text={"WC Cash Buffer"} /></div>
          <div className="mt-0.5 font-semibold text-ink dark:text-sand">{res.wcMonths || 3} <UiText text={"Months"} /></div>
        </div>
        <div>
          <div className="uppercase tracking-wider text-ink/50 dark:text-sand/45"><UiText text={"Unit Price"} /></div>
          <div className="mt-0.5 font-semibold text-ink dark:text-sand">
            {formatExactPKR(res.pricePerUnit || 0, 2)} / {res.unitLabel || 'unit'}
          </div>
        </div>
      </Panel>

      <ResultView result={model.result} title={model.title} />

      <BusinessModelSection
        activeLevel={model.facilitySize}
        levelProfile={model.levelProfile || res.levelProfile}
        businessModel={model.businessModel}
        sectorTitle={model.sectorName}
      />
    </div>
  )
}

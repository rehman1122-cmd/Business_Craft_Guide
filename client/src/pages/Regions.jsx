import { UiText } from '../context/I18nContext'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { Notice, Panel } from '../components/ui'
import { Seo } from '../components/Seo'

export function Regions() {
  const [regions, setRegions] = useState(null)
  const [error, setError] = useState('')
  const [province, setProvince] = useState('All')

  useEffect(() => {
    api('/regions')
      .then((data) => setRegions(data.regions))
      .catch((err) => setError(err.message))
  }, [])

  if (error) return <Notice>{error}</Notice>
  if (!regions)
    return (
      <p className="text-sm text-ink/60">
        <UiText text="Loading regions…" />
      </p>
    )

  const provinces = ['All', ...new Set(regions.map((region) => region.province))]
  const visible = regions
    .filter((region) => province === 'All' || region.province === province)
    .slice()
    .sort((a, b) => b.smeCount - a.smeCount)
  const max = Math.max(...visible.map((region) => region.smeCount), 1)

  return (
    <div>
      <Seo
        title="Regional Coverage | Business Craft Guide"
        description="SME outreach coverage and regional cluster profiles across Pakistan."
        path="/app/regions"
        noindex
      />
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink"><UiText text={"Regions & Coverage"} /></p>
      <h1 className="mt-1 font-serif text-4xl text-pine dark:text-green-100"><UiText text={"Regional Coverage"} /></h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/70 dark:text-sand/60"> <UiText text={"Engagement shows the number of founders reached through workshops, mentorship sessions, and community visits. Regions with low reach need the next scheduled outreach."} /> </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {provinces.map((name) => (
          <button
            key={name}
            onClick={() => setProvince(name)}
            className={`rounded-full px-3 py-1.5 text-sm ${province === name ? 'bg-pine text-sand' : 'border border-line bg-paper dark:border-white/15 dark:bg-white/8 dark:text-sand/80'}`}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {visible.map((region) => (
          <Panel key={region.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl dark:text-sand"><UiText text={region.name} /></h2>
                <p className="text-sm text-ink/55 dark:text-sand/50">
                  <UiText text={region.province} /> · {region.events} <UiText text={"activities"} /> </p>
              </div>
              {region.underserved ? (
                <span className="rounded-full bg-rust/10 px-2 py-1 text-xs font-semibold text-rust dark:bg-red-950/40 dark:text-red-300"> <UiText text={"Underserved"} /> </span>
              ) : null}
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-sand dark:bg-white/10">
              <div
                className="h-full rounded-full bg-pine"
                style={{ width: `${Math.max(6, (region.smeCount / max) * 100)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-sm">
              <span className="dark:text-sand">{region.smeCount.toLocaleString('en-PK')} <UiText text={"founders reached"} /></span>
              <span className="text-ink/55 dark:text-sand/50">
                {region.womenLedCount.toLocaleString('en-PK')} <UiText text={"women-led"} /> </span>
            </div>
            <ul className="mt-4 space-y-3">
              {region.clusters.length === 0 ? (
                <li className="text-sm text-ink/50 dark:text-sand/40"><UiText text={"No cluster profile on file."} /></li>
              ) : null}
              {region.clusters.map((cluster) => (
                <li key={cluster.id} className="rounded-2xl bg-sand px-3 py-3 text-sm dark:bg-white/8">
                  <div className="font-medium dark:text-sand">{cluster.name}</div>
                  <div className="text-ink/55 dark:text-sand/50">
                    {cluster.sector} · {cluster.smeCount.toLocaleString('en-PK')} <UiText text={"ventures ·"} />{' '}
                    {Math.round(cluster.formalizationRate * 100)}<UiText text={"% formalised"} /> </div>
                  <p className="mt-1 text-ink/70 dark:text-sand/60">{cluster.description}</p>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </div>
  )
}

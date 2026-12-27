import { Helmet } from 'react-helmet-async'
import { getSiteUrl } from '../config/site'

const DEFAULT_TITLE = 'Business Craft Guide — Digital Business & Startup Mentorship Platform'
const DEFAULT_DESCRIPTION =
  'Structured advisory and planning platform for Pakistani SMEs and startup founders: 4-stage roadmaps, CapEx feasibility modeling, mentor directory, and compliance tracking.'

export function Seo({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  path = '',
  ogType = 'website',
  canonicalUrl,
  noindex = false,
  structuredData = null,
}) {
  const siteUrl = getSiteUrl()
  const defaultOgImage = `${siteUrl}/favicon.svg`
  const url = canonicalUrl || `${siteUrl}${path}`
  const formattedTitle = title.includes('Business Craft Guide') ? title : `${title} | Business Craft Guide`

  return (
    <Helmet>
      <title>{formattedTitle}</title>
      <meta name="description" content={description} />
      <meta name="robots" content={noindex ? 'noindex, nofollow' : 'index, follow'} />
      {!noindex && <link rel="canonical" href={url} />}

      {/* Open Graph */}
      <meta property="og:site_name" content="Business Craft Guide" />
      <meta property="og:title" content={formattedTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content={ogType} />
      <meta property="og:image" content={defaultOgImage} />

      {/* Twitter Cards */}
      <meta name="twitter:card" content="summary" />
      <meta name="twitter:title" content={formattedTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={defaultOgImage} />

      {structuredData && <script type="application/ld+json">{JSON.stringify(structuredData)}</script>}
    </Helmet>
  )
}

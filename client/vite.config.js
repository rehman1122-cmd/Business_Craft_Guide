import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function seoPlugin() {
  return {
    name: 'seo-sitemap-generator',
    buildStart() {
      const siteUrl = (process.env.VITE_SITE_URL || process.env.SITE_URL || 'https://businesscraftguide.com').replace(
        /\/$/,
        ''
      )
      const lastmod = new Date().toISOString().split('T')[0]

      const robotsContent = [
        'User-agent: *',
        'Allow: /',
        'Allow: /toolkits',
        'Allow: /about',
        'Allow: /faq',
        'Allow: /contact',
        'Allow: /terms',
        'Allow: /privacy',
        'Allow: /refund-policy',
        'Disallow: /app/',
        'Disallow: /api/',
        '',
        `Sitemap: ${siteUrl}/sitemap.xml`,
        '',
      ].join('\n')

      const publicPages = [
        { loc: '', changefreq: 'weekly', priority: '1.0' },
        { loc: 'toolkits', changefreq: 'weekly', priority: '0.9' },
        { loc: 'about', changefreq: 'monthly', priority: '0.8' },
        { loc: 'faq', changefreq: 'monthly', priority: '0.8' },
        { loc: 'contact', changefreq: 'monthly', priority: '0.7' },
        { loc: 'terms', changefreq: 'monthly', priority: '0.5' },
        { loc: 'privacy', changefreq: 'monthly', priority: '0.5' },
        { loc: 'refund-policy', changefreq: 'monthly', priority: '0.5' },
      ]

      const sitemapUrls = publicPages
        .map(
          (p) => `  <url>
    <loc>${siteUrl}/${p.loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`
        )
        .join('\n')

      const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls}
</urlset>
`

      const publicDir = path.resolve(__dirname, 'public')
      fs.writeFileSync(path.join(publicDir, 'robots.txt'), robotsContent)
      fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapContent)
    },
  }
}

function serviceWorkerVersionPlugin() {
  return {
    name: 'sw-version-plugin',
    closeBundle() {
      const swDistPath = path.resolve(__dirname, 'dist/sw.js')
      if (fs.existsSync(swDistPath)) {
        let content = fs.readFileSync(swDistPath, 'utf8')
        const buildHash = 'v' + Date.now().toString(36)
        content = content.replace(/__BUILD_HASH__/g, buildHash)
        fs.writeFileSync(swDistPath, content)
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), seoPlugin(), serviceWorkerVersionPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5001',
    },
  },
})

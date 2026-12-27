import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import PDFDocument from 'pdfkit'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ARABIC_FONT_PATH = path.resolve(__dirname, '../fonts/NotoNaskhArabic-Regular.ttf')
const HAS_ARABIC_FONT = fs.existsSync(ARABIC_FONT_PATH)

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/

export function containsArabic(text) {
  return ARABIC_CHAR_REGEX.test(String(text || ''))
}

export function selectFont(text, defaultFont = 'Helvetica') {
  if (HAS_ARABIC_FONT && containsArabic(text)) {
    return 'NotoArabic'
  }
  return defaultFont
}

const INDUSTRY_LABELS = {
  saas: 'Technology & B2B SaaS',
  ecommerce: 'E-Commerce & Retail D2C',
  service: 'Professional & Local Services',
  manufacturing: 'Light Manufacturing & Garments',
  agri: 'Agriculture & AgriTech',
  health: 'Healthcare & Clinic',
  other: 'General Enterprise & SME',
}

const STAGE_LABELS = {
  idea: 'Idea Stage (Validating)',
  mvp: 'MVP Built (Testing Beta)',
  revenue: 'Revenue Generating (Scaling)',
}

const ENTITY_LABELS = {
  pvt_ltd: 'SECP Private Limited (Pvt. Ltd.)',
  llc_smc: 'Single Member Company (SMC-Pvt. Ltd.)',
  sole_prop: 'Sole Proprietorship',
}

const BUDGET_LABELS = {
  under500k: 'Under PKR 500,000',
  '500k_2m': 'PKR 500,000 - 2,000,000',
  '2m_5m': 'PKR 2,000,000 - 5,000,000',
  above5m: 'PKR 5,000,000+',
}

const CATEGORY_NAMES = {
  equipment: 'Machinery & Equipment',
  civil: 'Premises & Civil Works',
  furniture: 'Furniture & Fixtures',
  preoperating: 'Pre-Operating & Legal',
  vehicle: 'Commercial Vehicles',
}

const DEFAULT_STAGE_TITLES = {
  1: 'Validation & Problem-Solution Fit',
  2: 'Legal, Corporate Structuring & Tax',
  3: 'Financial Architecture & CapEx Feasibility',
  4: 'Go-To-Market & Traction Engine',
}

export function formatDomainLabel(type, rawValue, fallback = 'Not Specified') {
  const cleaned = sanitizeText(rawValue, 120)
  if (!cleaned) return fallback
  const key = cleaned.toLowerCase()
  const map =
    type === 'industry'
      ? INDUSTRY_LABELS
      : type === 'stage'
        ? STAGE_LABELS
        : type === 'entity'
          ? ENTITY_LABELS
          : type === 'budget'
            ? BUDGET_LABELS
            : null
  if (map && map[key]) return map[key]
  return cleaned
}

export function humanizeQuestionKey(rawKey) {
  const cleaned = sanitizeText(rawKey, 200)
  if (!cleaned) return 'Response'
  if (containsArabic(cleaned)) return cleaned
  if (/^q(\d+)$/i.test(cleaned)) {
    const num = cleaned.replace(/^q/i, '')
    return `Strategic Question ${num}`
  }
  const spaced = cleaned
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function sanitizeText(value, maxLength = 3000) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  // Strip control characters except newline and tab
  // eslint-disable-next-line no-control-regex -- stripping control characters is the purpose
  const cleaned = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim()
  return cleaned.slice(0, maxLength)
}

function formatPKR(val) {
  const num = Math.round(Number(val) || 0)
  const sign = num < 0 ? '-' : ''
  return `${sign}PKR ${Math.abs(num).toLocaleString('en-PK')}`
}

function formatPercent(ratio, decimals = 0) {
  const num = Number(ratio)
  if (!Number.isFinite(num)) return '0%'
  return `${(num * 100).toFixed(decimals)}%`
}

function buildDossierRef(title, compiledIso) {
  const datePart = (compiledIso ? new Date(compiledIso) : new Date()).toISOString().slice(0, 10).replace(/-/g, '')
  const digest = crypto
    .createHash('sha1')
    .update(`${title || 'venture'}:${datePart}`)
    .digest('hex')
    .slice(0, 4)
    .toUpperCase()
  return `BCG-${datePart}-${digest}`
}

/**
 * Accurately measures wrapped string height in PDFKit by activating font and size first
 * (PDFKit ignores font/size inside heightOfString options).
 */
function measureText(doc, text, fontName, fontSize, width, options = {}) {
  doc.font(fontName).fontSize(fontSize)
  return doc.heightOfString(String(text || ''), { width, ...options })
}

function drawCheckBadge(doc, centerX, centerY, radius, bgColor, strokeColor = '#ffffff') {
  doc.save()
  doc.circle(centerX, centerY, radius).fill(bgColor)
  doc
    .lineWidth(1.3)
    .lineCap('round')
    .lineJoin('round')
    .strokeColor(strokeColor)
    .moveTo(centerX - radius * 0.42, centerY + radius * 0.02)
    .lineTo(centerX - radius * 0.1, centerY + radius * 0.34)
    .lineTo(centerX + radius * 0.46, centerY - radius * 0.3)
    .stroke()
  doc.restore()
}

function drawBrandCrest(doc, x, y, size, colors) {
  doc.save()
  doc.roundedRect(x, y, size, size, 6).fillAndStroke('#134e3d', colors.brass)
  // Subtle inner ascending bars symbolizing venture growth
  const barBaseY = y + size - 7
  const barColors = ['#6ee7b7', '#a7f3d0', colors.brassLight]
  ;[7, 11, 16].forEach((barH, idx) => {
    doc.rect(x + 8 + idx * 6.5, barBaseY - barH, 4.2, barH).fill(barColors[idx])
  })
  doc
    .font('Helvetica-Bold')
    .fontSize(6.5)
    .fillColor('#ffffff')
    .text('BCG', x, y + 4.5, { width: size, align: 'center', lineBreak: false })
  doc.restore()
}

function getViabilityStyle(viability, colors) {
  const v = String(viability || '').toLowerCase()
  if (v === 'viable') {
    return { label: 'VIABLE', bg: '#dcfce7', border: '#86efac', text: '#166534' }
  }
  if (v === 'marginal') {
    return { label: 'MARGINAL', bg: '#fef3c7', border: '#fcd34d', text: '#92400e' }
  }
  if (v.includes('not') || v === 'weak') {
    return {
      label: sanitizeText(viability || 'NOT VIABLE').toUpperCase(),
      bg: '#fee2e2',
      border: '#fca5a5',
      text: colors.crimson,
    }
  }
  return {
    label: sanitizeText(viability || 'ASSESSED').toUpperCase(),
    bg: colors.surfaceAlt,
    border: colors.border,
    text: colors.pine,
  }
}

export function buildSensitivityScenarios(result) {
  if (!result || !result.monthly) return []
  const rev = Number(result.monthly.revenue) || 0
  if (rev <= 0) return []
  const cogs = Number(result.monthly.cogs) || 0
  const net = Number(result.monthly.net) || 0
  const opex = result.monthly.opex !== undefined ? Number(result.monthly.opex) || 0 : Math.max(0, rev - cogs - net)
  const cogsRatio = rev > 0 && cogs > 0 ? cogs / rev : 0
  const totalInv = Number(result.totalInvestment) || 0

  return [
    { name: 'Conservative (-15% Volume/Price)', factor: 0.85 },
    { name: 'Base Case (Current Assumptions)', factor: 1.0, isBase: true },
    { name: 'Optimistic (+15% Volume/Price)', factor: 1.15 },
  ].map((sc) => {
    const sRev = Math.round(rev * sc.factor)
    const sCogs = cogs > 0 ? Math.round(sRev * cogsRatio) : 0
    const sNet = cogs > 0 || result.monthly.opex !== undefined ? sRev - sCogs - opex : Math.round(net * sc.factor)
    const sRoi = totalInv > 0 ? (sNet * 12) / totalInv : 0
    const sPayback = sNet > 0 && totalInv > 0 ? totalInv / sNet : null
    const sViability = sc.isBase
      ? sanitizeText(result.viability || 'Assessed', 30)
      : sNet <= 0
        ? 'Not Viable'
        : sRoi >= 0.25 && sPayback !== null && sPayback <= 36
          ? 'Viable'
          : sRoi >= 0.14 || (sPayback !== null && sPayback <= 48)
            ? 'Marginal'
            : 'Weak'
    return {
      name: sc.name,
      isBase: Boolean(sc.isBase),
      revenue: sRev,
      net: sNet,
      annualRoi: sc.isBase && Number.isFinite(Number(result.annualRoi)) ? Number(result.annualRoi) : sRoi,
      paybackMonths: sc.isBase ? (result.paybackMonths ?? sPayback) : sPayback,
      viability: sViability,
    }
  })
}

/**
 * Generate an institutional-grade PDF Business Plan & Feasibility Dossier
 * and pipe it directly to a writable stream without disk persistence.
 */
export function generateBusinessPlanPdf(
  { plan, profile, tasks, capexModel, user, complianceDeadlines, grantApplications } = {},
  outputStream
) {
  return new Promise((resolve, reject) => {
    const rawTitle = sanitizeText(
      plan?.businessName || plan?.ventureName || profile?.businessName || 'Venture Blueprint',
      160
    )

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 38, bottom: 48, left: 40, right: 40 },
      bufferPages: true,
      info: {
        Title: `${rawTitle} - Institutional Business Plan & Feasibility Dossier`,
        Author: 'Business Craft Guide Platform',
        Subject: 'Strategic Venture Roadmap, Sprint Decisions & CapEx Feasibility Blueprint',
        Keywords: 'Business Plan, SME, Pakistan, SECP, FBR, Feasibility, CapEx, Financial Model, Roadmap',
        Creator: 'Business Craft Guide Advisory Engine',
        CreationDate: new Date(),
      },
    })

    if (HAS_ARABIC_FONT) {
      try {
        doc.registerFont('NotoArabic', ARABIC_FONT_PATH)
      } catch {
        // Fallback gracefully to standard Type1 Helvetica fonts if registration fails
      }
    }

    doc.on('error', reject)
    outputStream.on('finish', resolve)
    outputStream.on('error', reject)

    doc.pipe(outputStream)

    const colors = {
      pine: '#0c3b2e',
      pineDark: '#07261d',
      pineMid: '#145240',
      moss: '#266041',
      mossSoft: '#ecfdf5',
      mossBorder: '#a7f3d0',
      brass: '#c28e2c',
      brassInk: '#92600e',
      brassLight: '#fde68a',
      brassSoft: '#fffbeb',
      sand: '#fbf9f4',
      sandBorder: '#e6dec8',
      ink: '#0f172a',
      slate: '#334155',
      muted: '#64748b',
      border: '#cbd5e1',
      lightBorder: '#e2e8f0',
      surface: '#f8fafc',
      surfaceAlt: '#f1f5f9',
      crimson: '#b91c1c',
      white: '#ffffff',
    }

    const startX = 40
    const pageWidth = doc.page.width - 80
    const endX = startX + pageWidth
    const maxY = doc.page.height - 56

    const sectorText = formatDomainLabel('industry', plan?.industry || profile?.industry, 'Technology & B2B SaaS')
    const stageText = formatDomainLabel('stage', plan?.stage || profile?.stage, 'Idea Stage (Validating)')
    const entityText = formatDomainLabel(
      'entity',
      plan?.entityType || profile?.entityType,
      'SECP Private Limited (Pvt. Ltd.)'
    )
    const budgetText = formatDomainLabel('budget', plan?.budgetRange || profile?.budgetRange, 'PKR 500,000 - 2,000,000')
    const compiledDate = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    const dossierRef = buildDossierRef(rawTitle, plan?.compiledAt)
    const preparedFor = sanitizeText(
      user?.name ? (user.organization ? `${user.name} (${user.organization})` : user.name) : '',
      100
    )

    let currentY = 38

    function drawRunningHeader() {
      const prevTop = doc.page.margins.top
      doc.page.margins.top = 0
      doc.rect(startX, 18, pageWidth, 1.5).fill(colors.pine)
      doc.rect(startX, 18, 46, 1.5).fill(colors.brass)

      doc
        .font('Helvetica-Bold')
        .fontSize(6.8)
        .fillColor(colors.moss)
        .text('BUSINESS CRAFT GUIDE  ·  STRATEGIC BUSINESS PLAN & FEASIBILITY DOSSIER', startX, 24, {
          width: pageWidth * 0.54,
          lineBreak: false,
        })

      const headerTitle = rawTitle.length > 30 ? `${rawTitle.slice(0, 28)}...` : rawTitle
      const headerTitleFont = selectFont(headerTitle, 'Helvetica-Bold')
      doc
        .font(headerTitleFont)
        .fontSize(6.8)
        .fillColor(colors.muted)
        .text(
          containsArabic(headerTitle) ? headerTitle : `${headerTitle}  |  ${dossierRef}`,
          startX + pageWidth * 0.54,
          24,
          {
            features: containsArabic(headerTitle) ? ['liga'] : undefined,
            width: pageWidth * 0.46,
            align: 'right',
            ellipsis: true,
            lineBreak: false,
          }
        )

      doc.rect(startX, 36, pageWidth, 0.5).fill(colors.lightBorder)
      doc.page.margins.top = prevTop
    }

    function addNewPage() {
      doc.addPage()
      drawRunningHeader()
      currentY = 48
    }

    function ensureSpace(neededHeight, onNewPage) {
      if (currentY + neededHeight > maxY) {
        addNewPage()
        if (typeof onNewPage === 'function') {
          onNewPage()
        }
        return true
      }
      return false
    }

    // ─── PAGE 1 EXECUTIVE MASTHEAD BANNER ───
    const isArabicTitle = containsArabic(rawTitle)
    const titleFont = isArabicTitle && HAS_ARABIC_FONT ? 'NotoArabic' : 'Helvetica-Bold'
    const titleWidth = pageWidth - 36
    const titleFontSize = rawTitle.length > 55 ? 17 : 20
    const titleHeight = Math.max(24, measureText(doc, rawTitle, titleFont, titleFontSize, titleWidth))
    const metaStripHeight = preparedFor ? 32 : 22
    const mastheadTopHeight = 46 + titleHeight + 12
    const mastheadHeight = mastheadTopHeight + metaStripHeight

    doc.save()
    doc.roundedRect(startX, currentY, pageWidth, mastheadHeight, 7).clip()
    doc.rect(startX, currentY, pageWidth, mastheadHeight).fill(colors.pine)
    // Top gold institutional accent rule
    doc.rect(startX, currentY, pageWidth, 3.5).fill(colors.brass)
    // Bottom darker metadata band
    doc.rect(startX, currentY + mastheadTopHeight, pageWidth, metaStripHeight).fill(colors.pineDark)
    doc.rect(startX, currentY + mastheadTopHeight, pageWidth, 0.6).fill('#1e5c48')
    doc.restore()

    // Crest & Classification Row
    drawBrandCrest(doc, startX + 16, currentY + 13, 30, colors)

    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#a7f3d0')
      .text('BUSINESS CRAFT GUIDE', startX + 54, currentY + 15, {
        characterSpacing: 0.9,
        lineBreak: false,
      })
    doc
      .font('Helvetica')
      .fontSize(7)
      .fillColor('#cbd5e1')
      .text('Institutional Venture Blueprint & Financial Feasibility Dossier', startX + 54, currentY + 26, {
        lineBreak: false,
      })

    // Reference badge on top-right
    const refBadgeW = 142
    const refBadgeX = endX - refBadgeW - 16
    doc.roundedRect(refBadgeX, currentY + 14, refBadgeW, 22, 4).fillAndStroke(colors.pineMid, '#287059')
    doc
      .font('Helvetica-Bold')
      .fontSize(6.2)
      .fillColor(colors.brassLight)
      .text('CONFIDENTIAL  ·  REF ID', refBadgeX + 6, currentY + 17.5, {
        width: refBadgeW - 12,
        align: 'center',
        lineBreak: false,
      })
    doc
      .font('Helvetica-Bold')
      .fontSize(7.2)
      .fillColor(colors.white)
      .text(dossierRef, refBadgeX + 6, currentY + 25.5, {
        width: refBadgeW - 12,
        align: 'center',
        lineBreak: false,
      })

    // Venture Name in Masthead
    doc
      .font(titleFont)
      .fontSize(titleFontSize)
      .fillColor(colors.white)
      .text(rawTitle, startX + 18, currentY + 50, {
        width: titleWidth,
        align: isArabicTitle ? 'right' : 'left',
        features: isArabicTitle ? ['liga'] : undefined,
      })

    // Metadata Bar inside Masthead
    const metaY = currentY + mastheadTopHeight + 6.5
    doc
      .font('Helvetica-Bold')
      .fontSize(7.3)
      .fillColor('#e2e8f0')
      .text(`Sector: ${sectorText}   ·   Entity: ${entityText}   ·   Compiled: ${compiledDate}`, startX + 18, metaY, {
        width: pageWidth - 36,
        lineBreak: false,
      })

    if (preparedFor) {
      const prepFont = selectFont(preparedFor, 'Helvetica')
      doc
        .font(prepFont)
        .fontSize(7.2)
        .fillColor('#a7f3d0')
        .text(`Prepared For: ${preparedFor}   ·   Stage: ${stageText}`, startX + 18, metaY + 11.5, {
          width: pageWidth - 36,
          lineBreak: false,
        })
    }

    currentY += mastheadHeight + 10

    // ─── EXECUTIVE DOSSIER ARCHITECTURE / CONTENTS STRIP ───
    const hasAnnexData =
      (Array.isArray(complianceDeadlines) && complianceDeadlines.length > 0) ||
      (Array.isArray(grantApplications) && grantApplications.length > 0)
    const tocItems = [
      ['01', 'Executive Profile'],
      ['02', 'Readiness & Gates'],
      ['03', 'Sprint Playbook'],
      ['04', 'CapEx & Cashflow'],
      ...(hasAnnexData ? [['05', 'Compliance & Grants']] : []),
    ]
    const tocGap = 6
    const tocW = (pageWidth - tocGap * (tocItems.length - 1)) / tocItems.length
    doc.save()
    tocItems.forEach(([num, label], idx) => {
      const tx = startX + idx * (tocW + tocGap)
      doc.roundedRect(tx, currentY, tocW, 18, 3.5).fillAndStroke(colors.surface, colors.lightBorder)
      doc.roundedRect(tx + 3, currentY + 3, 15, 12, 2).fill(colors.pine)
      doc
        .font('Helvetica-Bold')
        .fontSize(6)
        .fillColor(colors.white)
        .text(num, tx + 3, currentY + 6.2, { width: 15, align: 'center', lineBreak: false })
      doc
        .font('Helvetica-Bold')
        .fontSize(6.4)
        .fillColor(colors.slate)
        .text(label, tx + 21, currentY + 6, { width: tocW - 24, ellipsis: true, lineBreak: false })
    })
    doc.restore()
    currentY += 26

    // ─── SECTION HEADER HELPER ───
    function renderSectionHeader(numStr, title, subtitle = '') {
      ensureSpace(44)
      doc.roundedRect(startX, currentY, pageWidth, 24, 4).fillAndStroke(colors.surface, colors.lightBorder)
      doc.roundedRect(startX, currentY, 28, 24, 4).fill(colors.pine)
      doc.rect(startX + 24, currentY, 4, 24).fill(colors.pine)
      doc.rect(startX + 28, currentY, 2.5, 24).fill(colors.brass)

      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(colors.white)
        .text(numStr, startX, currentY + 7.5, { width: 28, align: 'center', lineBreak: false })

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(colors.pine)
        .text(title.toUpperCase(), startX + 38, currentY + 7, {
          characterSpacing: 0.5,
          lineBreak: false,
        })

      if (subtitle) {
        doc
          .font('Helvetica')
          .fontSize(7.2)
          .fillColor(colors.muted)
          .text(subtitle, startX + pageWidth * 0.55, currentY + 8, {
            width: pageWidth * 0.45 - 10,
            align: 'right',
            lineBreak: false,
          })
      }

      currentY += 31
    }

    // ─── SECTION 01: FOUNDING PARAMETERS & EXECUTIVE PROFILE ───
    renderSectionHeader('01', 'Founding Parameters & Executive Profile', 'Corporate Identity & Strategic Scope')

    const teamCount = Number(profile?.teamSize) || 1
    const regionLabel = sanitizeText(
      profile?.region?.name
        ? profile.region.province
          ? `${profile.region.name}, ${profile.region.province}`
          : profile.region.name
        : 'National (All Provinces)',
      100
    )

    const profileFields = [
      { label: 'Venture / Trade Name', value: rawTitle },
      { label: 'Industry Classification', value: sectorText },
      { label: 'Lifecycle Stage', value: stageText },
      { label: 'Corporate / Legal Structure', value: entityText },
      { label: 'Target Capital Tier', value: budgetText },
      { label: 'Core Team Headcount', value: `${teamCount} ${teamCount === 1 ? 'Founder / Member' : 'Team Members'}` },
      { label: 'Primary Jurisdiction', value: sanitizeText(profile?.country || 'Pakistan', 80) },
      { label: 'Operating Cluster / Region', value: regionLabel },
    ]

    const colWidth = pageWidth / 2
    const cellPadX = 10
    const cellTextWidth = colWidth - cellPadX * 2

    for (let i = 0; i < profileFields.length; i += 2) {
      const f1 = profileFields[i]
      const f2 = profileFields[i + 1]
      const font1 = selectFont(f1.value, 'Helvetica-Bold')
      const font2 = f2 ? selectFont(f2.value, 'Helvetica-Bold') : 'Helvetica-Bold'

      const h1 = measureText(doc, f1.value, font1, 8.5, cellTextWidth)
      const h2 = f2 ? measureText(doc, f2.value, font2, 8.5, cellTextWidth) : 0
      const rowHeight = Math.max(28, Math.max(h1, h2) + 17)

      ensureSpace(rowHeight + 2)

      const rowBg = (i / 2) % 2 === 0 ? colors.white : colors.surface
      doc.rect(startX, currentY, pageWidth, rowHeight).fillAndStroke(rowBg, colors.lightBorder)
      doc
        .moveTo(startX + colWidth, currentY)
        .lineTo(startX + colWidth, currentY + rowHeight)
        .lineWidth(0.6)
        .strokeColor(colors.lightBorder)
        .stroke()

      // Left Column
      doc
        .font('Helvetica-Bold')
        .fontSize(6.5)
        .fillColor(colors.muted)
        .text(f1.label.toUpperCase(), startX + cellPadX, currentY + 5, {
          characterSpacing: 0.4,
          lineBreak: false,
        })
      doc
        .font(font1)
        .fontSize(8.5)
        .fillColor(colors.ink)
        .text(f1.value, startX + cellPadX, currentY + 14, {
          width: cellTextWidth,
          align: containsArabic(f1.value) ? 'right' : 'left',
          features: containsArabic(f1.value) ? ['liga'] : undefined,
        })

      // Right Column
      if (f2) {
        doc
          .font('Helvetica-Bold')
          .fontSize(6.5)
          .fillColor(colors.muted)
          .text(f2.label.toUpperCase(), startX + colWidth + cellPadX, currentY + 5, {
            characterSpacing: 0.4,
            lineBreak: false,
          })
        doc
          .font(font2)
          .fontSize(8.5)
          .fillColor(colors.ink)
          .text(f2.value, startX + colWidth + cellPadX, currentY + 14, {
            width: cellTextWidth,
            align: containsArabic(f2.value) ? 'right' : 'left',
            features: containsArabic(f2.value) ? ['liga'] : undefined,
          })
      }

      currentY += rowHeight
    }

    currentY += 10

    // Callout Card Helper
    function renderCalloutCard({ eyebrow, body, bgColor, borderColor, accentColor, eyebrowColor }) {
      const cleanBody = sanitizeText(body, 1800)
      if (!cleanBody) return
      const bodyFont = selectFont(cleanBody, 'Helvetica')
      const innerWidth = pageWidth - 28
      const textHeight = measureText(doc, cleanBody, bodyFont, 8.6, innerWidth, { lineGap: 1.5 })
      const boxHeight = Math.max(38, textHeight + 24)

      ensureSpace(boxHeight + 8)
      doc.roundedRect(startX, currentY, pageWidth, boxHeight, 5).fillAndStroke(bgColor, borderColor)
      doc.rect(startX, currentY + 3, 3.5, boxHeight - 6).fill(accentColor)

      doc
        .font('Helvetica-Bold')
        .fontSize(7)
        .fillColor(eyebrowColor)
        .text(eyebrow.toUpperCase(), startX + 14, currentY + 6.5, {
          characterSpacing: 0.5,
          lineBreak: false,
        })

      doc
        .font(bodyFont)
        .fontSize(8.6)
        .fillColor(colors.slate)
        .text(cleanBody, startX + 14, currentY + 17.5, {
          width: innerWidth,
          lineGap: 1.5,
          align: containsArabic(cleanBody) ? 'right' : 'left',
        })

      currentY += boxHeight + 9
    }

    if (profile?.primaryGoal) {
      renderCalloutCard({
        eyebrow: '90-Day Strategic Execution Objective',
        body: profile.primaryGoal,
        bgColor: colors.mossSoft,
        borderColor: colors.mossBorder,
        accentColor: colors.moss,
        eyebrowColor: colors.moss,
      })
    }

    if (plan?.executiveSummary) {
      renderCalloutCard({
        eyebrow: 'Executive Thesis & Validation Summary',
        body: plan.executiveSummary,
        bgColor: colors.sand,
        borderColor: colors.sandBorder,
        accentColor: colors.brass,
        eyebrowColor: colors.brassInk,
      })
    }

    currentY += 4

    // ─── SECTION 02: ROADMAP EXECUTION READINESS & PROGRESSIVE GATING ───
    renderSectionHeader('02', 'Execution Readiness & Stage Gating Matrix', '80% Mandatory Milestone Governance')

    const taskList = Array.isArray(tasks) ? tasks : []
    const totalTasksCount = taskList.length
    const completedTasksCount = taskList.filter((t) => t?.status === 'COMPLETED').length
    const progressPercent = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0

    const mandatoryTasks = taskList.filter((t) => t && t.isMandatory !== false)
    const completedMandatoryCount = mandatoryTasks.filter((t) => t.status === 'COMPLETED').length
    const mandatoryPercent =
      mandatoryTasks.length > 0 ? Math.round((completedMandatoryCount / mandatoryTasks.length) * 100) : progressPercent

    const readinessLabel =
      progressPercent >= 80 ? 'Investment Ready' : progressPercent >= 40 ? 'Active Execution' : 'Early Validation'
    const readinessAccent = progressPercent >= 80 ? colors.moss : progressPercent >= 40 ? colors.brass : colors.pineMid

    // 4-Column KPI Scorecard
    const kpiGap = 8
    const kpiWidth = (pageWidth - kpiGap * 3) / 4
    const kpiCards = [
      {
        label: 'OVERALL READINESS',
        value: `${progressPercent}%`,
        sub: 'Full curriculum completion',
        accent: colors.pine,
        progress: progressPercent,
      },
      {
        label: 'COMPLETED SPRINTS',
        value: `${completedTasksCount} / ${totalTasksCount}`,
        sub: `${Math.max(0, totalTasksCount - completedTasksCount)} remaining tasks`,
        accent: colors.moss,
      },
      {
        label: 'MANDATORY GATES',
        value: `${mandatoryPercent}%`,
        sub: `${completedMandatoryCount} of ${mandatoryTasks.length} required`,
        accent: colors.brass,
      },
      {
        label: 'MATURITY RATING',
        value: readinessLabel,
        sub: progressPercent >= 80 ? 'Data room qualified' : '80% gate unlocks scale',
        accent: readinessAccent,
        compactValue: true,
      },
    ]

    ensureSpace(58)
    kpiCards.forEach((card, idx) => {
      const cardX = startX + idx * (kpiWidth + kpiGap)
      doc.roundedRect(cardX, currentY, kpiWidth, 48, 5).fillAndStroke(colors.white, colors.lightBorder)
      doc.rect(cardX + 1, currentY, kpiWidth - 2, 2.5).fill(card.accent)

      doc
        .font('Helvetica-Bold')
        .fontSize(6.2)
        .fillColor(colors.muted)
        .text(card.label, cardX + 8, currentY + 7, { width: kpiWidth - 16, lineBreak: false })

      doc
        .font('Helvetica-Bold')
        .fontSize(card.compactValue ? 10.2 : 13.5)
        .fillColor(colors.pine)
        .text(card.value, cardX + 8, currentY + (card.compactValue ? 19 : 16.5), {
          width: kpiWidth - 16,
          lineBreak: false,
        })

      if (typeof card.progress === 'number') {
        const trackW = kpiWidth - 16
        const fillW = Math.max(0, Math.min(trackW, (trackW * card.progress) / 100))
        doc.roundedRect(cardX + 8, currentY + 36.5, trackW, 4.5, 2).fill(colors.surfaceAlt)
        if (fillW > 0) {
          doc.roundedRect(cardX + 8, currentY + 36.5, Math.max(4, fillW), 4.5, 2).fill(colors.moss)
        }
      } else {
        doc
          .font('Helvetica')
          .fontSize(6.5)
          .fillColor(colors.muted)
          .text(card.sub, cardX + 8, currentY + 35, { width: kpiWidth - 16, lineBreak: false })
      }
    })
    currentY += 56

    // 4-Stage Visual Progress Matrix (renders whenever stages or numbered tasks exist)
    const hasStageTasks = taskList.some((t) => Number.isInteger(t?.stageNumber))
    const planStages = Array.isArray(plan?.stages) ? plan.stages : []

    if (hasStageTasks || planStages.length > 0) {
      const stageNumbers = [1, 2, 3, 4]
      const matrixHeaderH = 16
      const matrixRowH = 20
      const matrixTotalH = matrixHeaderH + stageNumbers.length * matrixRowH

      ensureSpace(matrixTotalH + 10)

      doc.rect(startX, currentY, pageWidth, matrixHeaderH).fillAndStroke(colors.surfaceAlt, colors.lightBorder)
      doc.font('Helvetica-Bold').fontSize(6.5).fillColor(colors.muted)
      doc.text('STAGE', startX + 8, currentY + 5, { width: 38, lineBreak: false })
      doc.text('EXECUTION PHASE', startX + 48, currentY + 5, { width: 220, lineBreak: false })
      doc.text('COMPLETION PROGRESS', startX + 272, currentY + 5, { width: 120, lineBreak: false })
      doc.text('TASKS', startX + 398, currentY + 5, { width: 46, align: 'center', lineBreak: false })
      doc.text('GATE STATUS', startX + 446, currentY + 5, { width: 62, align: 'right', lineBreak: false })
      currentY += matrixHeaderH

      stageNumbers.forEach((sNum, idx) => {
        const planStg = planStages.find((s) => Number(s.stageNumber) === sNum)
        const sTitle = sanitizeText(planStg?.title || DEFAULT_STAGE_TITLES[sNum] || `Stage ${sNum}`, 80)
        const sTasks = taskList.filter((t) => Number(t?.stageNumber) === sNum)
        const sTotal = sTasks.length
        const sDone = sTasks.filter((t) => t.status === 'COMPLETED').length
        const sPct = sTotal > 0 ? Math.round((sDone / sTotal) * 100) : planStg?.tasks?.length > 0 ? 100 : 0

        const allLocked = sTotal > 0 && sTasks.every((t) => t.status === 'LOCKED')
        const statusText =
          sTotal > 0 && sDone === sTotal ? 'COMPLETED' : allLocked ? 'GATED' : sDone > 0 ? 'IN PROGRESS' : 'UNLOCKED'
        const statusBg =
          statusText === 'COMPLETED'
            ? '#dcfce7'
            : statusText === 'IN PROGRESS'
              ? '#fef3c7'
              : statusText === 'GATED'
                ? colors.surfaceAlt
                : '#e0f2fe'
        const statusFg =
          statusText === 'COMPLETED'
            ? '#166534'
            : statusText === 'IN PROGRESS'
              ? '#92400e'
              : statusText === 'GATED'
                ? colors.muted
                : '#075985'

        const rowFill = idx % 2 === 0 ? colors.white : colors.surface
        doc.rect(startX, currentY, pageWidth, matrixRowH).fillAndStroke(rowFill, colors.lightBorder)

        // Stage Pill
        doc.roundedRect(startX + 8, currentY + 4, 28, 12, 3).fill(colors.pine)
        doc
          .font('Helvetica-Bold')
          .fontSize(6.8)
          .fillColor(colors.white)
          .text(`S0${sNum}`, startX + 8, currentY + 6.8, { width: 28, align: 'center', lineBreak: false })

        const sTitleFont = selectFont(sTitle, 'Helvetica-Bold')
        doc
          .font(sTitleFont)
          .fontSize(8)
          .fillColor(colors.ink)
          .text(sTitle, startX + 48, currentY + 6, {
            width: 218,
            ellipsis: true,
            lineBreak: false,
          })

        // Progress Bar + Percentage
        const barX = startX + 272
        const barW = 86
        const barFillW = Math.round((barW * Math.min(100, Math.max(0, sPct))) / 100)
        doc.roundedRect(barX, currentY + 7.2, barW, 5.5, 2.5).fill(colors.surfaceAlt)
        if (barFillW > 0) {
          doc
            .roundedRect(barX, currentY + 7.2, Math.max(4, barFillW), 5.5, 2.5)
            .fill(sPct >= 80 ? colors.moss : colors.brass)
        }
        doc
          .font('Helvetica-Bold')
          .fontSize(7.2)
          .fillColor(colors.slate)
          .text(`${sPct}%`, barX + barW + 6, currentY + 6.2, { width: 28, lineBreak: false })

        // Task Fraction
        const fractionText = sTotal > 0 ? `${sDone}/${sTotal}` : `${planStg?.tasks?.length || 0} cards`
        doc
          .font('Helvetica')
          .fontSize(7.5)
          .fillColor(colors.slate)
          .text(fractionText, startX + 398, currentY + 6.2, { width: 46, align: 'center', lineBreak: false })

        // Gate Status Badge
        doc.roundedRect(endX - 66, currentY + 4, 58, 12, 3).fill(statusBg)
        doc
          .font('Helvetica-Bold')
          .fontSize(6)
          .fillColor(statusFg)
          .text(statusText, endX - 66, currentY + 7.2, { width: 58, align: 'center', lineBreak: false })

        currentY += matrixRowH
      })

      currentY += 12
    }

    // Build lookup map from UserTask.sprintQuestions so raw IDs like "q1" resolve to actual question prompts
    const questionLookupByTaskId = new Map()
    const questionLookupByTitle = new Map()
    for (const ut of taskList) {
      if (!ut || !Array.isArray(ut.sprintQuestions)) continue
      const qMap = {}
      for (const q of ut.sprintQuestions) {
        if (q?.id && q?.question) {
          qMap[q.id] = q.question
        }
      }
      if (Object.keys(qMap).length > 0) {
        if (ut.masterTaskId) questionLookupByTaskId.set(ut.masterTaskId, qMap)
        if (ut.title) questionLookupByTitle.set(sanitizeText(ut.title, 200), qMap)
      }
    }

    // ─── SECTION 03: SPRINT ANSWERS & OPERATIONAL DECISIONS ───
    renderSectionHeader('03', 'Validated Sprint Decisions & Playbook', 'Founder Field Evidence & Strategy')

    if (planStages.length === 0) {
      ensureSpace(28)
      doc.roundedRect(startX, currentY, pageWidth, 24, 4).fillAndStroke(colors.surface, colors.lightBorder)
      doc
        .font('Helvetica-Oblique')
        .fontSize(8)
        .fillColor(colors.muted)
        .text('No sprint decision cards have been recorded yet in the Venture Roadmap.', startX + 12, currentY + 8)
      currentY += 32
    } else {
      for (const stg of planStages) {
        ensureSpace(34)

        const stgTitle = sanitizeText(stg.title || DEFAULT_STAGE_TITLES[stg.stageNumber] || 'Execution Stage', 140)
        const stgTitleFont = selectFont(stgTitle, 'Helvetica-Bold')
        const sprintCount = Array.isArray(stg.tasks) ? stg.tasks.length : 0

        // Stage Subheader Strip
        doc.roundedRect(startX, currentY, pageWidth, 20, 4).fillAndStroke(colors.surfaceAlt, colors.border)
        doc.rect(startX, currentY, 4, 20).fill(colors.pine)

        doc
          .font(stgTitleFont)
          .fontSize(8.5)
          .fillColor(colors.pine)
          .text(`Stage ${stg.stageNumber}: ${stgTitle}`, startX + 12, currentY + 5.5, {
            align: containsArabic(stgTitle) ? 'right' : 'left',
            width: pageWidth - 110,
            lineBreak: false,
          })

        if (!containsArabic(stgTitle)) {
          doc
            .font('Helvetica-Bold')
            .fontSize(6.8)
            .fillColor(colors.moss)
            .text(
              `${sprintCount} ${sprintCount === 1 ? 'Documented Sprint' : 'Documented Sprints'}`,
              endX - 96,
              currentY + 6.5,
              { width: 88, align: 'right', lineBreak: false }
            )
        }
        currentY += 25

        if (!stg.tasks || stg.tasks.length === 0) {
          ensureSpace(22)
          doc
            .font('Helvetica-Oblique')
            .fontSize(7.8)
            .fillColor(colors.muted)
            .text('No completed sprint questionnaires recorded for this stage yet.', startX + 12, currentY + 2)
          currentY += 16
        } else {
          for (const t of stg.tasks) {
            const taskTitle = sanitizeText(t.taskTitle || 'Milestone Sprint', 200)
            const taskFont = selectFont(taskTitle, 'Helvetica-Bold')
            const isArabicTask = containsArabic(taskTitle)

            const qLabels = {
              ...(questionLookupByTitle.get(taskTitle) || {}),
              ...(t.taskId ? questionLookupByTaskId.get(t.taskId) || {} : {}),
              ...(t.questionLabels || {}),
            }

            const answers = t.answers || {}
            const answerEntries = Object.entries(answers)
              .filter(([, v]) => sanitizeText(v, 2000).length > 0)
              .slice(0, 15)

            // Task Header Bar
            const taskTitleH = Math.max(12, measureText(doc, taskTitle, taskFont, 8.8, pageWidth - 38))
            ensureSpace(taskTitleH + 22)

            if (!isArabicTask) {
              drawCheckBadge(doc, startX + 13, currentY + 6, 5.5, colors.moss)
            }
            doc
              .font(taskFont)
              .fontSize(8.8)
              .fillColor(colors.pine)
              .text(taskTitle, isArabicTask ? startX + 8 : startX + 24, currentY + 1, {
                width: pageWidth - 32,
                align: isArabicTask ? 'right' : 'left',
              })
            currentY += taskTitleH + 6

            if (answerEntries.length === 0) {
              ensureSpace(16)
              doc
                .font('Helvetica-Oblique')
                .fontSize(7.8)
                .fillColor(colors.muted)
                .text('Milestone verified without narrative questionnaire entries.', startX + 24, currentY)
              currentY += 14
            } else {
              for (const [key, val] of answerEntries) {
                const resolvedPrompt = sanitizeText(qLabels[key] || humanizeQuestionKey(key), 240)
                const cleanVal = sanitizeText(val, 2000)
                const promptFont = selectFont(resolvedPrompt, 'Helvetica-Bold')
                const valFont = selectFont(cleanVal, 'Helvetica')
                const isArabicPrompt = containsArabic(resolvedPrompt)
                const isArabicVal = containsArabic(cleanVal)

                const innerW = pageWidth - 42
                const promptH = measureText(doc, resolvedPrompt, promptFont, 7.6, innerW)
                const valH = measureText(doc, cleanVal, valFont, 8.3, innerW, { lineGap: 1.3 })
                const entryBoxH = promptH + valH + 14

                ensureSpace(entryBoxH + 4)

                doc
                  .roundedRect(startX + 20, currentY, pageWidth - 20, entryBoxH, 4)
                  .fillAndStroke(colors.surface, colors.lightBorder)
                doc.rect(startX + 20, currentY + 2, 2.5, entryBoxH - 4).fill(colors.moss)

                doc
                  .font(promptFont)
                  .fontSize(7.6)
                  .fillColor(colors.muted)
                  .text(resolvedPrompt, startX + 30, currentY + 5, {
                    width: innerW,
                    align: isArabicPrompt ? 'right' : 'left',
                  })

                doc
                  .font(valFont)
                  .fontSize(8.3)
                  .fillColor(colors.ink)
                  .text(cleanVal, startX + 30, currentY + 7 + promptH, {
                    width: innerW,
                    lineGap: 1.3,
                    align: isArabicVal ? 'right' : 'left',
                  })

                currentY += entryBoxH + 5
              }
            }
            currentY += 5
          }
        }
        currentY += 4
      }
    }

    // Priority Next-Step Action Items (if pending roadmap tasks with titles exist)
    const pendingTasks = taskList
      .filter((t) => t && t.status !== 'COMPLETED' && sanitizeText(t.title, 160))
      .sort((a, b) => {
        if (a.status === 'ACTIVE' && b.status !== 'ACTIVE') return -1
        if (a.status !== 'ACTIVE' && b.status === 'ACTIVE') return 1
        return (a.stageNumber || 9) - (b.stageNumber || 9) || (a.order || 0) - (b.order || 0)
      })
      .slice(0, 6)

    if (pendingTasks.length > 0) {
      ensureSpace(36 + pendingTasks.length * 16)
      doc.roundedRect(startX, currentY, pageWidth, 18, 3).fill(colors.pine)
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(colors.white)
        .text('PRIORITY UPCOMING EXECUTION MILESTONES (NEXT 30-60 DAYS)', startX + 10, currentY + 5.2, {
          characterSpacing: 0.4,
          lineBreak: false,
        })
      currentY += 21

      pendingTasks.forEach((pt, idx) => {
        ensureSpace(18)
        const rowBg = idx % 2 === 0 ? colors.white : colors.surface
        doc.rect(startX, currentY, pageWidth, 17).fillAndStroke(rowBg, colors.lightBorder)

        // Vector hollow checkbox
        doc
          .roundedRect(startX + 9, currentY + 4.5, 8, 8, 1.8)
          .lineWidth(1)
          .strokeColor(pt.status === 'ACTIVE' ? colors.moss : colors.muted)
          .stroke()

        const ptTitle = sanitizeText(pt.title, 110)
        const ptFont = selectFont(ptTitle, 'Helvetica')
        doc
          .font(ptFont)
          .fontSize(7.8)
          .fillColor(colors.ink)
          .text(ptTitle, startX + 23, currentY + 4.5, {
            width: pageWidth - 135,
            ellipsis: true,
            lineBreak: false,
          })

        const badgeLabel = `S0${pt.stageNumber || 1} · ${pt.status === 'ACTIVE' ? 'ACTIVE' : 'QUEUED'}${pt.isMandatory !== false ? ' · MANDATORY' : ''}`
        doc
          .font('Helvetica-Bold')
          .fontSize(6.2)
          .fillColor(pt.status === 'ACTIVE' ? colors.moss : colors.muted)
          .text(badgeLabel, endX - 110, currentY + 5.5, { width: 102, align: 'right', lineBreak: false })

        currentY += 17
      })

      currentY += 12
    }

    // ─── SECTION 04: CAPITAL EXPENDITURE & PRO FORMA FINANCIAL FEASIBILITY ───
    renderSectionHeader('04', 'CapEx & Pro Forma Financial Feasibility', 'Capital Deployment, Returns & Cashflow')

    if (capexModel && capexModel.result) {
      const res = capexModel.result
      const modelTitle = sanitizeText(capexModel.title || 'Sector Feasibility Study', 120)
      const sectorLabel = sanitizeText(capexModel.sectorName || sectorText, 80)
      const scaleRaw = sanitizeText(capexModel.facilitySize || res.facilitySize || '', 30)
      const scaleLabel = scaleRaw ? scaleRaw.toUpperCase() : 'STANDARD'
      const vStyle = getViabilityStyle(res.viability, colors)

      // Model Banner Card
      const hasOperatingAssumptions =
        Number.isFinite(Number(res.employees)) ||
        Number.isFinite(Number(res.utilization)) ||
        Number.isFinite(Number(res.wcMonths))
      const modelBannerH = hasOperatingAssumptions ? 44 : 28

      ensureSpace(modelBannerH + 10)
      doc.roundedRect(startX, currentY, pageWidth, modelBannerH, 5).fillAndStroke(colors.surface, colors.border)
      doc.rect(startX, currentY + 3, 3.5, modelBannerH - 6).fill(colors.pine)

      doc
        .font('Helvetica-Bold')
        .fontSize(9.2)
        .fillColor(colors.pine)
        .text(`${modelTitle}`, startX + 12, currentY + 6.5, {
          width: pageWidth - 140,
          ellipsis: true,
          lineBreak: false,
        })

      doc
        .font('Helvetica')
        .fontSize(7.2)
        .fillColor(colors.muted)
        .text(`Sector: ${sectorLabel}   ·   Facility Scale: ${scaleLabel}`, startX + 12, currentY + 17.5, {
          width: pageWidth - 140,
          lineBreak: false,
        })

      // Viability Rating Pill
      doc.roundedRect(endX - 98, currentY + 7, 88, 16, 8).fillAndStroke(vStyle.bg, vStyle.border)
      doc
        .font('Helvetica-Bold')
        .fontSize(6.8)
        .fillColor(vStyle.text)
        .text(`RATING: ${vStyle.label}`, endX - 98, currentY + 11.5, {
          width: 88,
          align: 'center',
          lineBreak: false,
        })

      if (hasOperatingAssumptions) {
        doc.rect(startX + 10, currentY + 28, pageWidth - 20, 0.5).fill(colors.lightBorder)
        const parts = []
        if (res.employees) parts.push(`Staffing: ${res.employees} FTE`)
        if (res.avgSalary) parts.push(`Avg Wage: ${formatPKR(res.avgSalary)}/mo`)
        if (res.utilization) parts.push(`Capacity Utilization: ${res.utilization}%`)
        if (res.wcMonths) parts.push(`WC Buffer: ${res.wcMonths} mo`)
        if (res.pricePerUnit) {
          const uLabel = sanitizeText(res.unitLabel || 'unit', 24)
          parts.push(`Unit Price: ${formatPKR(res.pricePerUnit)}/${uLabel}`)
        }
        doc
          .font('Helvetica-Bold')
          .fontSize(6.7)
          .fillColor(colors.slate)
          .text(parts.join('   ·   '), startX + 12, currentY + 32.5, {
            width: pageWidth - 24,
            ellipsis: true,
            lineBreak: false,
          })
      }

      currentY += modelBannerH + 9

      // 6-Card Financial KPI Grid (3 columns x 2 rows)
      const totalInv = Number(res.totalInvestment) || 0
      const fixedCap = Number(res.fixedCapital) || 0
      const workingCap = Number(res.workingCapital) || 0
      const fixedShare = totalInv > 0 ? Math.round((fixedCap / totalInv) * 100) : 0
      const wcShare = totalInv > 0 ? Math.round((workingCap / totalInv) * 100) : 0

      const finKpis = [
        {
          label: 'TOTAL CAPITAL OUTLAY',
          value: formatPKR(totalInv),
          sub: 'Fixed CapEx + Working Capital',
          accent: colors.pine,
        },
        {
          label: 'FIXED ASSET CAPEX',
          value: formatPKR(fixedCap),
          sub: `${fixedShare}% of total capital required`,
          accent: colors.pineMid,
        },
        {
          label: 'WORKING CAPITAL RESERVE',
          value: formatPKR(workingCap),
          sub: `${wcShare}% liquidity & inventory buffer`,
          accent: colors.brass,
        },
        {
          label: 'MONTHLY BREAKEVEN',
          value: res.breakevenRevenue != null ? formatPKR(res.breakevenRevenue) : 'N/A',
          sub: 'Minimum revenue to cover OpEx',
          accent: colors.slate,
        },
        {
          label: 'INDICATIVE PAYBACK',
          value: res.paybackMonths ? `${Number(res.paybackMonths).toFixed(1)} Months` : 'Not Reached',
          sub: res.paybackMonths
            ? `${(Number(res.paybackMonths) / 12).toFixed(1)} years recovery horizon`
            : 'Cashflow <= 0',
          accent: res.paybackMonths && res.paybackMonths <= 36 ? colors.moss : colors.brass,
        },
        {
          label: 'PROJECTED ANNUAL ROI',
          value: `${Math.round((Number(res.annualRoi) || 0) * 100)}% p.a.`,
          sub: `Viability classification: ${res.viability || 'Assessed'}`,
          accent: (Number(res.annualRoi) || 0) >= 0.25 ? colors.moss : colors.crimson,
        },
      ]

      const finColGap = 8
      const finColW = (pageWidth - finColGap * 2) / 3
      const finCardH = 44

      for (let row = 0; row < 2; row++) {
        ensureSpace(finCardH + 7)
        for (let col = 0; col < 3; col++) {
          const item = finKpis[row * 3 + col]
          const cX = startX + col * (finColW + finColGap)
          doc.roundedRect(cX, currentY, finColW, finCardH, 4).fillAndStroke(colors.white, colors.lightBorder)
          doc.rect(cX + 1, currentY, finColW - 2, 2.5).fill(item.accent)

          doc
            .font('Helvetica-Bold')
            .fontSize(6.2)
            .fillColor(colors.muted)
            .text(item.label, cX + 8, currentY + 6.5, { width: finColW - 16, lineBreak: false })
          doc
            .font('Helvetica-Bold')
            .fontSize(11)
            .fillColor(colors.pine)
            .text(item.value, cX + 8, currentY + 16.5, { width: finColW - 16, lineBreak: false })
          doc
            .font('Helvetica')
            .fontSize(6.4)
            .fillColor(colors.muted)
            .text(item.sub, cX + 8, currentY + 31.5, { width: finColW - 16, ellipsis: true, lineBreak: false })
        }
        currentY += finCardH + 6
      }

      currentY += 4

      // Visual Capital Allocation Breakdown (Vector Horizontal Bar Chart)
      const allocationRows = []
      if (res.byCategory && typeof res.byCategory === 'object') {
        for (const [catKey, amt] of Object.entries(res.byCategory)) {
          const numericAmt = Number(amt) || 0
          if (numericAmt > 0) {
            allocationRows.push({
              label: CATEGORY_NAMES[catKey] || humanizeQuestionKey(catKey),
              amount: numericAmt,
              color: colors.pine,
            })
          }
        }
      } else if (fixedCap > 0) {
        allocationRows.push({ label: 'Fixed Capital Assets', amount: fixedCap, color: colors.pine })
      }
      if (workingCap > 0) {
        allocationRows.push({
          label: 'Working Capital & Liquidity Reserve',
          amount: workingCap,
          color: colors.brass,
        })
      }
      allocationRows.sort((a, b) => b.amount - a.amount)

      if (allocationRows.length > 0 && totalInv > 0) {
        const chartBoxH = 24 + allocationRows.length * 16 + 6
        ensureSpace(chartBoxH + 8)

        doc.roundedRect(startX, currentY, pageWidth, chartBoxH, 5).fillAndStroke(colors.white, colors.lightBorder)
        doc.rect(startX, currentY, pageWidth, 18).fill(colors.surfaceAlt)
        doc
          .font('Helvetica-Bold')
          .fontSize(7.2)
          .fillColor(colors.pine)
          .text('CAPITAL DEPLOYMENT STRUCTURE (% OF TOTAL INVESTMENT)', startX + 10, currentY + 5.2, {
            characterSpacing: 0.4,
            lineBreak: false,
          })

        let barY = currentY + 24
        const labelW = 158
        const trackX = startX + labelW + 12
        const trackW = pageWidth - labelW - 134

        allocationRows.forEach((row) => {
          const share = Math.min(1, Math.max(0, row.amount / totalInv))
          const fillW = Math.round(trackW * share)

          doc
            .font('Helvetica-Bold')
            .fontSize(7.2)
            .fillColor(colors.slate)
            .text(row.label, startX + 10, barY + 1, { width: labelW, ellipsis: true, lineBreak: false })

          doc.roundedRect(trackX, barY + 2, trackW, 6.5, 3).fill(colors.surfaceAlt)
          if (fillW > 0) {
            doc.roundedRect(trackX, barY + 2, Math.max(4, fillW), 6.5, 3).fill(row.color)
          }

          doc
            .font('Helvetica-Bold')
            .fontSize(7.2)
            .fillColor(colors.ink)
            .text(`${formatPKR(row.amount)}  (${formatPercent(share, 1)})`, trackX + trackW + 8, barY + 1, {
              width: 110,
              align: 'right',
              lineBreak: false,
            })

          barY += 16
        })

        currentY += chartBoxH + 9
      }

      // Monthly Pro Forma Operating P&L & Working Capital Composition
      if (res.monthly && typeof res.monthly === 'object') {
        const m = res.monthly
        const rev = Number(m.revenue) || 0
        const hasDetailedPnl = m.cogs !== undefined || m.grossProfit !== undefined || m.opex !== undefined
        const cogs = Number(m.cogs) || 0
        const gp = m.grossProfit !== undefined ? Number(m.grossProfit) : rev - cogs
        const opex = Number(m.opex) || 0
        const net = Number(m.net) || 0
        const grossMarginPct = rev > 0 ? formatPercent(gp / rev, 1) : '—'
        const netMarginPct = rev > 0 ? formatPercent(net / rev, 1) : '—'

        const pnlRows = [
          { label: 'Monthly Gross Revenue', value: formatPKR(rev), bold: true },
          ...(hasDetailedPnl
            ? [
                { label: 'Direct inputs', value: formatPKR(-(m.directCosts ?? cogs)) },
                ...(m.salesFees ? [{ label: 'Commissions & payment fees', value: formatPKR(-m.salesFees) }] : []),
                {
                  label: `Gross Operating Profit (Margin: ${grossMarginPct})`,
                  value: formatPKR(gp),
                  bold: true,
                  shaded: true,
                },
                ...(m.payroll !== undefined
                  ? [{ label: '   Payroll & Staff Compensation', value: formatPKR(m.payroll) }]
                  : []),
                ...(m.rent !== undefined ? [{ label: '   Facility Lease & Rent', value: formatPKR(m.rent) }] : []),
                ...(m.utilities !== undefined
                  ? [{ label: '   Power, Utilities & Overheads', value: formatPKR(m.utilities) }]
                  : []),
                ...(m.expenses || [])
                  .filter((item) => item.monthlyAmount || item.amount)
                  .map((item) => ({
                    label: '   ' + item.label,
                    annualNote: item.period === 'annual' ? '(' + formatPKR(item.amount) + '/yr)' : '',
                    value: formatPKR(item.monthlyAmount),
                  })),
                { label: 'Total Monthly Operating Expenses (OpEx)', value: formatPKR(-opex) },
              ]
            : []),
          {
            label: `Monthly operating surplus before tax and financing (margin: ${netMarginPct})`,
            value: formatPKR(net),
            bold: true,
            highlight: true,
            positive: net > 0,
          },
        ]

        const pnlHeight = 18 + pnlRows.length * 16
        ensureSpace(pnlHeight + 10)

        doc.rect(startX, currentY, pageWidth, 18).fillAndStroke(colors.pine, colors.pine)
        doc
          .font('Helvetica-Bold')
          .fontSize(7.3)
          .fillColor(colors.white)
          .text('MONTHLY PRO FORMA INCOME STATEMENT & MARGIN WATERFALL', startX + 10, currentY + 5.5, {
            characterSpacing: 0.4,
            lineBreak: false,
          })
        currentY += 18

        pnlRows.forEach((r, idx) => {
          const rBg = r.highlight
            ? r.positive
              ? colors.mossSoft
              : '#fee2e2'
            : r.shaded
              ? colors.surfaceAlt
              : idx % 2 === 0
                ? colors.white
                : colors.surface
          doc.rect(startX, currentY, pageWidth, 16).fillAndStroke(rBg, colors.lightBorder)

          const rtl = containsArabic(r.label)
          // Keep the currency and annual amount in their own left-to-right run.
          let noteWidth = 0
          if (rtl && r.annualNote) {
            doc.font('Helvetica').fontSize(7.6).fillColor(colors.slate)
            noteWidth = doc.widthOfString(r.annualNote) + 8
            doc.text(r.annualNote, startX + 10, currentY + 4.2, { lineBreak: false })
          }
          const label = !rtl && r.annualNote ? r.label + ' ' + r.annualNote : r.label
          doc
            .font(selectFont(label, r.bold ? 'Helvetica-Bold' : 'Helvetica'))
            .fontSize(rtl ? 8.5 : 7.6)
            .fillColor(r.highlight ? (r.positive ? colors.pine : colors.crimson) : colors.slate)
            .text(label, startX + 10 + noteWidth, currentY + 4.2, {
              width: pageWidth * 0.68 - 16 - noteWidth,
              align: rtl ? 'right' : 'left',
              // Shape RTL labels as one run so that PDFKit keeps the words in reading order.
              features: rtl ? ['liga'] : undefined,
              lineBreak: false,
            })

          doc
            .font(r.bold ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(7.8)
            .fillColor(r.highlight ? (r.positive ? colors.moss : colors.crimson) : colors.ink)
            .text(r.value, startX + pageWidth * 0.68, currentY + 4.2, {
              width: pageWidth * 0.32 - 10,
              align: 'right',
              lineBreak: false,
            })

          currentY += 16
        })

        currentY += 8

        // Working Capital Structure Strip (if workingCapitalDetail exists)
        if (res.workingCapitalDetail) {
          const wcd = res.workingCapitalDetail
          ensureSpace(44)
          doc.roundedRect(startX, currentY, pageWidth, 36, 4).fillAndStroke(colors.surface, colors.lightBorder)
          const wcItems = [
            { label: 'OPEX CASH BUFFER', value: formatPKR(wcd.cashBuffer) },
            { label: 'INVENTORY HOLDING', value: formatPKR(wcd.inventory) },
            { label: 'TRADE RECEIVABLES', value: formatPKR(wcd.receivables) },
            { label: 'LESS: TRADE PAYABLES', value: formatPKR(-(Number(wcd.payables) || 0)) },
            { label: 'NET WORKING CAPITAL', value: formatPKR(workingCap), accent: true },
          ]
          const wcColW = pageWidth / wcItems.length
          wcItems.forEach((wItem, idx) => {
            const wx = startX + idx * wcColW
            doc
              .font('Helvetica-Bold')
              .fontSize(5.8)
              .fillColor(colors.muted)
              .text(wItem.label, wx + 6, currentY + 7, { width: wcColW - 10, lineBreak: false })
            doc
              .font('Helvetica-Bold')
              .fontSize(8)
              .fillColor(wItem.accent ? colors.pine : colors.slate)
              .text(wItem.value, wx + 6, currentY + 18, { width: wcColW - 10, lineBreak: false })
          })
          currentY += 43
        }

        // Year-1 (4-Quarter) Pro Forma Cashflow & Capital Recovery Trajectory
        if (rev > 0) {
          const monthlyOutflow = rev - net
          const quarters = [1, 2, 3, 4].map((qNum) => {
            const qRev = rev * 3
            const qOut = monthlyOutflow * 3
            const qNet = net * 3
            const cumNet = qNet * qNum
            const recoveryPct = totalInv > 0 ? Math.max(0, (cumNet / totalInv) * 100) : 0
            return {
              period: `Quarter ${qNum} (Months ${(qNum - 1) * 3 + 1}-${qNum * 3})`,
              revenue: formatPKR(qRev),
              outflow: formatPKR(qOut),
              netCash: formatPKR(qNet),
              recovery: totalInv > 0 ? `${recoveryPct.toFixed(1)}%` : '—',
            }
          })
          const annualRow = {
            period: 'Full Year 1 Annualized Run-Rate',
            revenue: formatPKR(rev * 12),
            outflow: formatPKR(monthlyOutflow * 12),
            netCash: formatPKR(net * 12),
            recovery: totalInv > 0 ? `${Math.max(0, ((net * 12) / totalInv) * 100).toFixed(1)}%` : '—',
          }

          ensureSpace(18 + 15 + 5 * 15 + 8)
          doc
            .font('Helvetica-Bold')
            .fontSize(7.8)
            .fillColor(colors.pine)
            .text('FIRST-YEAR QUARTERLY PRO FORMA CASHFLOW & CAPITAL RECOVERY', startX, currentY)
          currentY += 11

          doc.rect(startX, currentY, pageWidth, 15).fillAndStroke(colors.surfaceAlt, colors.lightBorder)
          doc.font('Helvetica-Bold').fontSize(6.3).fillColor(colors.muted)
          doc.text('OPERATING PERIOD', startX + 8, currentY + 4.5, { width: pageWidth * 0.34, lineBreak: false })
          doc.text('GROSS REVENUE', startX + pageWidth * 0.34, currentY + 4.5, {
            width: pageWidth * 0.17,
            align: 'right',
            lineBreak: false,
          })
          doc.text('TOTAL OUTFLOWS', startX + pageWidth * 0.51, currentY + 4.5, {
            width: pageWidth * 0.17,
            align: 'right',
            lineBreak: false,
          })
          doc.text('NET SURPLUS', startX + pageWidth * 0.68, currentY + 4.5, {
            width: pageWidth * 0.16,
            align: 'right',
            lineBreak: false,
          })
          doc.text('CAPEX RECOVERY', startX + pageWidth * 0.84, currentY + 4.5, {
            width: pageWidth * 0.16 - 8,
            align: 'right',
            lineBreak: false,
          })
          currentY += 15

          ;[...quarters, annualRow].forEach((qr, idx) => {
            const isTotal = idx === 4
            const rowBg = isTotal ? colors.mossSoft : idx % 2 === 0 ? colors.white : colors.surface
            doc.rect(startX, currentY, pageWidth, 15.5).fillAndStroke(rowBg, colors.lightBorder)
            doc
              .font(isTotal ? 'Helvetica-Bold' : 'Helvetica')
              .fontSize(7.3)
              .fillColor(isTotal ? colors.pine : colors.slate)
            doc.text(qr.period, startX + 8, currentY + 4.2, { width: pageWidth * 0.34, lineBreak: false })
            doc.text(qr.revenue, startX + pageWidth * 0.34, currentY + 4.2, {
              width: pageWidth * 0.17,
              align: 'right',
              lineBreak: false,
            })
            doc.text(qr.outflow, startX + pageWidth * 0.51, currentY + 4.2, {
              width: pageWidth * 0.17,
              align: 'right',
              lineBreak: false,
            })
            doc
              .font('Helvetica-Bold')
              .fillColor(net >= 0 ? colors.moss : colors.crimson)
              .text(qr.netCash, startX + pageWidth * 0.68, currentY + 4.2, {
                width: pageWidth * 0.16,
                align: 'right',
                lineBreak: false,
              })
            doc.fillColor(colors.pine).text(qr.recovery, startX + pageWidth * 0.84, currentY + 4.2, {
              width: pageWidth * 0.16 - 8,
              align: 'right',
              lineBreak: false,
            })
            currentY += 15.5
          })

          currentY += 10
        }

        // 3-Scenario Sensitivity & Stress-Test Matrix
        const scenarios = buildSensitivityScenarios(res)
        if (scenarios.length > 0) {
          ensureSpace(18 + 15 + scenarios.length * 15.5 + 10)
          doc
            .font('Helvetica-Bold')
            .fontSize(7.8)
            .fillColor(colors.pine)
            .text('SENSITIVITY & DOWNSIDE STRESS-TEST MATRIX (-15% / BASE / +15%)', startX, currentY)
          currentY += 11

          doc.rect(startX, currentY, pageWidth, 15).fillAndStroke(colors.surfaceAlt, colors.lightBorder)
          doc.font('Helvetica-Bold').fontSize(6.2).fillColor(colors.muted)
          doc.text('SCENARIO CASE', startX + 8, currentY + 4.5, { width: pageWidth * 0.34, lineBreak: false })
          doc.text('MONTHLY REVENUE', startX + pageWidth * 0.34, currentY + 4.5, {
            width: pageWidth * 0.17,
            align: 'right',
            lineBreak: false,
          })
          doc.text('MONTHLY SURPLUS', startX + pageWidth * 0.51, currentY + 4.5, {
            width: pageWidth * 0.17,
            align: 'right',
            lineBreak: false,
          })
          doc.text('ANNUAL ROI', startX + pageWidth * 0.68, currentY + 4.5, {
            width: pageWidth * 0.11,
            align: 'right',
            lineBreak: false,
          })
          doc.text('PAYBACK / VERDICT', startX + pageWidth * 0.79, currentY + 4.5, {
            width: pageWidth * 0.21 - 8,
            align: 'right',
            lineBreak: false,
          })
          currentY += 15

          scenarios.forEach((sc, idx) => {
            const rowBg = sc.isBase ? colors.sand : idx % 2 === 0 ? colors.white : colors.surface
            doc.rect(startX, currentY, pageWidth, 15.5).fillAndStroke(rowBg, colors.lightBorder)
            doc
              .font(sc.isBase ? 'Helvetica-Bold' : 'Helvetica')
              .fontSize(7.2)
              .fillColor(sc.isBase ? colors.pine : colors.slate)
              .text(sc.name, startX + 8, currentY + 4.2, { width: pageWidth * 0.34, lineBreak: false })
            doc.text(formatPKR(sc.revenue), startX + pageWidth * 0.34, currentY + 4.2, {
              width: pageWidth * 0.17,
              align: 'right',
              lineBreak: false,
            })
            doc
              .font('Helvetica-Bold')
              .fillColor(sc.net > 0 ? colors.moss : colors.crimson)
              .text(formatPKR(sc.net), startX + pageWidth * 0.51, currentY + 4.2, {
                width: pageWidth * 0.17,
                align: 'right',
                lineBreak: false,
              })
            doc
              .fillColor(colors.ink)
              .text(`${Math.round(sc.annualRoi * 100)}%`, startX + pageWidth * 0.68, currentY + 4.2, {
                width: pageWidth * 0.11,
                align: 'right',
                lineBreak: false,
              })
            const pbStr = sc.paybackMonths ? `${sc.paybackMonths.toFixed(1)}m · ${sc.viability}` : sc.viability
            doc
              .fillColor(sc.net > 0 ? colors.pine : colors.crimson)
              .text(pbStr, startX + pageWidth * 0.79, currentY + 4.2, {
                width: pageWidth * 0.21 - 8,
                align: 'right',
                lineBreak: false,
              })
            currentY += 15.5
          })
          currentY += 10
        }
      }

      // Complete Fixed Capital Expenditure Schedule Table (with multi-page repeating headers)
      if (Array.isArray(res.lines) && res.lines.length > 0) {
        const activeLines = res.lines.filter((l) => (Number(l?.qty) || 0) > 0 || (Number(l?.amount) || 0) > 0)
        const scheduleLines = activeLines.length > 0 ? activeLines : res.lines

        const drawScheduleTableHeader = () => {
          doc.rect(startX, currentY, pageWidth, 16).fillAndStroke(colors.pine, colors.pine)
          doc.font('Helvetica-Bold').fontSize(6.3).fillColor(colors.white)
          doc.text('#', startX + 6, currentY + 5, { width: 16, lineBreak: false })
          doc.text('ASSET / LINE ITEM DESCRIPTION', startX + 24, currentY + 5, {
            width: pageWidth * 0.34,
            lineBreak: false,
          })
          doc.text('CATEGORY', startX + pageWidth * 0.41, currentY + 5, {
            width: pageWidth * 0.19,
            lineBreak: false,
          })
          doc.text('UNIT COST', startX + pageWidth * 0.6, currentY + 5, {
            width: pageWidth * 0.14,
            align: 'right',
            lineBreak: false,
          })
          doc.text('QTY', startX + pageWidth * 0.74, currentY + 5, {
            width: pageWidth * 0.07,
            align: 'center',
            lineBreak: false,
          })
          doc.text('AMOUNT (PKR)', startX + pageWidth * 0.81, currentY + 5, {
            width: pageWidth * 0.19 - 8,
            align: 'right',
            lineBreak: false,
          })
          currentY += 16
        }

        ensureSpace(48)
        doc
          .font('Helvetica-Bold')
          .fontSize(7.8)
          .fillColor(colors.pine)
          .text(`ITEMIZED FIXED CAPITAL EXPENDITURE SCHEDULE (${scheduleLines.length} ITEMS)`, startX, currentY)
        currentY += 11
        drawScheduleTableHeader()

        scheduleLines.forEach((line, idx) => {
          ensureSpace(16, drawScheduleTableHeader)
          const rowBg = idx % 2 === 0 ? colors.white : colors.surface
          doc.rect(startX, currentY, pageWidth, 15.5).fillAndStroke(rowBg, colors.lightBorder)

          const cleanName = sanitizeText(line.name || 'Equipment Line', 65)
          const catLabel = CATEGORY_NAMES[line.category] || sanitizeText(line.category || 'General', 30)
          const qty = line.qty ?? 1
          const unitCost = line.unitCost != null ? formatPKR(line.unitCost) : '—'

          doc.font('Helvetica').fontSize(7.2).fillColor(colors.muted)
          doc.text(String(idx + 1).padStart(2, '0'), startX + 6, currentY + 4.2, { width: 16, lineBreak: false })

          const nameFont = selectFont(cleanName, 'Helvetica-Bold')
          doc
            .font(nameFont)
            .fillColor(colors.ink)
            .text(cleanName, startX + 24, currentY + 4.2, {
              features: containsArabic(cleanName) ? ['liga'] : undefined,
              align: containsArabic(cleanName) ? 'right' : 'left',
              width: pageWidth * 0.34,
              ellipsis: true,
              lineBreak: false,
            })

          doc
            .font('Helvetica')
            .fillColor(colors.slate)
            .text(catLabel, startX + pageWidth * 0.41, currentY + 4.2, {
              width: pageWidth * 0.19,
              ellipsis: true,
              lineBreak: false,
            })

          doc.text(unitCost, startX + pageWidth * 0.6, currentY + 4.2, {
            width: pageWidth * 0.14,
            align: 'right',
            lineBreak: false,
          })

          doc.text(String(qty), startX + pageWidth * 0.74, currentY + 4.2, {
            width: pageWidth * 0.07,
            align: 'center',
            lineBreak: false,
          })

          doc
            .font('Helvetica-Bold')
            .fillColor(colors.pine)
            .text(formatPKR(line.amount), startX + pageWidth * 0.81, currentY + 4.2, {
              width: pageWidth * 0.19 - 8,
              align: 'right',
              lineBreak: false,
            })

          currentY += 15.5
        })

        // Total Fixed Capital Footer Row
        ensureSpace(18, drawScheduleTableHeader)
        doc.rect(startX, currentY, pageWidth, 17).fillAndStroke(colors.surfaceAlt, colors.border)
        doc
          .font('Helvetica-Bold')
          .fontSize(7.6)
          .fillColor(colors.pine)
          .text('TOTAL FIXED CAPITAL EXPENDITURE', startX + 24, currentY + 4.8, {
            width: pageWidth * 0.55,
            lineBreak: false,
          })
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(colors.pine)
          .text(formatPKR(fixedCap), startX + pageWidth * 0.75, currentY + 4.6, {
            width: pageWidth * 0.25 - 8,
            align: 'right',
            lineBreak: false,
          })

        currentY += 25
      }

      // Feasibility Narrative Box
      if (res.narrative) {
        renderCalloutCard({
          eyebrow: 'Analytical Feasibility Commentary & Benchmarks',
          body: res.narrative,
          bgColor: colors.surface,
          borderColor: colors.border,
          accentColor: colors.pine,
          eyebrowColor: colors.pine,
        })
      }
    } else {
      ensureSpace(44)
      doc.roundedRect(startX, currentY, pageWidth, 38, 5).fillAndStroke(colors.surface, colors.lightBorder)
      doc.rect(startX, currentY + 3, 3.5, 32).fill(colors.brass)
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(colors.pine)
        .text('CAPEX FEASIBILITY MODEL PENDING CONFIGURATION', startX + 14, currentY + 7, { lineBreak: false })
      doc
        .font('Helvetica')
        .fontSize(7.8)
        .fillColor(colors.muted)
        .text(
          'No sector CapEx model has been saved yet for this venture. Configure a model in the Feasibility Lab (/app/lab) to populate itemized machinery schedules, working capital buffers, payback horizons, and pro forma quarterly cashflows.',
          startX + 14,
          currentY + 18,
          { width: pageWidth - 24 }
        )
      currentY += 46
    }

    // ─── SECTION 05: STATUTORY COMPLIANCE & GRANT PIPELINE ANNEX (OPTIONAL) ───
    const deadlinesList = Array.isArray(complianceDeadlines) ? complianceDeadlines.slice(0, 6) : []
    const grantsList = Array.isArray(grantApplications) ? grantApplications.slice(0, 6) : []

    if (deadlinesList.length > 0 || grantsList.length > 0) {
      renderSectionHeader('05', 'Statutory Compliance & Funding Pipeline', 'SECP / FBR Filings & Grant Dossiers')

      if (deadlinesList.length > 0) {
        ensureSpace(32 + deadlinesList.length * 16)
        doc
          .font('Helvetica-Bold')
          .fontSize(7.6)
          .fillColor(colors.pine)
          .text('VERIFIED STATUTORY & REGULATORY FILING CALENDAR', startX, currentY)
        currentY += 11

        doc.rect(startX, currentY, pageWidth, 15).fillAndStroke(colors.pine, colors.pine)
        doc.font('Helvetica-Bold').fontSize(6.2).fillColor(colors.white)
        doc.text('STATUTORY OBLIGATION', startX + 8, currentY + 4.5, { width: pageWidth * 0.42, lineBreak: false })
        doc.text('AUTHORITY', startX + pageWidth * 0.44, currentY + 4.5, { width: pageWidth * 0.16, lineBreak: false })
        doc.text('DUE SCHEDULE', startX + pageWidth * 0.6, currentY + 4.5, {
          width: pageWidth * 0.22,
          lineBreak: false,
        })
        doc.text('HORIZON', startX + pageWidth * 0.82, currentY + 4.5, {
          width: pageWidth * 0.18 - 8,
          align: 'right',
          lineBreak: false,
        })
        currentY += 15

        deadlinesList.forEach((dl, idx) => {
          ensureSpace(16)
          const rowBg = idx % 2 === 0 ? colors.white : colors.surface
          doc.rect(startX, currentY, pageWidth, 15.5).fillAndStroke(rowBg, colors.lightBorder)

          const dlTitle = sanitizeText(dl.title || 'Statutory Filing', 70)
          const dlAgency = sanitizeText(dl.agency || 'FBR / SECP', 24)
          const dlDue = sanitizeText(dl.dueDate || 'Scheduled', 32)
          const daysLeft = Number.isFinite(Number(dl.daysLeft)) ? Number(dl.daysLeft) : null
          const horizonStr =
            daysLeft === null
              ? 'Active'
              : daysLeft < 0
                ? `Overdue (${Math.abs(daysLeft)}d)`
                : daysLeft === 0
                  ? 'Due Today'
                  : `In ${daysLeft} days`

          doc
            .font(selectFont(dlTitle, 'Helvetica-Bold'))
            .fontSize(7.2)
            .fillColor(colors.ink)
            .text(dlTitle, startX + 8, currentY + 4.2, { width: pageWidth * 0.41, ellipsis: true, lineBreak: false })
          doc
            .font('Helvetica')
            .fillColor(colors.slate)
            .text(dlAgency, startX + pageWidth * 0.44, currentY + 4.2, {
              width: pageWidth * 0.15,
              ellipsis: true,
              lineBreak: false,
            })
          doc.text(dlDue, startX + pageWidth * 0.6, currentY + 4.2, {
            width: pageWidth * 0.21,
            ellipsis: true,
            lineBreak: false,
          })
          doc
            .font('Helvetica-Bold')
            .fillColor(daysLeft !== null && daysLeft <= 14 ? colors.crimson : colors.moss)
            .text(horizonStr, startX + pageWidth * 0.82, currentY + 4.2, {
              width: pageWidth * 0.18 - 8,
              align: 'right',
              lineBreak: false,
            })
          currentY += 15.5
        })
        currentY += 10
      }

      if (grantsList.length > 0) {
        ensureSpace(32 + grantsList.length * 16)
        doc
          .font('Helvetica-Bold')
          .fontSize(7.6)
          .fillColor(colors.pine)
          .text('TRACKED NON-DILUTIVE GRANTS & SUBSIDY PIPELINE', startX, currentY)
        currentY += 11

        doc.rect(startX, currentY, pageWidth, 15).fillAndStroke(colors.surfaceAlt, colors.lightBorder)
        doc.font('Helvetica-Bold').fontSize(6.2).fillColor(colors.muted)
        doc.text('PROGRAM / FACILITY', startX + 8, currentY + 4.5, { width: pageWidth * 0.42, lineBreak: false })
        doc.text('SPONSOR', startX + pageWidth * 0.44, currentY + 4.5, { width: pageWidth * 0.22, lineBreak: false })
        doc.text('AMOUNT', startX + pageWidth * 0.66, currentY + 4.5, { width: pageWidth * 0.16, lineBreak: false })
        doc.text('STATUS', startX + pageWidth * 0.82, currentY + 4.5, {
          width: pageWidth * 0.18 - 8,
          align: 'right',
          lineBreak: false,
        })
        currentY += 15

        grantsList.forEach((gr, idx) => {
          ensureSpace(16)
          const rowBg = idx % 2 === 0 ? colors.white : colors.surface
          doc.rect(startX, currentY, pageWidth, 15.5).fillAndStroke(rowBg, colors.lightBorder)

          const gTitle = sanitizeText(gr.grantTitle || gr.title || 'Grant Application', 65)
          const gSponsor = sanitizeText(gr.sponsor || 'Institutional Sponsor', 34)
          const gAmt = sanitizeText(gr.requestedAmount || 'Per Charter', 26)
          const gStatus = gr.status === 'SUBMITTED_EXTERNALLY' ? 'SUBMITTED' : sanitizeText(gr.status || 'DRAFT', 20)

          doc
            .font(selectFont(gTitle, 'Helvetica-Bold'))
            .fontSize(7.2)
            .fillColor(colors.ink)
            .text(gTitle, startX + 8, currentY + 4.2, { width: pageWidth * 0.41, ellipsis: true, lineBreak: false })
          doc
            .font('Helvetica')
            .fillColor(colors.slate)
            .text(gSponsor, startX + pageWidth * 0.44, currentY + 4.2, {
              width: pageWidth * 0.21,
              ellipsis: true,
              lineBreak: false,
            })
          doc.text(gAmt, startX + pageWidth * 0.66, currentY + 4.2, {
            width: pageWidth * 0.15,
            ellipsis: true,
            lineBreak: false,
          })
          doc
            .font('Helvetica-Bold')
            .fillColor(gStatus === 'SUBMITTED' ? colors.moss : colors.brassInk)
            .text(gStatus, startX + pageWidth * 0.82, currentY + 4.2, {
              width: pageWidth * 0.18 - 8,
              align: 'right',
              lineBreak: false,
            })
          currentY += 15.5
        })
        currentY += 10
      }
    }

    // ─── INSTITUTIONAL STATUTORY & ADVISORY DISCLAIMER ───
    const disclaimerText =
      'ADVISORY & REGULATORY NOTICE: Financial projections, capital expenditure schedules, payback horizons, and roadmap milestones in this dossier are planning estimates generated from founder-supplied parameters and sector benchmarks. They do not constitute legal, tax, audit, or investment advice. Verify statutory filings directly with SECP, FBR, provincial revenue authorities, or licensed legal/financial counsel prior to capital commitments.'
    const discHeight = measureText(doc, disclaimerText, 'Helvetica', 6.8, pageWidth - 20, { lineGap: 1.2 }) + 14
    ensureSpace(discHeight + 4)
    doc.roundedRect(startX, currentY, pageWidth, discHeight, 4).fillAndStroke(colors.surface, colors.lightBorder)
    doc
      .font('Helvetica')
      .fontSize(6.8)
      .fillColor(colors.muted)
      .text(disclaimerText, startX + 10, currentY + 7, {
        width: pageWidth - 20,
        lineGap: 1.2,
      })

    // ─── NUMBERED INSTITUTIONAL FOOTERS ON EVERY PAGE (ZERO RUNAWAY PAGES) ───
    const range = doc.bufferedPageRange()
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i)
      const oldBottomMargin = doc.page.margins.bottom
      doc.page.margins.bottom = 0

      const footerLineY = doc.page.height - 34
      doc.rect(startX, footerLineY, pageWidth, 0.6).fill(colors.border)
      doc.rect(startX, footerLineY, 36, 1.2).fill(colors.pine)

      doc
        .font('Helvetica-Bold')
        .fontSize(6.8)
        .fillColor(colors.pine)
        .text('Business Craft Guide', startX, footerLineY + 7, {
          width: 110,
          lineBreak: false,
        })

      doc
        .font('Helvetica')
        .fontSize(6.6)
        .fillColor(colors.muted)
        .text(`Institutional Venture Dossier  ·  Ref ${dossierRef}  ·  Confidential`, startX + 82, footerLineY + 7, {
          width: pageWidth - 170,
          lineBreak: false,
        })

      doc
        .font('Helvetica-Bold')
        .fontSize(6.8)
        .fillColor(colors.slate)
        .text(`Page ${i + 1} of ${range.count}`, endX - 80, footerLineY + 7, {
          width: 80,
          align: 'right',
          lineBreak: false,
        })

      doc.page.margins.bottom = oldBottomMargin
    }

    doc.end()
  })
}

/**
 * Generate a dedicated standalone CapEx & Financial Feasibility Study PDF for a saved CapexModel
 */
export function generateCapexReportPdf({ model, user } = {}, outputStream) {
  const title = sanitizeText(model?.title || 'Capital Expenditure Feasibility Study', 140)
  const regionObj = model?.region ? { name: model.region.name, province: model.region.province } : null
  const syntheticPlan = {
    businessName: title,
    industry: model?.sectorName || 'Enterprise Feasibility',
    stage: 'revenue',
    entityType: 'pvt_ltd',
    budgetRange:
      (model?.result?.totalInvestment || 0) >= 5000000
        ? 'above5m'
        : (model?.result?.totalInvestment || 0) >= 2000000
          ? '2m_5m'
          : '500k_2m',
    compiledAt: model?.createdAt || new Date().toISOString(),
    executiveSummary:
      model?.notes ||
      model?.result?.narrative ||
      'Standalone capital expenditure, operating margin, sensitivity stress-test, and working capital feasibility assessment.',
    stages: [],
  }
  const syntheticProfile = {
    businessName: title,
    industry: model?.sectorName || 'Enterprise Feasibility',
    stage: 'revenue',
    entityType: 'pvt_ltd',
    teamSize: model?.result?.employees || model?.inputs?.employees || 1,
    country: 'Pakistan',
    region: regionObj,
    primaryGoal: model?.notes
      ? `Analyst Notes: ${model.notes}`
      : `Deploy ${formatPKR(model?.result?.totalInvestment || 0)} across fixed assets and working capital at ${model?.facilitySize || 'standard'} facility scale.`,
  }
  return generateBusinessPlanPdf(
    {
      plan: syntheticPlan,
      profile: syntheticProfile,
      tasks: [],
      capexModel: model,
      user: user || model?.owner || model?.user,
    },
    outputStream
  )
}

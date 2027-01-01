import { createContext, useContext, useEffect, useState } from 'react'
import { translateUi } from '../lib/urduLanding'

const STORAGE_KEY = 'bcg_lang'

const DICTIONARY = {
  en: {
    brand: 'Business Craft Guide',
    brandTag: 'Digital Advisory & Mentorship OS',
    skipToContent: 'Skip to main content',
    workspaceSection: 'Founder Workspace',
    ecosystemSection: 'Ecosystem & Intelligence',
    yourWorkspace: 'Your workspace',
    navApply: 'Mentor application',
    navMentorPanel: 'Mentor panel',
    navOverview: 'Overview',
    navStudio: 'Venture Studio',
    navAdvisor: 'AI Business Advisor',
    navRoadmap: 'Roadmap Engine',
    navToolkits: 'Financial Toolkits',
    navLab: 'Feasibility Lab',
    navMentors: 'Mentor Marketplace',
    navCompliance: 'Compliance & Grants',
    navModels: 'Sector Benchmarks',
    navStudies: 'Sector Studies',
    navOutreach: 'Mentor Activity',
    navRegions: 'Regional Clusters',
    navAdmin: 'Administration',
    notifications: 'Notifications',
    noNotifications: 'No alerts yet. Verified compliance reminders and session alerts appear here.',
    dashboardTitle: 'Dashboard',
    dashboardGreetingPrefix: 'Good day,',
    dashboardSubtitle:
      'Welcome to the Business Craft Guide operating portal. Access your guided roadmap, financial toolkits, advisor directory, and compliance radar.',
    viewRoadmapBtn: 'View My Roadmap',
    feasibilityLabBtn: 'Feasibility Lab',
    operatingModules: 'Operating Modules',
    gettingStartedTitle: 'Getting Started Checklist',
    gettingStartedSubtitle: 'Complete these four steps to build your launch-ready venture plan.',
    dismissTour: 'Dismiss checklist',
    signOut: 'Sign out',
    langSwitchLabel: 'اردو',
    langSwitchTitle: 'Switch to Urdu (RTL)',
    calculatorsOfflineBadge: 'Offline Ready Calculators',
    calculatorsHeading: 'Financial Toolkits & Starter Agreements',
  },
  ur: {
    brand: 'بزنس کرافٹ گائیڈ',
    brandTag: 'کاروباری رہنمائی اور مینٹرشپ سسٹم',
    skipToContent: 'اصل مواد پر جائیں',
    workspaceSection: 'بانی ورک سپیس',
    ecosystemSection: 'ایکو سسٹم اور رپورٹس',
    yourWorkspace: 'آپ کی ورک اسپیس',
    navApply: 'مینٹر کی درخواست',
    navMentorPanel: 'مینٹر پینل',
    navOverview: 'جائزہ',
    navStudio: 'کاروباری مرکز',
    navAdvisor: 'اے آئی بزنس مشیر',
    navRoadmap: 'روڈ میپ انجن',
    navToolkits: 'مالیاتی ٹول کٹس',
    navLab: 'فزیبلٹی لیب',
    navMentors: 'مینٹرز ڈائریکٹری',
    navCompliance: 'ٹیکس اور گرانٹس ریڈار',
    navModels: 'محفوظ شدہ پلانز',
    navStudies: 'شعبہ جاتی کیس اسٹڈیز',
    navOutreach: 'علاقائی سرگرمیاں',
    navRegions: 'علاقائی کلسٹرز',
    navAdmin: 'ایڈمن کنسول',
    notifications: 'اطلاعات',
    noNotifications: 'ابھی کوئی اطلاع موجود نہیں۔ ٹیکس اور سیشن یاد دہانیاں یہاں ظاہر ہوں گی۔',
    dashboardTitle: 'ڈیش بورڈ',
    dashboardGreetingPrefix: 'خوش آمدید،',
    dashboardSubtitle:
      'بزنس کرافٹ گائیڈ پورٹل میں خوش آمدید۔ یہاں سے اپنا روڈ میپ، مالیاتی ماڈلز، مینٹرز اور ریگولیٹری ریڈار منظم کریں۔',
    viewRoadmapBtn: 'میرا روڈ میپ دیکھیں',
    feasibilityLabBtn: 'فزیبلٹی لیب',
    operatingModules: 'بنیادی ماڈیولز',
    gettingStartedTitle: 'آغاز کار چیک لسٹ',
    gettingStartedSubtitle: 'اپنا کاروباری منصوبہ مکمل کرنے کے لیے ان چار مراحل کی پیروی کریں۔',
    dismissTour: 'فہرست چھپائیں',
    signOut: 'سائن آؤٹ',
    langSwitchLabel: 'EN',
    langSwitchTitle: 'انگریزی میں تبدیل کریں',
    calculatorsOfflineBadge: 'آف لائن دستیاب کیلکولیٹرز',
    calculatorsHeading: 'مالیاتی ٹول کٹس اور معاہدے',
  },
}

const I18nContext = createContext({
  lang: 'en',
  dir: 'ltr',
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => DICTIONARY.en[key] || key,
  tr: (text) => text,
})

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved === 'ur' ? 'ur' : 'en'
    } catch {
      return 'en'
    }
  })

  const dir = lang === 'ur' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    try {
      localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      // Ignore storage errors in private mode
    }
  }, [lang, dir])

  function toggleLang() {
    setLang((current) => (current === 'en' ? 'ur' : 'en'))
  }

  function t(key) {
    return DICTIONARY[lang]?.[key] ?? DICTIONARY.en[key] ?? key
  }

  return (
    <I18nContext.Provider value={{ lang, dir, setLang, toggleLang, t, tr: (text) => translateUi(lang, text) }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  return useContext(I18nContext)
}

// Translate only interface copy explicitly supplied by the application.
export function UiText({ text }) {
  const { tr } = useI18n()
  return tr(text)
}

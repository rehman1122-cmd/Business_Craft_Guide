import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { useSyncExternalStore } from 'react'

export const languages = ['Auto', 'English', 'Urdu', 'Roman Urdu']
const eventName = 'bcg:advisor-language'
const transient = new Map()
function subscribe(notify) {
  window.addEventListener('storage', notify)
  window.addEventListener(eventName, notify)
  return () => {
    window.removeEventListener('storage', notify)
    window.removeEventListener(eventName, notify)
  }
}

export function useAdvisorLanguage() {
  const { user } = useAuth()
  const { lang } = useI18n()
  const key = 'bcg_advisor_language_' + (user?.id || 'guest')
  const preference = useSyncExternalStore(subscribe, () => {
    if (transient.has(key)) return transient.get(key)
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })
  const language = languages.includes(preference) ? preference : lang === 'ur' ? 'Urdu' : 'Auto'
  function setLanguage(value) {
    if (!languages.includes(value)) return
    try {
      localStorage.setItem(key, value)
      transient.delete(key)
    } catch {
      transient.set(key, value)
    }
    window.dispatchEvent(new Event(eventName))
  }
  return {
    language,
    setLanguage,
    studioLanguage: language === 'Auto' ? (lang === 'ur' ? 'Urdu' : 'English') : language,
  }
}

export function welcomeFor(language, original) {
  if (language === 'Urdu')
    return {
      role: 'assistant',
      content:
        '### آپ کس فیصلے میں مدد چاہتے ہیں؟\nاپنا شہر، بجٹ اور دستیاب وقت بتائیں۔ ہم کاروباری خیالات، اخراجات اور پہلے گاہک تک پہنچنے کا طریقہ دیکھ سکتے ہیں۔\n\nآپ کا سوال، حالیہ گفتگو اور کاروبار کی بنیادی معلومات اے آئی سروس کو بھیجی جا سکتی ہیں۔ نجی معلومات شامل نہ کریں۔',
      suggestions: [
        'میرے بجٹ میں کون سا کاروبار شروع ہو سکتا ہے؟',
        'ابتدائی خرچ کا حساب کیسے لگاؤں؟',
        'پہلا گاہک کیسے ملے گا؟',
      ],
    }
  if (language === 'Roman Urdu')
    return {
      role: 'assistant',
      content:
        '### Aap kis faislay mein madad chahte hain?\nApna shehar, budget aur dastiyab waqt batayein. Hum karobar ke khayalat, kharch aur pehle grahak tak pohanchne ka tareeqa dekh sakte hain.\n\nAap ka sawal, haal ki guftagu aur karobar ki bunyadi maloomat AI service ko bheji ja sakti hain. Zaati maloomat shamil na karein.',
      suggestions: [
        'Mere budget mein kaunsa karobar shuru ho sakta hai?',
        'Shuru ka kharch kaise nikalun?',
        'Pehla grahak kaise milega?',
      ],
    }
  return original
}

export function advisorInput(language) {
  return language === 'Urdu'
    ? 'کاروبار، اخراجات یا پہلے گاہک کے بارے میں پوچھیں…'
    : language === 'Roman Urdu'
      ? 'Karobar, kharch ya pehle grahak ke baare mein poochhein…'
      : 'Ask about business models, costs or finding your first customer…'
}

export function providerLabel(message) {
  if (message.provider !== 'Business Craft Advisor') return 'Answered by ' + message.provider
  if (message.language === 'Urdu' || /[\u0600-\u06ff]/.test(message.content))
    return 'مقامی رہنمائی · لائیو اے آئی دستیاب نہیں'
  if (message.language === 'Roman Urdu') return 'Maqami rehnumai · Live AI dastiyab nahin'
  return 'Offline guide · Live AI unavailable'
}

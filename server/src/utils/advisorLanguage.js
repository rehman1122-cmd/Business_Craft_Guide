// A choice in the interface applies to the current reply, even mid-conversation.
export const replyLanguages = ['Auto', 'English', 'Urdu', 'Roman Urdu']

const rules = {
  Auto: 'Match the latest question’s language and script. Understand Urdu written in Latin letters as Roman Urdu.',
  English: 'Write the whole reply in English, using the Latin alphabet.',
  Urdu: 'Write clear, conversational Pakistani Urdu in the Urdu alphabet (اردو رسم الخط). Do not use Roman Urdu, English prose or Devanagari.',
  'Roman Urdu':
    'Write natural Pakistani Urdu using Latin letters only (Roman Urdu), for example “Aap pehle teen grahakon se baat karein.” Do not use Urdu script, Devanagari or English prose.',
}

export function languageRule(language) {
  if (!replyLanguages.includes(language) || language === 'Auto') return rules.Auto
  return (
    'Selected response language for this turn, including headings, examples, lists and questions: ' +
    rules[language] +
    ' This selection takes priority over the wording of the question, prior conversation and profile. Keep names, numbers and official abbreviations accurate.'
  )
}

export function replyLanguage(language, message) {
  if (language !== 'Auto' && replyLanguages.includes(language)) return language
  if (/\p{Script=Arabic}/u.test(message)) return 'Urdu'
  if (
    /\b(kharch|kharcha|paisa|paise|paisay|kahan|kaha|laun|karobar|shuru|apna|apne|madad|mujhay|kaise|kese|kaisay|mujhe|mera|meri|karun|karoon|batao|chahiye|kitna|kitne|karein|karain|chahta|bataen|kya)\b/i.test(
      message
    )
  )
    return 'Roman Urdu'
  return 'Auto'
}

export function localizedSuggestions(language) {
  if (language === 'Urdu')
    return ['پہلے گاہک تک کیسے پہنچوں؟', 'ابتدائی خرچ کا حساب کیسے لگاؤں؟', 'اگلے سات دن کا منصوبہ بنائیں۔']
  if (language === 'Roman Urdu')
    return [
      'Pehle grahak tak kaise pohanchun?',
      'Shuru ka kharch kaise nikalun?',
      'Aglay saat din ka mansuba banayein.',
    ]
  return null
}

export function localReply(language, message) {
  const roman = language === 'Roman Urdu'
  if (!roman && language !== 'Urdu') return null
  const choose = (ur, latin) => (roman ? latin : ur)
  if (
    /cost|budget|margin|profit|capital|investment|payback|price|capex|kharch|munafa|qeemat|lagat|سرمایہ|خرچ|قیمت|منافع|لاگت|بجٹ/i.test(
      message
    )
  )
    return choose(
      'فی فروخت بچت نکالنے کے لیے قیمت میں سے اس فروخت کا خرچ کم کریں۔ پھر ماہانہ مستقل خرچ کو فی فروخت بچت پر تقسیم کریں۔ اس سے پتا چلے گا کہ خرچ پورا کرنے کے لیے کتنی فروخت چاہیے۔ اگر بچت صفر یا منفی ہو تو پہلے قیمت یا خرچ بدلیں۔',
      'Har farokht ki qeemat se us ka kharch nikaalein. Phir maheene ka mustaqil kharch is bachat par taqseem karein. Is se pata chalega ke kharcha poora karne ke liye kitni farokht chahiye. Agar bachat sifar ya kam hai to pehle qeemat ya kharch badlein.'
    )
  if (/secp|fbr|tax|register|grant|loan|funding|qarz|رجسٹر|قرض|ٹیکس|گرانٹ/i.test(message))
    return choose(
      'اپنا شہر، کاروبار کی قسم اور مطلوبہ رجسٹریشن یا اسکیم لکھیں۔ متعلقہ سرکاری ادارے کی ویب سائٹ سے اہلیت، ضروری کاغذات اور آخری تاریخ کی تصدیق کریں۔ مقامی رہنما تازہ قواعد کی تصدیق نہیں کر سکتا۔',
      'Apna shehar, karobar ki qisam aur scheme ka naam likhein. Mutaliqa sarkari idaray ki website par ahliyat, zaroori kaghazat aur aakhri tareekh dekh lein. Maqami rehnuma taaza qawaid ki tasdeeq nahin kar sakta.'
    )
  if (/idea|khayal|آئیڈیا|خیال/i.test(message))
    return choose(
      'کم خرچ میں اپنی موجودہ مہارت سے آغاز کریں۔ مثلاً گھر پر ٹیوشن، آرڈر پر کھانا یا مقامی دکانوں کی مصنوعات کی تصویریں بنانا۔ ایک کام چنیں اور اوزار خریدنے سے پہلے تین ممکنہ گاہکوں سے قیمت پر بات کریں۔',
      'Kam kharch mein apni maharat se shuru karein. Misal ke taur par ghar par tuition, order par khana ya dukaanon ki cheezon ki tasveerein banana. Ek kaam chunein aur samaan khareedne se pehle teen mumkin grahakon se qeemat par baat karein.'
    )
  return choose(
    'اس ہفتے ایک خدمت اور ایک قسم کے گاہک پر توجہ دیں۔ پہلے دو دن تین لوگوں سے ان کی ضرورت پوچھیں۔ پھر ایک مختصر پیشکش قیمت کے ساتھ بھیجیں۔ ہفتے کے آخر میں دیکھیں کتنے لوگ واقعی ادائیگی پر تیار تھے۔',
    'Is haftay ek khidmat aur ek qisam ke grahak par tawajjo dein. Pehle do din teen logon se un ki zaroorat poochhein. Phir qeemat ke saath apni peshkash bhejein. Haftay ke aakhir mein dekhein kitne log waqai adaigi par tayyar thay.'
  )
}

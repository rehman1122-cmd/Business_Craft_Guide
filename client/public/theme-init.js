(function () {
  try {
    const lang = localStorage.getItem('bcg_lang')
    if (lang === 'ur') {
      document.documentElement.lang = 'ur'
      document.documentElement.dir = 'rtl'
    }
    const t = localStorage.getItem('bcg_theme')
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark')
    }
  } catch {
    // Storage can be unavailable (private mode); the light theme is the safe default.
  }
})()

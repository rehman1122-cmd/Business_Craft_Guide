export function printDraft(name, body) {
  const page = document.createElement('article')
  page.className = 'venture-print'
  page.dir = 'auto'
  const title = document.createElement('h1')
  title.textContent = name
  const text = document.createElement('div')
  text.textContent = body
  page.append(title, text)
  printPage(page)
}

export function printPage(page) {
  document.querySelectorAll('body > .venture-print').forEach((old) => old.remove())
  page.classList.add('venture-print')
  document.body.append(page)
  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup)
    page.remove()
  }
  window.addEventListener('afterprint', cleanup, { once: true })
  try {
    window.print()
  } catch (error) {
    cleanup()
    throw error
  }
}

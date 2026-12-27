// Only the formatting below can create elements. All message content stays in React text nodes.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_]+_)/g).map((part, index) => {
    if (index % 2 === 0) return part
    if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`'))
      return (
        <code key={index} className="rounded bg-black/5 px-1 font-mono text-xs dark:bg-white/10">
          {part.slice(1, -1)}
        </code>
      )
    return <em key={index}>{part.slice(1, -1)}</em>
  })
}

export function AdvisorText({ text, language }) {
  const script =
    language === 'Urdu' ? 'ur' : language === 'Roman Urdu' ? 'ur-Latn' : language === 'English' ? 'en' : undefined
  return (
    <div
      lang={script}
      dir={script === 'ur' ? 'rtl' : script ? 'ltr' : 'auto'}
      className="advisor-prose text-start break-words [overflow-wrap:anywhere]"
    >
      {String(text ?? '')
        .split(/\r?\n/)
        .map((line, i) => {
          if (!line.trim()) return <div key={i} className="h-2" />
          if (line === '---') return <hr key={i} className="my-3 border-line dark:border-white/10" />
          if (/^#{1,3} /.test(line))
            return (
              <h3 key={i} className="font-serif text-base font-bold mt-3 mb-1 text-pine dark:text-green-200">
                {inline(line.replace(/^#{1,3} /, ''))}
              </h3>
            )
          if (line.startsWith('#### '))
            return (
              <h4 key={i} className="mt-2 text-xs font-bold uppercase tracking-wider">
                {inline(line.slice(5))}
              </h4>
            )
          if (line.startsWith('>'))
            return (
              <blockquote key={i} className="my-1 border-l-2 border-moss pl-3">
                {inline(line.slice(1).trim())}
              </blockquote>
            )
          const item = line.match(/^([•*-]|\d+\.)\s+(.+)$/)
          if (item)
            return (
              <div key={i} className="flex items-start gap-2 my-1">
                <span className="font-bold">{item[1].endsWith('.') ? item[1] : '•'}</span>
                <span className="min-w-0">{inline(item[2])}</span>
              </div>
            )
          return <div key={i}>{inline(line)}</div>
        })}
    </div>
  )
}

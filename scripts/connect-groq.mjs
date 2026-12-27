import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const key = readFileSync(0, 'utf8').trim()
if (!/^gsk_[a-zA-Z0-9_-]{20,180}$/.test(key)) {
  console.error('This does not look like a Groq key. Nothing was changed.')
  process.exit(1)
}
const file = new URL('../server/.env', import.meta.url)
const temp = new URL('../server/.env.' + randomUUID() + '.tmp', import.meta.url)
let content = readFileSync(file, 'utf8')
if (/^\s*(?:export\s+)?GROQ_API_KEY\s*=\s*['"]?gsk_/m.test(content)) {
  console.error('There is already a Groq key on this server. The existing key was kept.')
  process.exit(1)
}
for (const [name, value] of Object.entries({
  AI_PROVIDER: 'groq',
  AI_MODEL: 'openai/gpt-oss-120b',
  GROQ_API_KEY: key,
})) {
  const pattern = new RegExp('^[ \\t]*(?:export[ \\t]+)?' + name + '[ \\t]*=.*$', 'gm')
  const line = name + '=' + value
  content = pattern.test(content) ? content.replace(pattern, line) : content.trimEnd() + '\n' + line + '\n'
}
try {
  writeFileSync(temp, content, { mode: 0o600, flag: 'wx' })
  renameSync(temp, file)
} finally {
  try {
    unlinkSync(temp)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}
console.log('Key saved on this Mac. Restart the server to use Groq. No request was sent.')

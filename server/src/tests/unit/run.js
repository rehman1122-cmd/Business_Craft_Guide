/**
 * Cross-platform runner for the unit suite: `npm run test:unit`.
 * Lists *.test.js in this folder itself, so it works on Node 20 (no --test glob support),
 * Windows cmd.exe/PowerShell and POSIX shells alike. Each file runs in its own process.
 */
import { run } from 'node:test'
import { spec } from 'node:test/reporters'
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = dirname(fileURLToPath(import.meta.url))
const files = readdirSync(dir)
  .filter((name) => name.endsWith('.test.js'))
  .sort()
  .map((name) => join(dir, name))

const stream = run({ files, concurrency: 1 })
stream.on('test:fail', () => {
  process.exitCode = 1
})
stream.compose(new spec()).pipe(process.stdout)

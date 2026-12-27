import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const outputFile = 'business-craft-guide.zip'

if (fs.existsSync(outputFile)) {
  fs.unlinkSync(outputFile)
}

console.log('Packaging project into ' + outputFile + ' (excluding secrets, node_modules, and dist)...')

const excludePatterns = [
  '.env',
  '.env.*',
  '*.env',
  '*.env.*',
  '**/.env',
  '**/.env.*',
  'server/.env',
  'server/.env.*',
  'client/.env',
  'client/.env.*',
  'node_modules/**',
  '*/node_modules/**',
  'client/node_modules/**',
  'server/node_modules/**',
  'dist/**',
  '*/dist/**',
  'client/dist/**',
  'server/dist/**',
  '.git/**',
  '*.log',
  '*.zip',
  '.DS_Store',
  '**/.DS_Store',
]

const zipArgs = excludePatterns.map((pat) => `-x "${pat}"`).join(' ')
const cmd = `zip -r ${outputFile} . ${zipArgs}`

try {
  execSync(cmd, { stdio: 'inherit' })
  console.log(`\nVerification: Inspecting ${outputFile} for any accidental secret leaks...`)
  const listing = execSync(`zip -sf ${outputFile}`).toString()
  const leakedEnv = listing.split('\n').filter((f) => {
    const trimmed = f.trim()
    return (
      (trimmed.endsWith('.env') || trimmed.includes('.env.') || trimmed.endsWith('.env.local')) &&
      !trimmed.endsWith('.env.example')
    )
  })

  if (leakedEnv.length > 0) {
    console.error('CRITICAL ERROR: Found secret files in package archive:', leakedEnv)
    fs.unlinkSync(outputFile)
    process.exit(1)
  }

  console.log('Package verification passed: zero .env files found.')
  console.log(`Archive generated successfully: ${outputFile}`)
} catch (err) {
  console.error('Packaging failed:', err.message)
  process.exit(1)
}

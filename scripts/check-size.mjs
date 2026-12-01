// Fails the build when an entry grows past its gzip budget.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const budgets = { 'dist/index.js': 6 }

let failed = false
for (const [file, kb] of Object.entries(budgets)) {
  const size = gzipSync(readFileSync(file)).length / 1024
  const ok = size <= kb
  failed ||= !ok
  console.log(`${ok ? 'ok  ' : 'OVER'} ${file} ${size.toFixed(2)} KB gzip (budget ${kb} KB)`)
}
if (failed) process.exit(1)

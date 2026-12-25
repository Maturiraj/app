// Pokreće testove i ispisuje samo sažetak i greške, da agent ne čita cijeli zapisnik.
// Primjeri: node scripts/provjera.mjs            svi testovi
//           node scripts/provjera.mjs discere security
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

const areas = process.argv.slice(2)
const targets = areas.map((area) => {
  const dir = join('__tests__', area)
  return existsSync(dir) ? dir : area
})
const missing = targets.filter((target) => !existsSync(target))
if (missing.length) {
  console.error(`Ne postoji: ${missing.join(', ')}`)
  process.exit(2)
}

const work = mkdtempSync(join(tmpdir(), 'provjera-'))
const out = join(work, 'rezultat.json')
const run = spawnSync(
  process.execPath,
  [join('node_modules', 'vitest', 'vitest.mjs'), 'run', ...targets.map((t) => t.replaceAll('\\', '/')),
    '--silent', '--reporter=json', `--outputFile=${out}`],
  { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
)

let report = null
if (existsSync(out)) report = JSON.parse(readFileSync(out, 'utf8'))
rmSync(work, { recursive: true, force: true })

if (!report) {
  console.error('Vitest nije vratio rezultat. Kraj zapisnika:')
  console.error(`${run.error ?? ''}${run.stdout ?? ''}${run.stderr ?? ''}`.slice(-2000))
  process.exit(1)
}

const failures = []
for (const file of report.testResults) {
  const name = relative(process.cwd(), file.name).replaceAll('\\', '/')
  const failed = file.assertionResults.filter((test) => test.status === 'failed')
  for (const test of failed) failures.push([name, test.fullName, test.failureMessages?.[0] ?? ''])
  if (file.status === 'failed' && !failed.length) failures.push([name, 'datoteka se nije učitala', file.message ?? ''])
}

console.log(`Prošlo ${report.numPassedTests}, palo ${report.numFailedTests}, datoteka ${report.testResults.length}`)
for (const [file, test, message] of failures.slice(0, 20)) {
  console.log(`\nPAD ${file}\n  ${test}\n  ${message.split('\n').slice(0, 4).join('\n  ').slice(0, 500)}`)
}
if (failures.length > 20) console.log(`\nJoš ${failures.length - 20} padova.`)
process.exit(run.status ?? 1)

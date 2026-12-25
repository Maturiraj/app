// Otvoreni PR-ovi i CI svih repozitorija, jedan redak po PR-u.
// node scripts/integration/stanje.mjs          sve
// node scripts/integration/stanje.mjs --novo   samo promjene od zadnjeg pokretanja
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ORG = 'Maturiraj'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
// Ne 'stanje.json': tu datoteku koristi sastavi.mjs.
export const STATE = path.join(ROOT, '.sastav', 'pr-stanje.json')

export function ciStatus(runs) {
  if (!runs.length) return 'bez CI-ja'
  const failed = runs.filter((run) => run.status === 'completed' && !['success', 'skipped', 'neutral'].includes(run.conclusion))
  if (failed.length) return `PADA: ${failed.map((run) => run.name).join(', ')}`
  return runs.every((run) => run.status === 'completed') ? 'zeleno' : 'u tijeku'
}

/** Razlika dvaju stanja oblika { 'app#27': 'redak' }. */
export function changes(before, now) {
  return [
    ...Object.keys(now).filter((key) => now[key] !== before[key]).map((key) => now[key]),
    ...Object.keys(before).filter((key) => !(key in now)).map((key) => `${key} više nije otvoren`),
  ]
}

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN
  const gh = spawnSync('gh', ['auth', 'token'], { encoding: 'utf8' })
  return gh.status === 0 ? gh.stdout.trim() : ''
}

async function main() {
  const auth = token()
  const get = async (url) => {
    const res = await fetch(`https://api.github.com/${url}`, {
      headers: { Accept: 'application/vnd.github+json', ...(auth && { Authorization: `Bearer ${auth}` }) },
    })
    if (!res.ok) throw new Error(`GitHub ${res.status} za ${url}${auth ? '' : '. Bez prijave vrijedi 60 zahtjeva na sat: gh auth login'}`)
    return res.json()
  }
  const found = await get(`search/issues?q=org:${ORG}+is:pr+is:open&sort=created&per_page=100`)
  const now = {}
  await Promise.all(found.items.map(async (pr) => {
    const repo = pr.repository_url.split('/').pop()
    const { check_runs: runs } = await get(`repos/${ORG}/${repo}/commits/refs/pull/${pr.number}/head/check-runs?per_page=100`)
    const key = `${repo}#${pr.number}`
    now[key] = `${key} ${pr.draft ? '[nacrt] ' : ''}${ciStatus(runs)} | ${pr.title}`
  }))

  let before = {}
  try { before = JSON.parse(readFileSync(STATE, 'utf8')) } catch { /* prvo pokretanje */ }
  mkdirSync(path.dirname(STATE), { recursive: true })
  writeFileSync(STATE, JSON.stringify(now))

  const lines = process.argv.includes('--novo') ? changes(before, now) : Object.values(now)
  console.log(lines.sort().join('\n') || 'Nema promjena.')
  if (found.total_count > found.items.length) console.log(`Prikazano ${found.items.length} od ${found.total_count}.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1 })
}

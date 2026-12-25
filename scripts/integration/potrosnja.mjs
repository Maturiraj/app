// Potrošnja tokena Claude Codea iz lokalnih zapisnika. Ništa ne šalje i ne ispisuje sadržaj razgovora.
// node scripts/integration/potrosnja.mjs [--dana 7] [--projekt maturiraj]
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const size = (content) => (typeof content === 'string' ? content.length
  : (content ?? []).reduce((sum, part) => sum + (part.text?.length ?? 0), 0))

function label({ name, input = {} }) {
  if (name === 'Read') return `Read ${String(input.file_path).replaceAll('\\', '/').split('/').slice(-3).join('/')}`
  // Samo naziv naredbe: argumenti mogu sadržavati tajne.
  if (name === 'Bash') return `Bash ${String(input.command).trim().split(/\s+/)[0].split('/').pop().replace(/=.*/, '=…')}`
  return name
}

/** Zbraja retke zapisnika (JSONL) od zadanog trenutka za projekt čija putanja sadrži `project`. */
export function summarize(lines, { since = 0, project = '' } = {}) {
  const messages = new Map()
  const calls = new Map()
  const results = new Map()
  for (const line of lines) {
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    if (!entry.message || !(Date.parse(entry.timestamp) >= since)) continue
    if (!String(entry.cwd).toLowerCase().includes(project.toLowerCase())) continue
    const { id, model, usage, content } = entry.message
    // Isti odgovor zapisan je u više redaka, pa vrijedi zadnji.
    if (id && usage) messages.set(id, { model, usage, session: entry.sessionId })
    for (const part of Array.isArray(content) ? content : []) {
      if (part.type === 'tool_use') calls.set(part.id, label(part))
      if (part.type === 'tool_result') results.set(part.tool_use_id, size(part.content))
    }
  }
  const models = {}
  const sessions = {}
  for (const { model, usage, session } of messages.values()) {
    const row = models[model] ??= { odgovora: 0, ulaz: 0, uCache: 0, izCachea: 0, izlaz: 0 }
    row.odgovora += 1
    row.ulaz += usage.input_tokens ?? 0
    row.uCache += usage.cache_creation_input_tokens ?? 0
    row.izCachea += usage.cache_read_input_tokens ?? 0
    row.izlaz += usage.output_tokens ?? 0
    sessions[session] = (sessions[session] ?? 0) + (usage.input_tokens ?? 0)
      + (usage.cache_creation_input_tokens ?? 0) + (usage.output_tokens ?? 0)
  }
  const tools = {}
  for (const [id, chars] of results) {
    const row = tools[calls.get(id) ?? 'nepoznato'] ??= { puta: 0, znakova: 0 }
    row.puta += 1
    row.znakova += chars
  }
  return { models, sessions, tools }
}

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const full = path.join(dir, item.name)
    return item.isDirectory() ? files(full) : item.name.endsWith('.jsonl') ? [full] : []
  })
}

function main() {
  const arg = (name, fallback) => {
    const at = process.argv.indexOf(`--${name}`)
    return at > 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback
  }
  const days = Number(arg('dana', 7))
  if (!(days > 0)) throw new Error('--dana mora biti pozitivan broj')
  const since = Date.now() - days * 86400000
  const root = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(homedir(), '.claude'), 'projects')
  let logs
  try { logs = files(root) } catch { throw new Error(`Nema zapisnika u ${root}`) }
  const lines = logs.filter((file) => statSync(file).mtimeMs >= since).flatMap((file) => readFileSync(file, 'utf8').split('\n'))
  const { models, sessions, tools } = summarize(lines, { since, project: arg('projekt', 'maturiraj') })
  if (!Object.keys(models).length) return console.log('Nema potrošnje u tom razdoblju.')

  const n = (value) => String(value).replace(/\B(?=(\d{3})+$)/g, '.')
  console.log('Tokeni po modelu')
  for (const [model, row] of Object.entries(models)) {
    console.log(`  ${model}: ${n(row.odgovora)} odgovora, ulaz ${n(row.ulaz)}, u cache ${n(row.uCache)}, iz cachea ${n(row.izCachea)}, izlaz ${n(row.izlaz)}`)
  }
  console.log('Najskuplji razgovori (bez čitanja iz cachea)')
  for (const [id, total] of Object.entries(sessions).sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log(`  ${id}: ${n(total)}`)
  console.log('Najviše teksta u kontekst')
  for (const [name, row] of Object.entries(tools).sort((a, b) => b[1].znakova - a[1].znakova).slice(0, 15)) {
    console.log(`  ${name}: ${n(row.znakova)} znakova, ${row.puta}×`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main() } catch (error) { console.error(error.message); process.exitCode = 1 }
}

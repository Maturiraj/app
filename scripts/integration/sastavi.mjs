// Sastavlja aplikaciju: datoteke modula preuzima iz njihovih repozitorija, iz
// commita zapisanih u integration/modules.lock.json. Kod modula zato živi samo
// u repozitoriju svog vlasnika, a app sadrži okvir i popis verzija.
//
//   node scripts/integration/sastavi.mjs                          sastavi zaključane verzije
//   node scripts/integration/sastavi.mjs --modul ispiti=../ispiti uzmi lokalnu kopiju modula
//   node scripts/integration/sastavi.mjs --modul ispiti=../ispiti --prati
//   node scripts/integration/sastavi.mjs --zakljucaj ispiti[=SHA] zaključaj novu verziju (zadano: main)
//   node scripts/integration/sastavi.mjs --provjeri               vlasništvo i podudarnost, bez pisanja
//   node scripts/integration/sastavi.mjs --ukloni-kopije          izbaci kopije modula iz gita
//
// --prepisi odbacuje lokalne izmjene sastavljenih datoteka.
import { execFile, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, watch, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify, parseArgs } from 'node:util'

const run = promisify(execFile)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OWNERSHIP = path.join(ROOT, 'integration', 'ownership.json')
const LOCK = path.join(ROOT, 'integration', 'modules.lock.json')
const WORK = path.join(ROOT, '.sastav')
const STATE = path.join(WORK, 'stanje.json')
const REMOTE = process.env.MODULI_URL || 'https://github.com/Maturiraj'
// Datoteke koje pripadaju samom app repozitoriju, a nisu upisane u ownership.json.
const APP_ONLY = ['integration/', 'scripts/integration/', '.github/', '.claude/', 'AGENTS.md', 'CLAUDE.md', '.rgignore']
// Datoteke koje modul drži za sebe i nikad ne ulaze u sastav.
const MODULE_ONLY = ['README.md', 'AGENTS.md', 'CLAUDE.md', '.gitignore', '.rgignore', '.github/', '.claude/']
const MARK = ['# >>> sastav modula', '# <<< sastav modula']

const fail = (message) => { throw new Error(message) }
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
const under = (list, file) => list.some((entry) => entry === file || (entry.endsWith('/') && file.startsWith(entry)))
const splitNul = (text) => text.split('\0').filter(Boolean)

function gitSync(cwd, args, { input, env } = {}) {
  const out = spawnSync('git', ['-C', cwd, ...args], {
    input, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, env: { ...process.env, ...env },
  })
  if (out.error) throw out.error
  if (out.status !== 0) fail(`git ${args[0]}: ${out.stderr.trim()}`)
  return out.stdout
}

const manifest = readJson(OWNERSHIP)
const lock = readJson(LOCK)
const exact = new Map()
const prefixes = []
for (const [owner, desc] of Object.entries(manifest.owners)) {
  if (desc.mappings.length) fail(`${owner}: mappings nisu podržani, koristi iste putanje u modulu i aplikaciji`)
  for (const file of desc.identityPaths) exact.set(file, owner)
  for (const prefix of desc.prefixes ?? []) prefixes.push([prefix, owner])
}
prefixes.sort((a, b) => b[0].length - a[0].length)
const ownerOf = (file) => exact.get(file) ?? prefixes.find(([prefix]) => file.startsWith(prefix))?.[1] ?? null
const isLocalOnly = (owner, file) => Object.hasOwn(manifest.owners[owner].localOnly, file)
const modules = Object.keys(lock.modules).filter((name) => name !== 'app')

/** Zaključani izvor svake datoteke modula: Map putanja -> commit. */
function lockedFiles(name) {
  const { baseCommit, pathCommits, deleted } = lock.modules[name]
  const gone = new Set(deleted)
  return new Map(manifest.owners[name].identityPaths
    .filter((file) => !gone.has(file))
    .map((file) => [file, pathCommits[file] ?? baseCommit]))
}

const cacheOf = (name) => path.join(WORK, 'cache', `${name}.git`)

async function fetchCommits(name, commits) {
  const cache = cacheOf(name)
  if (!existsSync(path.join(cache, 'HEAD'))) {
    mkdirSync(cache, { recursive: true })
    await run('git', ['init', '--quiet', '--bare', cache])
  }
  for (const commit of commits) {
    if (!/^[0-9a-f]{40}$/.test(commit)) fail(`${name}: očekivan puni SHA, dobiveno "${commit}"`)
    const has = await run('git', ['-C', cache, 'cat-file', '-e', `${commit}^{commit}`]).then(() => true, () => false)
    if (has) continue
    await run('git', ['-C', cache, 'fetch', '--quiet', '--depth', '1', '--no-tags', `${REMOTE}/${name}`, commit],
      { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
      .catch((error) => fail(`${name}: commit ${commit.slice(0, 12)} nije dohvatljiv. ${(error.stderr ?? '').trim()}`))
  }
}

async function inParallel(items, limit, work) {
  const queue = [...items]
  await Promise.all(Array.from({ length: limit }, async () => {
    while (queue.length) await work(queue.shift())
  }))
}

/** Map putanja -> { mode, oid } za jedan commit u spremištu modula. */
function treeOf(name, commit) {
  const rows = new Map()
  for (const row of splitNul(gitSync(cacheOf(name), ['ls-tree', '-r', '-z', commit]))) {
    const [meta, file] = row.split('\t')
    const [mode, , oid] = meta.split(' ')
    rows.set(file, { mode, oid })
  }
  return rows
}

async function lockedEntries(names) {
  await inParallel(names, 6, (name) => fetchCommits(name, new Set(lockedFiles(name).values())))
  const entries = new Map()
  for (const name of names) {
    const trees = new Map()
    for (const [file, commit] of lockedFiles(name)) {
      if (!trees.has(commit)) trees.set(commit, treeOf(name, commit))
      const entry = trees.get(commit).get(file) ?? fail(`${name}: ${file} ne postoji u ${commit.slice(0, 12)}`)
      if (!entry.mode.startsWith('100')) fail(`${name}: ${file} nije obična datoteka`)
      entries.set(file, { ...entry, name })
    }
  }
  return entries
}

function hashFiles(files) {
  if (!files.length) return new Map()
  const out = gitSync(ROOT, ['hash-object', '--no-filters', '--stdin-paths'], {
    input: files.map((file) => path.join(ROOT, file)).join('\n'),
  }).trim().split('\n')
  return new Map(files.map((file, index) => [file, out[index]]))
}

// Na poslužitelju za build mapa .git ne mora postojati.
const hasGit = existsSync(path.join(ROOT, '.git'))
const trackedFiles = () => (hasGit ? new Set(splitNul(gitSync(ROOT, ['ls-files', '-z']))) : new Set())
const loadState = () => (existsSync(STATE) ? readJson(STATE) : {})

function saveState(state) {
  mkdirSync(WORK, { recursive: true })
  writeJson(STATE, state)
}

/** Sastavljene datoteke skriva od `git status` u app repozitoriju. */
function hideFromGit(files) {
  if (!hasGit) return
  const target = path.resolve(ROOT, gitSync(ROOT, ['rev-parse', '--git-path', 'info/exclude']).trim())
  const old = existsSync(target) ? readFileSync(target, 'utf8') : ''
  const start = old.indexOf(MARK[0])
  const end = old.indexOf(MARK[1])
  const rest = start >= 0 && end > start ? old.slice(0, start) + old.slice(end + MARK[1].length).replace(/^\n/, '') : old
  const lines = files.map((file) => `/${file.replace(/([\\*?[\]])/g, '\\$1')}`)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, `${rest && !rest.endsWith('\n') ? `${rest}\n` : rest}${[MARK[0], ...lines, MARK[1]].join('\n')}\n`)
}

function checkout(name, files) {
  const work = mkdtempSync(path.join(tmpdir(), 'sastav-'))
  try {
    const env = { GIT_DIR: cacheOf(name), GIT_WORK_TREE: ROOT, GIT_INDEX_FILE: path.join(work, 'index') }
    const flags = ['-c', 'core.autocrlf=false']
    const rows = files.map(([file, { mode, oid }]) => `${mode} ${oid}\t${file}\0`).join('')
    gitSync(ROOT, [...flags, 'update-index', '-z', '--index-info'], { input: rows, env })
    gitSync(ROOT, [...flags, 'checkout-index', '--all', '--force'], { env })
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

/** Datoteke iz lokalne kopije modula, uključujući one koje još nisu u commitu. */
function localFiles(name, dir) {
  const listed = splitNul(gitSync(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']))
  const files = []
  const wrong = []
  for (const file of new Set(listed)) {
    if (under(MODULE_ONLY, file) || isLocalOnly(name, file)) continue
    if (!statSync(path.join(dir, file), { throwIfNoEntry: false })?.isFile()) continue
    const owner = ownerOf(file)
    if (owner === name) files.push(file)
    else wrong.push(`  ${file}: ${owner ? `pripada repozitoriju ${owner}` : 'nema vlasnika, dodaj ga u app/integration/ownership.json'}`)
  }
  if (wrong.length) fail(`${name} sadrži datoteke koje nisu njegove:\n${wrong.slice(0, 20).join('\n')}`)
  return files
}

async function compose(overlays, { overwrite = false } = {}) {
  const tracked = trackedFiles()
  const state = loadState()
  const locked = modules.filter((name) => !overlays.has(name)
    && [...lockedFiles(name).keys()].some((file) => !tracked.has(file)))
  const wanted = await lockedEntries(locked)
  // Dok su kopije još u gitu, one su izvor i alat ih ne dira.
  for (const file of [...wanted.keys()]) if (tracked.has(file)) wanted.delete(file)

  const local = new Map()
  for (const [name, dir] of overlays) for (const file of localFiles(name, dir)) local.set(file, dir)
  const overlaid = new Set()
  for (const name of overlays.keys()) {
    for (const file of lockedFiles(name).keys()) if (tracked.has(file)) overlaid.add(file)
  }

  const targets = new Set([...wanted.keys(), ...local.keys()])
  const present = [...new Set([...targets, ...Object.keys(state), ...overlaid])].filter((file) => existsSync(path.join(ROOT, file)))
  const current = hashFiles(present)
  const edited = present.filter((file) => !tracked.has(file) && !local.has(file)
    && current.get(file) !== wanted.get(file)?.oid && current.get(file) !== state[file])
  if (edited.length && !overwrite) {
    fail(`Ove su datoteke izmijenjene u app, a pripadaju modulima. Prenesi izmjenu u modul ili pokreni s --prepisi:\n${
      edited.slice(0, 20).map((file) => `  ${file} (${ownerOf(file)})`).join('\n')}`)
  }

  for (const file of present) if (!targets.has(file)) rmSync(path.join(ROOT, file), { force: true })
  for (const name of locked) {
    const files = [...wanted].filter(([file, entry]) => entry.name === name && current.get(file) !== entry.oid)
    if (files.length) checkout(name, files)
  }
  for (const [file, dir] of local) {
    mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true })
    copyFileSync(path.join(dir, file), path.join(ROOT, file))
  }

  const next = Object.fromEntries([...wanted].map(([file, { oid }]) => [file, oid]))
  const added = [...local.keys()].filter((file) => !tracked.has(file))
  for (const [file, oid] of hashFiles(added)) next[file] = oid
  saveState(next)
  hideFromGit(Object.keys(next).sort())
  const how = [...overlays.keys()].map((name) => `${name} iz lokalne kopije`)
  console.log(`Sastavljeno: ${Object.keys(next).length} datoteka iz modula${how.length ? `, ${how.join(', ')}` : ''}.`)
}

async function verify() {
  const tracked = trackedFiles()
  const problems = []
  const copies = modules.filter((name) => [...lockedFiles(name).keys()].some((file) => tracked.has(file)))
  const entries = await lockedEntries(copies)
  const index = new Map(splitNul(gitSync(ROOT, ['ls-files', '-s', '-z'])).map((row) => {
    const [meta, file] = row.split('\t')
    return [file, meta.split(' ')[1]]
  }))
  for (const file of tracked) {
    if (under(APP_ONLY, file)) continue
    const owner = ownerOf(file)
    if (owner === 'app' || modulesWithLocal(file).length) continue
    if (!owner) problems.push(`${file}: nema vlasnika`)
    else if (entries.get(file)?.oid !== index.get(file)) problems.push(`${file}: mijenja se u repozitoriju ${owner}`)
  }
  const migrations = lockedFiles('server').keys().filter((file) => /^supabase\/migrations\/.*\.sql$/.test(file)).toArray().sort()
  if (JSON.stringify([...lock.migrationOrder].sort()) !== JSON.stringify(migrations)) {
    problems.push('migrationOrder ne odgovara migracijama iz modula server')
  }
  if (problems.length) fail(`Provjera nije prošla:\n${problems.slice(0, 30).map((line) => `  ${line}`).join('\n')}`)
  console.log(`U redu: ${tracked.size} datoteka u app, ${copies.length} modula još ima kopije.`)
}

const modulesWithLocal = (file) => Object.keys(manifest.owners).filter((name) => isLocalOnly(name, file))

/** Zaključava cijeli modul na jedan commit i usklađuje popis njegovih datoteka. */
async function pin(name, requested) {
  if (!modules.includes(name)) fail(`Nepoznat modul: ${name}`)
  const tracked = trackedFiles()
  if ([...lockedFiles(name).keys()].some((file) => tracked.has(file))) {
    fail(`${name} još ima kopije u app. Koristi compose.py --request ili prvo pokreni --ukloni-kopije.`)
  }
  const commit = requested || gitSync(ROOT, ['ls-remote', `${REMOTE}/${name}`, 'refs/heads/main']).split('\t')[0]
  await fetchCommits(name, [commit])
  const files = [...treeOf(name, commit).keys()].filter((file) => !under(MODULE_ONLY, file) && !isLocalOnly(name, file)).sort()
  const wrong = files.filter((file) => ownerOf(file) !== name)
  if (wrong.length) fail(`${name} sadrži tuđe datoteke ili datoteke bez vlasnika:\n  ${wrong.slice(0, 20).join('\n  ')}`)
  const before = new Set(lockedFiles(name).keys())
  const after = new Set(files)
  manifest.owners[name].identityPaths = files
  lock.modules[name] = { ...lock.modules[name], baseCommit: commit, pathCommits: {}, deleted: [] }
  if (name === 'server') {
    const migrations = files.filter((file) => /^supabase\/migrations\/.*\.sql$/.test(file))
    lock.migrationOrder = [...lock.migrationOrder.filter((file) => after.has(file)),
      ...migrations.filter((file) => !lock.migrationOrder.includes(file))]
  }
  writeJson(OWNERSHIP, manifest)
  writeJson(LOCK, lock)
  const added = files.filter((file) => !before.has(file)).length
  const removed = [...before].filter((file) => !after.has(file)).length
  console.log(`${name} zaključan na ${commit.slice(0, 12)}: ${files.length} datoteka, novih ${added}, uklonjenih ${removed}.`)
}

/** Jednokratni prijelaz: moduli ostaju na disku, ali više nisu u gitu repozitorija app. */
async function removeCopies() {
  if (gitSync(ROOT, ['status', '--porcelain']).trim()) fail('Radna kopija mora biti čista.')
  await verify()
  const tracked = trackedFiles()
  const entries = await lockedEntries(modules)
  const copies = [...entries.keys()].filter((file) => tracked.has(file))
  const extras = []
  for (const name of modules) {
    if (!Object.keys(manifest.owners[name].localOnly).length) continue
    await fetchCommits(name, [lock.modules[name].baseCommit])
    const source = treeOf(name, lock.modules[name].baseCommit)
    for (const file of Object.keys(manifest.owners[name].localOnly)) {
      // Uklanja se samo ono što vlasnik doista ima, i što app ne drži za sebe.
      if (tracked.has(file) && !exact.has(file) && source.has(file) && !isLocalOnly('app', file)
        && gitSync(ROOT, ['rev-parse', `:${file}`]).trim() === source.get(file).oid) extras.push(file)
    }
  }
  const spec = [...new Set([...copies, ...extras])].join('\0')
  gitSync(ROOT, ['--literal-pathspecs', 'rm', '-r', '--cached', '--quiet', '--pathspec-from-file=-', '--pathspec-file-nul'], { input: spec })
  for (const file of extras) rmSync(path.join(ROOT, file), { force: true })
  console.log(`Uklonjeno iz gita: ${copies.length} kopija i ${new Set(extras).size} pomoćnih datoteka. Pregledaj i napravi commit.`)
  await compose(new Map(), { overwrite: true })
}

const { values } = parseArgs({
  options: {
    modul: { type: 'string', multiple: true, default: [] },
    zakljucaj: { type: 'string', multiple: true, default: [] },
    prati: { type: 'boolean' },
    provjeri: { type: 'boolean' },
    prepisi: { type: 'boolean' },
    'ukloni-kopije': { type: 'boolean' },
  },
})

function parseOverlays() {
  return new Map(values.modul.map((value) => {
    const [name, ...rest] = value.split('=')
    const dir = path.resolve(rest.join('=') || path.join(ROOT, '..', name))
    if (!modules.includes(name)) fail(`Nepoznat modul: ${name}`)
    if (!existsSync(dir)) fail(`Ne postoji: ${dir}`)
    return [name, dir]
  }))
}

try {
  if (values['ukloni-kopije']) await removeCopies()
  else if (values.provjeri) await verify()
  else {
    for (const value of values.zakljucaj) await pin(...value.split('='))
    const overlays = parseOverlays()
    await compose(overlays, { overwrite: values.prepisi })
    if (values.prati) {
      let timer
      for (const dir of overlays.values()) {
        watch(dir, { recursive: true }, (_event, file) => {
          if (file && /(^|[\\/])(\.git|node_modules)([\\/]|$)/.test(file)) return
          clearTimeout(timer)
          timer = setTimeout(() => compose(overlays).catch((error) => console.error(error.message)), 200)
        })
      }
      console.log('Pratim izmjene. Prekid: Ctrl+C.')
    }
  }
} catch (error) {
  console.error(`sastavi: ${error.message}`)
  process.exitCode = 1
}

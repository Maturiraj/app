// node --test scripts/integration/sastavi.node.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const TOOL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sastavi.mjs')
const root = mkdtempSync(path.join(tmpdir(), 'sastavi-test-'))
after(() => rmSync(root, { recursive: true, force: true }))
const app = path.join(root, 'app')
const igra = path.join(root, 'igra')

function git(cwd, ...args) {
  const out = spawnSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' })
  assert.equal(out.status, 0, out.stderr)
  return out.stdout.trim()
}
function write(dir, file, text) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
  writeFileSync(path.join(dir, file), text)
}
function commit(dir) {
  git(dir, 'add', '-A')
  git(dir, 'commit', '-qm', 'x')
  return git(dir, 'rev-parse', 'HEAD')
}
const tool = (...args) => spawnSync(process.execPath, [path.join(app, 'scripts/integration/sastavi.mjs'), ...args], {
  encoding: 'utf8', env: { ...process.env, MODULI_URL: pathToFileURL(root).href },
})
const read = (file) => readFileSync(path.join(app, file), 'utf8')

for (const dir of [app, igra]) {
  mkdirSync(dir)
  git(dir, 'init', '-q', '-b', 'main')
}
git(igra, 'config', 'uploadpack.allowAnySHA1InWant', 'true')
write(igra, 'app/igra/[id]/page.js', 'v1\n')
const v1 = commit(igra)
const owner = (identityPaths, prefixes) => ({ identityPaths, prefixes, mappings: [], localOnly: {} })
const pinned = (baseCommit) => ({ baseCommit, pathCommits: {}, deleted: [] })
write(app, 'integration/ownership.json', JSON.stringify({ version: 1, owners: {
  app: owner(['.gitignore'], []), igra: owner(['app/igra/[id]/page.js'], ['app/igra/']), server: owner([], ['supabase/']),
} }))
write(app, 'integration/modules.lock.json', JSON.stringify({ version: 1, migrationOrder: [], modules: { app: pinned(v1), igra: pinned(v1), server: pinned(v1) } }))
write(app, '.gitignore', '.sastav/\n')
mkdirSync(path.join(app, 'scripts/integration'), { recursive: true })
copyFileSync(TOOL, path.join(app, 'scripts/integration/sastavi.mjs'))

test('uklanja kopije iz gita, a datoteke ostaju sastavljene', () => {
  write(app, 'app/igra/[id]/page.js', 'v1\n')
  commit(app)
  const check = tool('--provjeri')
  assert.equal(check.status, 0, check.stderr)
  const out = tool('--ukloni-kopije')
  assert.equal(out.status, 0, out.stderr)
  commit(app)
  assert.equal(git(app, 'ls-files', 'app'), '')
  assert.equal(git(app, 'status', '--porcelain'), '')
  assert.equal(read('app/igra/[id]/page.js'), 'v1\n')
})

test('vraća datoteke koje nedostaju', () => {
  rmSync(path.join(app, 'app'), { recursive: true })
  assert.equal(tool().status, 0)
  assert.equal(read('app/igra/[id]/page.js'), 'v1\n')
})

test('ne gazi izmjenu napravljenu u app umjesto u modulu', () => {
  write(app, 'app/igra/[id]/page.js', 'krivo mjesto\n')
  const out = tool()
  assert.equal(out.status, 1)
  assert.match(out.stderr, /\(igra\)/)
  assert.equal(read('app/igra/[id]/page.js'), 'krivo mjesto\n')
  assert.equal(tool('--prepisi').status, 0)
  assert.equal(read('app/igra/[id]/page.js'), 'v1\n')
})

test('koristi lokalnu kopiju modula i odbija tuđu datoteku', () => {
  write(igra, 'app/igra/[id]/page.js', 'v2\n')
  write(igra, 'app/igra/novo.js', 'novo\n')
  assert.equal(tool('--modul', `igra=${igra}`).status, 0)
  assert.equal(read('app/igra/[id]/page.js'), 'v2\n')
  assert.equal(read('app/igra/novo.js'), 'novo\n')
  write(igra, 'supabase/x.sql', '')
  const out = tool('--modul', `igra=${igra}`)
  assert.equal(out.status, 1)
  assert.match(out.stderr, /pripada repozitoriju server/)
  rmSync(path.join(igra, 'supabase'), { recursive: true })
  assert.equal(tool().status, 0)
  assert.equal(read('app/igra/[id]/page.js'), 'v1\n')
  assert.equal(existsSync(path.join(app, 'app/igra/novo.js')), false)
})

test('zaključava novu verziju, uključujući nove i obrisane datoteke', () => {
  rmSync(path.join(igra, 'app/igra/[id]'), { recursive: true })
  commit(igra)
  const out = tool('--zakljucaj', 'igra')
  assert.equal(out.status, 0, out.stderr)
  assert.equal(existsSync(path.join(app, 'app/igra/[id]/page.js')), false)
  assert.equal(read('app/igra/novo.js'), 'novo\n')
  commit(app)
  assert.equal(tool('--provjeri').status, 0)
})

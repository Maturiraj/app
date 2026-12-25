// Provjerava modul u cijeloj aplikaciji. Pokreće se iz repozitorija modula:
//   node ../app/scripts/integration/provjeri-modul.mjs                 svi testovi
//   node ../app/scripts/integration/provjeri-modul.mjs discere security samo ta područja
//   node ../app/scripts/integration/provjeri-modul.mjs --dev            pokreni aplikaciju i prati izmjene
//
// Svaka radna kopija modula dobiva vlastitu aplikaciju u mapi .sastavi pokraj
// repozitorija app, pa se paralelni agenti ne ometaju.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, symlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const dev = args.includes('--dev')

function output(cwd, ...command) {
  const out = spawnSync('git', ['-C', cwd, ...command], { encoding: 'utf8' })
  if (out.status !== 0) throw new Error(out.stderr.trim())
  return out.stdout.trim()
}
const step = (cwd, ...command) => {
  const { status } = spawnSync(process.execPath, command, { cwd, stdio: 'inherit' })
  if (status !== 0) process.exit(status ?? 1)
}

try {
  const modul = output(process.cwd(), 'rev-parse', '--show-toplevel')
  const name = path.basename(output(modul, 'remote', 'get-url', 'origin')).replace(/\.git$/, '')
  if (!existsSync(path.join(APP, 'node_modules'))) throw new Error(`Prvo pokreni npm ci u ${APP}`)

  const id = createHash('sha256').update(modul).digest('hex').slice(0, 6)
  const work = path.join(APP, '..', '.sastavi', `${name}-${id}`)
  const head = output(APP, 'rev-parse', 'HEAD')
  if (existsSync(work)) output(work, 'checkout', '--quiet', '--force', '--detach', head)
  else output(APP, 'worktree', 'add', '--quiet', '--detach', work, head)
  const packages = path.join(work, 'node_modules')
  if (!existsSync(packages)) symlinkSync(path.join(APP, 'node_modules'), packages, 'junction')

  const compose = [path.join('scripts', 'integration', 'sastavi.mjs'), '--prepisi', '--modul', `${name}=${modul}`]
  step(work, ...compose)
  if (dev) {
    // Turbopack ne prati vezu na node_modules izvan projekta, pa dev koristi webpack.
    const children = [
      spawn(process.execPath, [...compose, '--prati'], { cwd: work, stdio: 'inherit' }),
      spawn(process.execPath, [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'dev', '--webpack'], { cwd: work, stdio: 'inherit' }),
    ]
    for (const child of children) child.on('exit', (code) => { children.forEach((other) => other.kill()); process.exitCode = code ?? 0 })
  } else {
    step(work, path.join('scripts', 'integration', 'provjera.mjs'), ...args)
    const scan = spawnSync(process.execPath, [path.join('scripts', 'security', 'exam-secret-scan.mjs')], { cwd: work, encoding: 'utf8' })
    if (scan.status !== 0) {
      const leaks = scan.stdout.split('\n').filter((line) => line.includes('PAD'))
      throw new Error(`Provjera ispitnih ključeva nije prošla.\n${leaks.join('\n') || scan.stderr.slice(-1500)}`)
    }
    console.log('Ispitni ključevi: u redu.')
  }
} catch (error) {
  console.error(`provjeri-modul: ${error.message}`)
  process.exitCode = 1
}

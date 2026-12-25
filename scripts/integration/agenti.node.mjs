// node --test scripts/integration/agenti.node.mjs
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { summarize } from './potrosnja.mjs'
import { changes, ciStatus, STATE } from './stanje.mjs'

const done = (name, conclusion) => ({ name, status: 'completed', conclusion })

test('CI: pad ima prednost pred provjerom u tijeku', () => {
  assert.equal(ciStatus([]), 'bez CI-ja')
  assert.equal(ciStatus([done('a', 'success'), done('b', 'skipped')]), 'zeleno')
  assert.equal(ciStatus([done('a', 'success'), { name: 'b', status: 'in_progress' }]), 'u tijeku')
  assert.equal(ciStatus([done('a', 'failure'), { name: 'b', status: 'queued' }]), 'PADA: a')
})

test('stanje: ispisuje samo novo, promijenjeno i zatvoreno', () => {
  assert.deepEqual(changes({ a: 'a 1', b: 'b 1', c: 'c 1' }, { a: 'a 1', b: 'b 2', d: 'd 1' }), ['b 2', 'd 1', 'c više nije otvoren'])
})

test('stanje: ne dira datoteku koju koristi sastavi.mjs', () => {
  assert.notEqual(path.basename(STATE), 'stanje.json')
})

test('potrošnja: isti odgovor broji jednom, a stare i tuđe zapise preskače', () => {
  const row = (extra, message) => JSON.stringify({ timestamp: '2026-12-25T10:00:00Z', cwd: 'C:\\Desktop\\Maturiraj\\app', sessionId: 's', ...extra, message })
  const answer = (id, output) => ({ id, model: 'm', usage: { input_tokens: 10, cache_read_input_tokens: 5, output_tokens: output },
    content: [{ type: 'tool_use', id: 't', name: 'Bash', input: { command: 'TOKEN=tajna curl x' } }] })
  const { models, sessions, tools } = summarize([
    row({}, answer('1', 1)), row({}, answer('1', 7)),
    row({}, { content: [{ type: 'tool_result', tool_use_id: 't', content: [{ type: 'text', text: 'abcd' }] }] }),
    row({ timestamp: '2026-01-01T10:00:00Z' }, answer('2', 100)), row({ cwd: '/ductura' }, answer('3', 100)), 'nije json',
  ], { since: Date.parse('2026-12-20'), project: 'maturiraj' })
  assert.deepEqual(models, { m: { odgovora: 1, ulaz: 10, uCache: 0, izCachea: 5, izlaz: 7 } })
  assert.deepEqual(sessions, { s: 17 })
  assert.deepEqual(tools, { 'Bash TOKEN=…': { puta: 1, znakova: 4 } })
})

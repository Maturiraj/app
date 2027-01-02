import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
const source = readFileSync(new URL('../../lib/config/featureFlags.js', import.meta.url))
const js = await import('data:text/javascript;base64,' + source.toString('base64'))
const keys = Object.values(js.FEATURE_FLAGS)
assert.equal(keys.length, 7)
const predicates = [js.isBillingCheckoutEnabled, js.isParentPortalEnabled,
  js.isParentLinkingV2Enabled, js.isAiEndpointsEnabled, js.isAgentApiEnabled, js.isGameModeEnabled]
const rows = []
for (let mask = 0; mask < 128; mask++) {
  rows.push(keys.map((_, i) => mask & (1 << i) ? 'true' : 'false'))
}
for (const value of [undefined, 'TRUE', '1', ' true', 'true ', '']) {
  keys.forEach((_, i) => rows.push(keys.map((_, j) => i === j ? value : 'true')))
}
const expected = rows.map(row => {
  const env = Object.fromEntries(keys.flatMap((k,i) => row[i] === undefined ? [] : [[k,row[i]]]))
  return predicates.map(f => Number(f(env))).join('')
})
const input = rows.map(row => row.join('|')).join('\n') + '\nmissing\n'
const actual = execFileSync(process.argv[2], {input, encoding:'utf8'}).trimEnd().split('\n')
assert.deepEqual(actual, [...expected,'000000'])
console.log(rows.length, 'JS/Blood cases plus malformed input OK')

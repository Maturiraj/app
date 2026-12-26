import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import manifest from '@/app/manifest'
import sitemap from '@/app/sitemap'
import nextConfig from '@/next.config.mjs'

describe('javne datoteke za tražilice i aplikaciju', () => {
  it('ikone iz manifesta i service workera postoje', () => {
    const sw = readFileSync('public/sw.js', 'utf8').match(/\/icons\/[\w-]+\.png/g)
    for (const src of [...sw, ...manifest().icons.map((icon) => icon.src)]) {
      expect(existsSync(`public${src}`), src).toBe(true)
    }
  })

  it('privatne stranice imaju noindex i nisu u sitemapu', async () => {
    const rules = await nextConfig.headers()
    const hidden = rules
      .filter((rule) => rule.headers.some((header) => header.key === 'X-Robots-Tag'))
      .map((rule) => rule.source.replace('/:rest*', ''))
    expect(hidden).toContain('/dashboard')
    for (const { url } of sitemap()) {
      const path = new URL(url).pathname
      expect(hidden.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)), path).toBe(false)
    }
  })
})

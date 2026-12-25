import { webcrypto } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ admin: vi.fn(), user: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createAdminClient: mocks.admin, createClient: mocks.user }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.admin }))

import { GET as unsubscribe } from '@/app/api/email/unsubscribe/route'
import { GET as archive } from '@/app/api/cron/medicinar/archive-expired-targets/route'
import { POST as quickMessage } from '@/app/api/quick-message/route'
import { validateAgentInput } from '@/lib/agent-core/validation'
import { isDevBypass } from '@/lib/auth/devBypass'
import { createUnsubscribeToken, verifyUnsubscribeToken } from '@/lib/email/unsubscribeToken'

const ID = '10000000-0000-4000-8000-000000000001'
const OTHER = '10000000-0000-4000-8000-000000000002'

beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('UNSUBSCRIBE_SECRET', 'tajna') })
afterEach(() => vi.unstubAllEnvs())

describe('odjava od emailova', () => {
  const open = token => unsubscribe(new Request('http://x/api/email/unsubscribe?token=' + encodeURIComponent(token)))

  it('odbija stari nepotpisani, tuđi i pokvareni token bez diranja baze', async () => {
    const valid = createUnsubscribeToken(ID)
    for (const bad of [btoa(ID + ':unsubscribe'), valid.replace(ID, OTHER), valid.slice(0, -1) + (valid.endsWith('0') ? '1' : '0'), valid + '.x']) {
      expect((await open(bad)).headers.get('location')).toContain('unsubscribe=invalid')
    }
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('odjavljuje samo potpisanog korisnika', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null })
    mocks.admin.mockReturnValue({ from: () => ({ update: () => ({ eq }) }) })
    expect((await open(createUnsubscribeToken(ID))).headers.get('location')).toContain('unsubscribe=success')
    expect(eq).toHaveBeenCalledWith('id', ID)
  })
  it('bez tajne ne vrijedi nijedan token', () => {
    const token = createUnsubscribeToken(ID)
    vi.stubEnv('UNSUBSCRIBE_SECRET', '')
    expect(verifyUnsubscribeToken(token)).toBeNull()
  })
  it('Edge Function izrađuje isti token', async () => {
    const source = readFileSync('supabase/functions/weekly-reminder/index.ts', 'utf8')
    const body = source.match(/async function generateUnsubToken\(userId: string\): Promise<string> \{([\s\S]*?)\n\}/)[1]
    const make = new Function('crypto', 'UNSUBSCRIBE_SECRET', 'userId', 'return (async () => {' + body + '})()')
    expect(verifyUnsubscribeToken(await make(webcrypto, 'tajna', ID))).toBe(ID)
  })
})

describe('zatvorene rute', () => {
  it('cron bez CRON_SECRET odbija "Bearer undefined"', async () => {
    vi.stubEnv('CRON_SECRET', '')
    for (const authorization of ['Bearer undefined', 'Bearer ']) {
      expect((await archive(new Request('http://x', { headers: { authorization } }))).status).toBe(401)
    }
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('quick-message traži prijavu', async () => {
    mocks.user.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: null } }) } })
    expect((await quickMessage(new Request('http://x', { method: 'POST', body: '{"message":"a"}' }))).status).toBe(401)
  })
})

describe('razvojni bypass', () => {
  it('ne radi u produkciji ni kad su obje vrijednosti prazne', () => {
    expect(isDevBypass(undefined, undefined)).toBe(false)
    expect(isDevBypass('', '')).toBe(false)
    expect(isDevBypass('a@x.hr', 'a@x.hr')).toBe(true)
    vi.stubEnv('NODE_ENV', 'production')
    expect(isDevBypass('a@x.hr', 'a@x.hr')).toBe(false)
  })
})

describe('unos agenata', () => {
  it('odbija preveliki unos', () => {
    const input = { question: 'x', subject: 'mat' }
    expect(validateAgentInput('tutor', input)).toBe(true)
    expect(() => validateAgentInput('tutor', { ...input, question: 'x'.repeat(20001) })).toThrow('too long')
  })
})

import { describe, it, expect } from 'vitest'
import { isSafeClientKey, parseEnv } from './env'

const jwt = (role: string) => `h.${btoa(JSON.stringify({ role }))}.s`

describe('env validation', () => {
  it('accepts anon and publishable keys only', () => {
    expect(isSafeClientKey(jwt('anon'))).toBe(true)
    expect(isSafeClientKey('sb_publishable_abcdefghijklmnop')).toBe(true)
    expect(isSafeClientKey(jwt('service_role'))).toBe(false)
    expect(isSafeClientKey('sb_secret_abcdefghijklmnop')).toBe(false)
    expect(isSafeClientKey('garbage')).toBe(false)
  })
  it('reports which variables are bad', () => {
    const r = parseEnv({ VITE_SUPABASE_URL: 'nope', VITE_SUPABASE_ANON_KEY: '' })
    expect(r.ok).toBe(false)
    expect(parseEnv({ VITE_SUPABASE_URL: 'https://a.supabase.co', VITE_SUPABASE_ANON_KEY: jwt('anon') + 'xxxxxxxxxxxxxxxx' }).ok).toBe(true)
  })
})

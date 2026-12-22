import { z } from 'zod'

/** Rejects service-role / secret keys: they must never ship in the app. */
export function isSafeClientKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return false
  if (key.startsWith('sb_publishable_')) return true
  try {
    const payload = key.split('.')[1] ?? ''
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    return (JSON.parse(json) as { role?: string }).role === 'anon'
  } catch {
    return false
  }
}

const schema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(20).refine(isSafeClientKey, 'must be the anon/publishable key'),
})

export type Env = z.infer<typeof schema>
export type EnvResult = { ok: true; env: Env } | { ok: false; message: string }

export function parseEnv(raw: Record<string, unknown>): EnvResult {
  const r = schema.safeParse(raw)
  if (r.success) return { ok: true, env: r.data }
  const names = [...new Set(r.error.issues.map((i) => String(i.path[0])))].join(', ')
  return { ok: false, message: `Missing or invalid: ${names}` }
}

export const envResult = (): EnvResult => parseEnv(import.meta.env as Record<string, unknown>)

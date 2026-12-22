import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { envResult } from './env'

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (client) return client
  const r = envResult()
  if (!r.ok) throw new Error(r.message)
  client = createClient(r.env.VITE_SUPABASE_URL, r.env.VITE_SUPABASE_ANON_KEY, {
    // Hash routing owns the URL hash, so Supabase must not parse it for tokens.
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  return client
}

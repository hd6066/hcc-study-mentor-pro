import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { getSupabase } from '../../lib/supabase'

interface AuthState {
  session: Session | null
  ready: boolean
  started: boolean
  init: () => void
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsConfirm: boolean }>
  signOut: () => Promise<void>
}

export const useAuth = create<AuthState>((set, get) => ({
  session: null,
  ready: false,
  started: false,
  init: () => {
    if (get().started) return
    set({ started: true })
    const sb = getSupabase()
    void sb.auth.getSession().then(({ data }) => set({ session: data.session, ready: true }))
    sb.auth.onAuthStateChange((_event, session) => set({ session, ready: true }))
  },
  signIn: async (email, password) => {
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password })
    return error ? error.message : null
  },
  signUp: async (email, password) => {
    const { data, error } = await getSupabase().auth.signUp({ email: email.trim(), password })
    return { error: error?.message ?? null, needsConfirm: !error && !data.session }
  },
  signOut: async () => {
    await getSupabase().auth.signOut()
  },
}))

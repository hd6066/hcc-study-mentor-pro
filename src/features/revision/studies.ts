import { getSupabase } from '../../lib/supabase'
import type { Study } from './schedule'

export async function pages<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>, maxPages = 5): Promise<T[]> {
  const out: T[] = []
  for (let p = 0; p < maxPages; p++) {
    const { data, error } = await build(p * 1000, p * 1000 + 999)
    if (error) throw error
    const rows = data as T[]
    out.push(...rows)
    if (rows.length < 1000) break
  }
  return out
}

/** Every study session, oldest first: the first one decides when a topic's first revision is due. */
export const fetchStudies = () => pages<Study>((f, t) => getSupabase().from('study_sessions').select('topic_id,started_at').order('started_at').range(f, t))

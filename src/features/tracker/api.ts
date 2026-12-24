import { getSupabase } from '../../lib/supabase'
import type { SessionDetail } from './analysis'
import type { SessionPayload } from './session'

const db = () => getSupabase()

/** Idempotent: the same client_id can be sent any number of times and is stored once. */
export async function saveSession(p: SessionPayload): Promise<void> {
  const { error } = await db().from('study_sessions').upsert(p, { onConflict: 'user_id,client_id', ignoreDuplicates: true })
  if (error) throw error
}

const DETAIL =
  'id,started_at,ended_at,duration_seconds,break_seconds,source,notes,questions_solved,questions_correct,understanding,' +
  'syllabus_topics(id,title,title_hi,syllabus_units(syllabus_papers(title,title_hi,syllabus_versions(exam_profiles(id,name,name_hi)))))'

export async function listSessions(sinceISO: string, limit: number): Promise<SessionDetail[]> {
  const { data, error } = await db().from('study_sessions').select(DETAIL).gte('started_at', sinceISO).order('started_at', { ascending: false }).limit(limit)
  if (error) throw error
  return (data ?? []) as unknown as SessionDetail[]
}

export async function deleteSession(id: string): Promise<void> {
  const { error } = await db().from('study_sessions').delete().eq('id', id)
  if (error) throw error
}

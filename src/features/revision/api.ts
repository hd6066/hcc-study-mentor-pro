import { getSupabase } from '../../lib/supabase'
import { fetchTopicRows } from '../dashboard/api'
import type { TopicRow } from '../dashboard/aggregate'
import { DEFAULT_INTERVALS } from './schedule'
import { fetchStudies, pages } from './studies'
import type { Planned, RevRec, Study } from './schedule'

const db = () => getSupabase()

export const fetchRecords = () =>
  pages<RevRec>((f, t) => db().from('revision_records').select('topic_id,revised_at,recall,questions_total,questions_correct,next_due_on,duration_seconds,interval_days,outcome,revision_no').order('revised_at').range(f, t))

export interface RevisionData { rows: TopicRow[]; studies: Study[]; records: RevRec[]; settings: { intervals: number[]; cap: number } }

export async function loadRevision(): Promise<RevisionData> {
  const [rows, studies, records, s] = await Promise.all([
    fetchTopicRows(), fetchStudies(), fetchRecords(),
    db().from('user_settings').select('revision_intervals,revision_daily_cap').limit(1),
  ])
  if (s.error) throw s.error
  const row = (s.data as { revision_intervals: number[] | null; revision_daily_cap: number | null }[])[0]
  return { rows, studies, records, settings: { intervals: row?.revision_intervals?.length ? row.revision_intervals : DEFAULT_INTERVALS, cap: row?.revision_daily_cap ?? 8 } }
}

export interface NewRevision {
  topicId: string; planned: Planned; revisionNo: number; durationSeconds: number
  recall: number; questionsTotal: number | null; questionsCorrect: number | null; currentStatus: string
}

/** Revision records are append-only. A low recall flags the topic as needing revision; a good one clears that flag. */
export async function recordRevision(n: NewRevision): Promise<void> {
  const { error } = await db().from('revision_records').upsert({
    client_id: crypto.randomUUID(), topic_id: n.topicId, revised_at: new Date().toISOString(), revision_no: n.revisionNo, duration_seconds: n.durationSeconds,
    recall: n.recall, questions_total: n.questionsTotal, questions_correct: n.questionsCorrect, next_due_on: n.planned.nextDueOn, interval_days: n.planned.intervalDays, outcome: n.planned.outcome,
  }, { onConflict: 'user_id,client_id', ignoreDuplicates: true })
  if (error) throw error
  const patch: Record<string, unknown> = { confidence: n.recall }
  if (n.recall <= 2) patch.status = 'needs_revision'
  else if (n.recall >= 4 && n.currentStatus === 'needs_revision') patch.status = 'completed'
  const u = await db().from('syllabus_topics').update(patch).eq('id', n.topicId)
  if (u.error) throw u.error
}

export async function saveRevisionSettings(intervals: number[], cap: number) {
  const { error } = await db().from('user_settings').update({ revision_intervals: intervals, revision_daily_cap: cap }).neq('user_id', '00000000-0000-0000-0000-000000000000')
  if (error) throw error
}

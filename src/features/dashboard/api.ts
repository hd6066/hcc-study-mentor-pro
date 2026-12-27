import { format, subDays } from 'date-fns'
import { getSupabase } from '../../lib/supabase'
import { fetchStudies } from '../revision/studies'
import type { Study } from '../revision/schedule'
import type { AttemptRow, RevisionRow, SessionRow, TaskRow, TopicRow } from './aggregate'

const db = () => getSupabase()

async function pageAll<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999)
    if (error) throw error
    const rows = data as T[]
    out.push(...rows)
    if (rows.length < 1000) return out
  }
}

async function rows<T>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const { data, error } = await p
  if (error) throw error
  return (data ?? []) as T[]
}

const NAME = 'title,title_hi'

export const fetchTopicRows = () =>
  pageAll<TopicRow>((f, t) =>
    db().from('syllabus_topics')
      .select(`id,${NAME},status,confidence,position,planned_minutes,common_key,syllabus_units(${NAME},position,syllabus_papers(id,title,title_hi,position,syllabus_versions(id,is_current,label,exam_profiles(id,name,name_hi))))`)
      .order('id').range(f, t),
  )

export interface DashboardData {
  topics: TopicRow[]
  sessions: SessionRow[]
  tasks: TaskRow[]
  revisions: RevisionRow[]
  attempts: AttemptRow[]
  studies: Study[]
  revisionIntervals: number[]
  dailyTargetMinutes: number | null
  /** Sections that could not be loaded. They are shown as unavailable, never as zero. */
  failed: string[]
}

export async function loadDashboard(): Promise<DashboardData> {
  const since = subDays(new Date(), 30).toISOString()
  const today = format(new Date(), 'yyyy-MM-dd')
  const topics = await fetchTopicRows()
  const [sessions, tasks, revisions, attempts, settings, studies] = await Promise.allSettled([
    rows<SessionRow>(db().from('study_sessions').select(`id,started_at,duration_seconds,source,syllabus_topics(${NAME})`).gte('started_at', since).order('started_at', { ascending: false }).limit(1000)),
    rows<TaskRow>(db().from('study_tasks').select(`id,planned_for,planned_minutes,task_type,reason,syllabus_topics(${NAME})`).eq('status', 'pending').gte('planned_for', today).order('planned_for').limit(5)),
    rows<RevisionRow>(db().from('revision_records').select(`topic_id,revised_at,next_due_on,syllabus_topics(${NAME})`).order('revised_at', { ascending: false }).limit(1000)),
    rows<AttemptRow>(db().from('test_attempts').select('id,created_at,correct,incorrect,skipped,tests(title)').order('created_at').limit(30)),
    rows<{ daily_study_minutes: number; revision_intervals: number[] | null }>(db().from('user_settings').select('daily_study_minutes,revision_intervals').limit(1)),
    fetchStudies(),
  ])
  const failed: string[] = []
  const get = <T,>(r: PromiseSettledResult<T[]>, name: string): T[] => {
    if (r.status === 'fulfilled') return r.value
    failed.push(name)
    return []
  }
  return {
    topics,
    sessions: get(sessions, 'sessions'), tasks: get(tasks, 'tasks'), revisions: get(revisions, 'revisions'), attempts: get(attempts, 'attempts'),
    studies: get(studies, 'studies'),
    revisionIntervals: settings.status === 'fulfilled' && settings.value[0]?.revision_intervals?.length ? settings.value[0].revision_intervals : [1, 3, 7, 15, 30],
    dailyTargetMinutes: settings.status === 'fulfilled' ? (settings.value[0]?.daily_study_minutes ?? null) : null,
    failed,
  }
}

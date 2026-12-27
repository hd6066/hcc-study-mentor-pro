import { format, subDays, addDays } from 'date-fns'
import { getSupabase } from '../../lib/supabase'
import { fetchTopicRows } from '../dashboard/api'
import { fetchStudies } from '../revision/studies'
import type { Study } from '../revision/schedule'
import type { RevisionRow, TopicRow } from '../dashboard/aggregate'
import type { Block, TaskType } from './engine'
import type { ExamMeta } from './inputs'

const db = () => getSupabase()
export const BLOCKS: Block[] = ['morning', 'afternoon', 'evening', 'night']

export interface TaskRow {
  id: string; topic_id: string | null; task_type: TaskType | 'other'; planned_for: string; planned_minutes: number
  status: 'pending' | 'done' | 'missed' | 'skipped'; reason: string | null; origin: 'planner' | 'manual'; time_block: Block | null
  reschedule_count: number; syllabus_topics: { title: string; title_hi: string | null } | null
}
export interface NewTask {
  topic_id: string; task_type: TaskType; planned_for: string; planned_minutes: number; reason: string | null
  origin: 'planner' | 'manual'; time_block: Block | null; reschedule_count: number
}
export interface PlannerData {
  rows: TopicRow[]; exams: ExamMeta[]; revisions: RevisionRow[]
  sessions: { topic_id: string | null; started_at: string; duration_seconds: number | null }[]
  missed: { topic_id: string | null }[]; tasks: TaskRow[]
  studies: Study[]
  settings: { dailyMinutes: number; availability: number[] | null; blocks: Block[]; intervals: number[] }
}

async function list<T>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const { data, error } = await p
  if (error) throw error
  return (data ?? []) as T[]
}
async function run(p: PromiseLike<{ error: unknown }>) {
  const { error } = await p
  if (error) throw error
}
const day = (d: Date) => format(d, 'yyyy-MM-dd')

export async function loadPlanner(): Promise<PlannerData> {
  const now = new Date()
  const [rows, studies, exams, revisions, sessions, missed, tasks, settings] = await Promise.all([
    fetchTopicRows(), fetchStudies(),
    list<ExamMeta>(db().from('exam_profiles').select('id,name,name_hi,exam_date,priority').order('created_at')),
    list<RevisionRow>(db().from('revision_records').select('topic_id,revised_at,next_due_on,syllabus_topics(title,title_hi)').order('revised_at', { ascending: false }).limit(1000)),
    list<PlannerData['sessions'][number]>(db().from('study_sessions').select('topic_id,started_at,duration_seconds').gte('started_at', subDays(now, 60).toISOString()).limit(1000)),
    list<PlannerData['missed'][number]>(db().from('study_tasks').select('topic_id').eq('status', 'missed').limit(1000)),
    list<TaskRow>(db().from('study_tasks').select('id,topic_id,task_type,planned_for,planned_minutes,status,reason,origin,time_block,reschedule_count,syllabus_topics(title,title_hi)').gte('planned_for', day(subDays(now, 14))).lte('planned_for', day(addDays(now, 14))).order('planned_for').order('created_at')),
    list<{ daily_study_minutes: number; availability_minutes: number[] | null; preferred_blocks: Block[]; revision_intervals: number[] | null }>(db().from('user_settings').select('daily_study_minutes,availability_minutes,preferred_blocks,revision_intervals').limit(1)),
  ])
  const s = settings[0]
  return { rows, studies, exams, revisions, sessions, missed, tasks, settings: { dailyMinutes: s?.daily_study_minutes ?? 240, availability: s?.availability_minutes ?? null, blocks: s?.preferred_blocks ?? [], intervals: s?.revision_intervals?.length ? s.revision_intervals : [1, 3, 7, 15, 30] } }
}

/** Saving a plan replaces only unfinished planner tasks on those dates. Done, missed and manual tasks stay as history. */
export async function savePlan(items: NewTask[], dates: string[]) {
  await run(db().from('study_tasks').delete().in('planned_for', dates).eq('status', 'pending').eq('origin', 'planner'))
  if (items.length > 0) await run(db().from('study_tasks').insert(items))
}
export const addTask = (t: NewTask) => run(db().from('study_tasks').insert(t))
export const setTaskStatus = (id: string, status: 'done' | 'missed') =>
  run(db().from('study_tasks').update({ status, completed_at: status === 'done' ? new Date().toISOString() : null }).eq('id', id))
export const markMissed = (ids: string[]) => run(db().from('study_tasks').update({ status: 'missed' }).in('id', ids).eq('status', 'pending'))
export const updateTask = (id: string, patch: { planned_minutes?: number; planned_for?: string }) => run(db().from('study_tasks').update(patch).eq('id', id).eq('status', 'pending'))
export const deleteTask = (id: string) => run(db().from('study_tasks').delete().eq('id', id).eq('status', 'pending'))

export const saveAvailability = (minutes: number[], blocks: Block[]) =>
  run(db().from('user_settings').update({ availability_minutes: minutes, preferred_blocks: blocks }).neq('user_id', '00000000-0000-0000-0000-000000000000'))
export const saveExam = (id: string, patch: { exam_date?: string | null; priority?: number }) => run(db().from('exam_profiles').update(patch).eq('id', id))

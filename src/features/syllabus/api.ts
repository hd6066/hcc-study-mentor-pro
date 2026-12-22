import { getSupabase } from '../../lib/supabase'
import type { Exam, Paper, Verification, Version } from './types'

export type Table = 'syllabus_papers' | 'syllabus_units' | 'syllabus_topics' | 'syllabus_subtopics'

export function friendlyError(e: unknown): string {
  const err = e as { code?: string; message?: string }
  if (err.code === '23503') return 'This item still has items inside it or has study history, so it cannot be deleted.'
  if (err.code === '42501') return 'Permission denied. The database access setup may not have been applied.'
  return err.message ?? 'Something went wrong'
}

async function ok<T>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await p
  if (error) throw error
  return data as T
}

const db = () => getSupabase()

export const listExams = () => ok<Exam[]>(db().from('exam_profiles').select('id,name,code').order('created_at'))

export const createDefaultExams = () =>
  ok(
    db().from('exam_profiles').upsert(
      [
        { name: 'RPSC Assistant Professor Mathematics', code: 'RPSC-AP-MATH' },
        { name: 'UGC NET Mathematics', code: 'UGC-NET-MATH' },
      ],
      { onConflict: 'user_id,code', ignoreDuplicates: true },
    ),
  )

export const listVersions = (examId: string) =>
  ok<Version[]>(db().from('syllabus_versions').select('*').eq('exam_profile_id', examId).order('created_at', { ascending: false }))

export async function createVersion(v: {
  exam_profile_id: string; label: string; source_note: string | null
  published_on: string | null; verification: Verification; is_current: boolean
}) {
  return ok(db().from('syllabus_versions').insert({ ...v, source: 'manual' }))
}

// Old versions are kept; only the "current" flag moves.
export async function makeCurrent(v: Version) {
  await ok(db().from('syllabus_versions').update({ is_current: false }).eq('exam_profile_id', v.exam_profile_id))
  await ok(db().from('syllabus_versions').update({ is_current: true }).eq('id', v.id))
}

export const getTree = (versionId: string) =>
  ok<Paper[]>(
    db()
      .from('syllabus_papers')
      .select(
        'id,title,position,syllabus_units(id,title,position,syllabus_topics(id,title,position,status,confidence,planned_minutes,common_key,notes,syllabus_subtopics(id,title,position,status)))',
      )
      .eq('version_id', versionId),
  )

export const insertRow = (table: Table, row: Record<string, unknown>) => ok(db().from(table).insert(row))
export const updateRow = (table: Table, id: string, patch: Record<string, unknown>) => ok(db().from(table).update(patch).eq('id', id))
export const deleteRow = (table: Table, id: string) => ok(db().from(table).delete().eq('id', id))

export interface CommonLink { id: string; title: string; exam: string; version: string }

export async function listCommon(key: string, excludeId: string): Promise<CommonLink[]> {
  type Row = {
    id: string; title: string
    syllabus_units: { syllabus_papers: { syllabus_versions: { label: string; exam_profiles: { name: string } } } }
  }
  const rows = await ok<Row[]>(
    db()
      .from('syllabus_topics')
      .select('id,title,syllabus_units(syllabus_papers(syllabus_versions(label,exam_profiles(name))))')
      .eq('common_key', key)
      .neq('id', excludeId),
  )
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    exam: r.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles.name,
    version: r.syllabus_units.syllabus_papers.syllabus_versions.label,
  }))
}

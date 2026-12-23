import { getSupabase } from '../../lib/supabase'
import { translate, useI18n } from '../../i18n/store'
import type { Exam, Paper, Verification, Version } from './types'
import type { PackExam } from './pack'

export type Table = 'syllabus_papers' | 'syllabus_units' | 'syllabus_topics' | 'syllabus_subtopics'

export function friendlyError(e: unknown): string {
  const err = e as { code?: string; message?: string }
  const lang = useI18n.getState().lang
  if (err.code === '23503') return translate(lang, 'syl.noDeleteHint')
  if (err.code === '42501') return translate(lang, 'syl.denied')
  return err.message ?? 'Something went wrong'
}

async function ok<T>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await p
  if (error) throw error
  return data as T
}

const db = () => getSupabase()

export const listExams = () => ok<Exam[]>(db().from('exam_profiles').select('id,name,name_hi,code').order('created_at'))

export const createDefaultExams = () =>
  ok(
    db().from('exam_profiles').upsert(
      [
        { name: 'RPSC Assistant Professor Mathematics', name_hi: 'आरपीएससी सहायक आचार्य गणित', code: 'RPSC-AP-MATH' },
        { name: 'UGC NET Mathematics', name_hi: 'यूजीसी नेट गणित', code: 'UGC-NET-MATH' },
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
        'id,title,title_hi,position,syllabus_units(id,title,title_hi,area_keys,position,syllabus_topics(id,title,title_hi,position,status,confidence,planned_minutes,common_key,notes,syllabus_subtopics(id,title,title_hi,position,status)))',
      )
      .eq('version_id', versionId),
  )

export const insertRow = (table: Table, row: Record<string, unknown>) => ok(db().from(table).insert(row))
export const updateRow = (table: Table, id: string, patch: Record<string, unknown>) => ok(db().from(table).update(patch).eq('id', id))
export const deleteRow = (table: Table, id: string) => ok(db().from(table).delete().eq('id', id))

// ---------- where a topic / subject area appears ----------
interface Nest {
  title: string; title_hi: string | null
  syllabus_papers: { title: string; title_hi: string | null; syllabus_versions: { label: string; exam_profiles: { name: string; name_hi: string | null } } }
}
export interface Appearance {
  id: string; kind: 'topic' | 'area'
  exam: string; examHi: string | null; paper: string; paperHi: string | null; unit: string; unitHi: string | null
  topic?: string
}
const UNIT_NEST = 'title,title_hi,syllabus_papers(title,title_hi,syllabus_versions(label,exam_profiles(name,name_hi)))'
const fromUnit = (id: string, kind: Appearance['kind'], u: Nest, topic?: string): Appearance => ({
  id, kind, topic, unit: u.title, unitHi: u.title_hi,
  paper: u.syllabus_papers.title, paperHi: u.syllabus_papers.title_hi,
  exam: u.syllabus_papers.syllabus_versions.exam_profiles.name, examHi: u.syllabus_papers.syllabus_versions.exam_profiles.name_hi,
})

export async function listAppearances(topicId: string, commonKey: string | null, areaKeys: string[], unitId: string): Promise<Appearance[]> {
  const out: Appearance[] = []
  if (commonKey) {
    const rows = await ok<{ id: string; title: string; syllabus_units: Nest }[]>(
      db().from('syllabus_topics').select(`id,title,syllabus_units(${UNIT_NEST})`).eq('common_key', commonKey).neq('id', topicId),
    )
    for (const r of rows) out.push(fromUnit(r.id, 'topic', r.syllabus_units, r.title))
  }
  if (areaKeys.length) {
    const rows = await ok<(Nest & { id: string })[]>(
      db().from('syllabus_units').select(`id,${UNIT_NEST}`).overlaps('area_keys', areaKeys).neq('id', unitId),
    )
    for (const r of rows) out.push(fromUnit(r.id, 'area', r))
  }
  return out
}

export interface AreaUnit extends Appearance { areaKeys: string[] }
export async function listAreaUnits(): Promise<AreaUnit[]> {
  const rows = await ok<(Nest & { id: string; area_keys: string[] })[]>(
    db().from('syllabus_units').select(`id,area_keys,${UNIT_NEST}`).neq('area_keys', '{}'),
  )
  return rows.map((r) => ({ ...fromUnit(r.id, 'area', r), areaKeys: r.area_keys }))
}

// ---------- importing the bundled syllabus pack (never overwrites) ----------
export type ImportResult = { status: 'done'; topics: number } | { status: 'skipped' }

const chunk = <T,>(a: T[], n: number): T[][] => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))
const uuid = () => crypto.randomUUID()

export async function importPackExam(e: PackExam): Promise<ImportResult> {
  const sb = db()
  let exam = (await ok<{ id: string }[]>(sb.from('exam_profiles').select('id').eq('code', e.code).limit(1)))[0]
  if (!exam) exam = (await ok<{ id: string }[]>(sb.from('exam_profiles').insert({ name: e.name, name_hi: e.name_hi, code: e.code }).select('id')))[0]!
  const existing = await ok<{ id: string; label: string }[]>(sb.from('syllabus_versions').select('id,label').eq('exam_profile_id', exam.id))
  if (existing.some((v) => v.label === e.label)) return { status: 'skipped' }

  const versionId = uuid()
  const papers: Record<string, unknown>[] = []
  const units: Record<string, unknown>[] = []
  const topics: Record<string, unknown>[] = []
  e.papers.forEach((p, pi) => {
    const paperId = uuid()
    papers.push({ id: paperId, version_id: versionId, title: p.title, title_hi: p.title_hi, position: pi })
    p.units.forEach((u, ui) => {
      const unitId = uuid()
      units.push({ id: unitId, paper_id: paperId, title: u.title, title_hi: u.title_hi, area_keys: u.area_keys, position: ui })
      u.topics.forEach((t, ti) => topics.push({ id: uuid(), unit_id: unitId, title: t.title, common_key: t.common_key, position: ti }))
    })
  })

  await ok(sb.from('syllabus_versions').insert({
    id: versionId, exam_profile_id: exam.id, label: e.label, source: 'preloaded', source_note: e.source_note,
    verification: 'unverified', is_current: existing.length === 0,
  }))
  try {
    for (const c of chunk(papers, 200)) await ok(sb.from('syllabus_papers').insert(c))
    for (const c of chunk(units, 200)) await ok(sb.from('syllabus_units').insert(c))
    for (const c of chunk(topics, 250)) await ok(sb.from('syllabus_topics').insert(c))
  } catch (err) {
    // Nothing else references these rows yet, so removing them restores the previous state exactly.
    for (const [table, rows] of [['syllabus_topics', topics], ['syllabus_units', units], ['syllabus_papers', papers]] as const)
      for (const c of chunk(rows.map((r) => r.id as string), 100)) await sb.from(table).delete().in('id', c)
    await sb.from('syllabus_versions').delete().eq('id', versionId)
    throw err
  }
  return { status: 'done', topics: topics.length }
}

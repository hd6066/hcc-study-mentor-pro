import { addDays, differenceInCalendarDays, parseISO } from 'date-fns'
import type { RevisionRow, TopicRow } from '../dashboard/aggregate'
import { dueTopics } from '../revision/schedule'
import type { Study } from '../revision/schedule'
import type { ExamInfo, PlanTopic } from './engine'

export interface ExamMeta { id: string; name: string; name_hi: string | null; exam_date: string | null; priority: number }
const DEFAULT_MINUTES = 45

export function buildInputs(a: {
  rows: TopicRow[]; exams: ExamMeta[]; revisions: RevisionRow[]; studies: Study[]; intervals: number[]
  sessions: { topic_id: string | null; started_at: string }[]; missed: { topic_id: string | null }[]; today: Date
}) {
  const current = a.rows
    .filter((r) => r.syllabus_units.syllabus_papers.syllabus_versions.is_current)
    .sort((x, y) => {
      const px = x.syllabus_units.syllabus_papers, py = y.syllabus_units.syllabus_papers
      return px.position - py.position || (x.syllabus_units.position ?? 0) - (y.syllabus_units.position ?? 0) || (x.position ?? 0) - (y.position ?? 0) || x.id.localeCompare(y.id)
    })
  const examOf = (r: TopicRow) => r.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles.id
  const keyExams = new Map<string, Set<string>>()
  for (const r of current) if (r.common_key) keyExams.set(r.common_key, (keyExams.get(r.common_key) ?? new Set()).add(examOf(r)))
  const overdue = dueTopics({ sessions: a.studies, records: a.revisions, intervals: a.intervals, today: a.today }).due
  const lastStudied = new Map<string, number>()
  for (const s of a.sessions) if (s.topic_id) lastStudied.set(s.topic_id, Math.max(lastStudied.get(s.topic_id) ?? 0, parseISO(s.started_at).getTime()))
  const missed = new Map<string, number>()
  for (const m of a.missed) if (m.topic_id) missed.set(m.topic_id, (missed.get(m.topic_id) ?? 0) + 1)

  const topics: PlanTopic[] = current.map((r, order) => ({
    id: r.id, examId: examOf(r), status: r.status, confidence: r.confidence, plannedMinutes: r.planned_minutes ?? null, order,
    commonExams: r.common_key ? (keyExams.get(r.common_key)?.size ?? 1) : 1,
    revisionOverdueDays: overdue.get(r.id) ?? null,
    lastStudiedDays: lastStudied.has(r.id) ? differenceInCalendarDays(a.today, new Date(lastStudied.get(r.id)!)) : null,
    missedCount: missed.get(r.id) ?? 0,
  }))
  const remaining = new Map<string, number>()
  for (const t of topics) if (t.status !== 'completed' && t.status !== 'mastered') remaining.set(t.examId, (remaining.get(t.examId) ?? 0) + (t.plannedMinutes ?? DEFAULT_MINUTES))
  const examInfo = (offset: number): Record<string, ExamInfo> =>
    Object.fromEntries(a.exams.map((e) => [e.id, {
      id: e.id, priority: e.priority, remainingMinutes: remaining.get(e.id) ?? 0,
      daysLeft: e.exam_date ? differenceInCalendarDays(parseISO(e.exam_date), addDays(a.today, offset)) : null,
    }]))
  return { topics, examInfo }
}

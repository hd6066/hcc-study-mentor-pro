import { format, isSameDay, parseISO, startOfDay, subDays } from 'date-fns'
import { computeProgress } from '../syllabus/progress'
import type { Progress } from '../syllabus/progress'
import type { Status } from '../syllabus/types'

type Name = { title: string; title_hi: string | null }

export interface TopicRow extends Name {
  id: string
  status: Status
  confidence: number | null
  position?: number
  planned_minutes?: number | null
  common_key?: string | null
  syllabus_units: {
    title: string; title_hi: string | null; position?: number
    syllabus_papers: {
      id: string; title: string; title_hi: string | null; position: number
      syllabus_versions: { id: string; is_current: boolean; label: string; exam_profiles: { id: string; name: string; name_hi: string | null } }
    }
  }
}
export interface SessionRow {
  id: string; started_at: string; duration_seconds: number | null; source: 'timer' | 'manual'
  syllabus_topics: Name | null
}
export interface TaskRow { id: string; planned_for: string; planned_minutes: number; task_type: string; reason: string | null; syllabus_topics: Name | null }
export interface RevisionRow { topic_id: string; revised_at: string; next_due_on: string | null; syllabus_topics: Name | null }
export interface AttemptRow { id: string; created_at: string; correct: number | null; incorrect: number | null; skipped: number | null; tests: { title: string } | null }

export interface ExamProgress {
  examId: string; name: string; nameHi: string | null; versionLabel: string
  progress: Progress
  papers: { id: string; title: string; titleHi: string | null; progress: Progress }[]
}

/** Only the current syllabus version of each exam counts, so old versions never inflate progress. */
export function examProgress(rows: TopicRow[]): ExamProgress[] {
  type PaperRef = TopicRow['syllabus_units']['syllabus_papers']
  type Group = { meta: ExamProgress; rows: TopicRow[]; papers: Map<string, { p: PaperRef; rows: TopicRow[] }> }
  const exams = new Map<string, Group>()
  for (const r of rows) {
    const paper = r.syllabus_units.syllabus_papers
    const v = paper.syllabus_versions
    if (!v.is_current) continue
    const e: Group = exams.get(v.exam_profiles.id) ?? {
      meta: { examId: v.exam_profiles.id, name: v.exam_profiles.name, nameHi: v.exam_profiles.name_hi, versionLabel: v.label, progress: computeProgress([]), papers: [] },
      rows: [], papers: new Map(),
    }
    e.rows.push(r)
    const pe = e.papers.get(paper.id) ?? { p: paper, rows: [] }
    pe.rows.push(r)
    e.papers.set(paper.id, pe)
    exams.set(v.exam_profiles.id, e)
  }
  return [...exams.values()].map((e) => ({
    ...e.meta,
    progress: computeProgress(e.rows),
    papers: [...e.papers.values()].sort((a, b) => a.p.position - b.p.position).map(({ p, rows: pr }) => ({ id: p.id, title: p.title, titleHi: p.title_hi, progress: computeProgress(pr) })),
  }))
}

export interface WeakTopic { id: string; title: string; titleHi: string | null; exam: string; examHi: string | null; confidence: number | null; status: Status }

/** Weak = you rated confidence 1-2, or marked the topic as needing revision. Nothing is guessed. */
export function weakTopics(rows: TopicRow[], limit = 6): WeakTopic[] {
  return rows
    .filter((r) => r.syllabus_units.syllabus_papers.syllabus_versions.is_current)
    .filter((r) => (r.confidence !== null && r.confidence <= 2) || r.status === 'needs_revision')
    .sort((a, b) => (a.confidence ?? 3) - (b.confidence ?? 3))
    .slice(0, limit)
    .map((r) => {
      const ex = r.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles
      return { id: r.id, title: r.title, titleHi: r.title_hi, exam: ex.name, examHi: ex.name_hi, confidence: r.confidence, status: r.status }
    })
}

export function pendingTopics(rows: TopicRow[]) {
  const cur = rows.filter((r) => r.syllabus_units.syllabus_papers.syllabus_versions.is_current)
  return { notStarted: cur.filter((r) => r.status === 'not_started').length, inProgress: cur.filter((r) => r.status === 'in_progress').length, total: cur.length }
}

const seconds = (s: SessionRow) => Math.max(0, s.duration_seconds ?? 0)

export function todaySummary(sessions: SessionRow[], now: Date) {
  const today = sessions.filter((s) => isSameDay(parseISO(s.started_at), now))
  const timer = today.filter((s) => s.source === 'timer').reduce((n, s) => n + seconds(s), 0)
  const manual = today.filter((s) => s.source === 'manual').reduce((n, s) => n + seconds(s), 0)
  return { count: today.length, timerMinutes: Math.round(timer / 60), manualMinutes: Math.round(manual / 60) }
}

export function weeklyMinutes(sessions: SessionRow[], now: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = subDays(startOfDay(now), 6 - i)
    const secs = sessions.filter((s) => isSameDay(parseISO(s.started_at), day)).reduce((n, s) => n + seconds(s), 0)
    return { date: day, minutes: Math.round(secs / 60) }
  })
}

export function consistency(sessions: SessionRow[], now: Date, days = 14) {
  const from = subDays(startOfDay(now), days - 1)
  const set = new Set(sessions.map((s) => parseISO(s.started_at)).filter((d) => d >= from).map((d) => format(d, 'yyyy-MM-dd')))
  return { studiedDays: set.size, of: days }
}

/** The latest revision record of each topic decides whether it is due. Opening a topic never counts. */
export function dueRevisions(records: RevisionRow[], now: Date) {
  const today = format(now, 'yyyy-MM-dd')
  const latest = new Map<string, RevisionRow>()
  for (const r of [...records].sort((a, b) => b.revised_at.localeCompare(a.revised_at))) if (!latest.has(r.topic_id)) latest.set(r.topic_id, r)
  return [...latest.values()].filter((r) => r.next_due_on !== null && r.next_due_on <= today)
}

export function attemptAccuracy(a: AttemptRow): number | null {
  const attempted = (a.correct ?? 0) + (a.incorrect ?? 0)
  return a.correct === null || attempted === 0 ? null : Math.round(((a.correct ?? 0) / attempted) * 100)
}

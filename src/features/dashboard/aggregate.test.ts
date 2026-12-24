import { describe, it, expect } from 'vitest'
import { attemptAccuracy, consistency, dueRevisions, examProgress, pendingTopics, todaySummary, weakTopics, weeklyMinutes } from './aggregate'
import type { SessionRow, TopicRow } from './aggregate'
import type { Status } from '../syllabus/types'

const now = new Date(2026, 11, 24, 15, 0) // 24 Dec 2026, local time
const topic = (id: string, status: Status, over: { current?: boolean; exam?: string; confidence?: number | null; paper?: string } = {}): TopicRow => ({
  id, title: id, title_hi: null, status, confidence: over.confidence ?? null,
  syllabus_units: { title: 'Unit', title_hi: null, syllabus_papers: { id: over.paper ?? 'p1', title: 'Paper I', title_hi: null, position: 0,
    syllabus_versions: { id: 'v', is_current: over.current ?? true, label: 'L', exam_profiles: { id: over.exam ?? 'e1', name: 'Exam', name_hi: null } } } },
})
const session = (id: string, iso: string, seconds: number | null, source: 'timer' | 'manual' = 'timer'): SessionRow => ({ id, started_at: iso, duration_seconds: seconds, source, syllabus_topics: null })

describe('exam progress', () => {
  it('counts only the current version and never invents progress', () => {
    const rows = [topic('a', 'completed'), topic('b', 'not_started'), topic('old', 'completed', { current: false })]
    const [e] = examProgress(rows)
    expect(e!.progress.total).toBe(2)
    expect(e!.progress.percent).toBe(50)
    expect(examProgress([topic('x', 'completed', { current: false })])).toEqual([])
  })
  it('keeps exams separate, with paper-wise progress', () => {
    const rows = [topic('a', 'mastered', { exam: 'e1' }), topic('b', 'not_started', { exam: 'e2', paper: 'p9' })]
    const out = examProgress(rows)
    expect(out).toHaveLength(2)
    expect(out.find((e) => e.examId === 'e2')!.papers[0]!.progress.percent).toBe(0)
  })
})

describe('weak and pending topics', () => {
  it('uses only what you rated or marked', () => {
    const rows = [topic('a', 'in_progress', { confidence: 2 }), topic('b', 'completed', { confidence: 5 }), topic('c', 'needs_revision'), topic('d', 'not_started')]
    expect(weakTopics(rows).map((w) => w.id).sort()).toEqual(['a', 'c'])
    expect(pendingTopics(rows)).toEqual({ notStarted: 1, inProgress: 1, total: 4 })
  })
})

describe('study time', () => {
  const sessions = [
    session('1', new Date(2026, 11, 24, 9, 0).toISOString(), 3600),
    session('2', new Date(2026, 11, 24, 11, 0).toISOString(), 1800, 'manual'),
    session('3', new Date(2026, 11, 22, 10, 0).toISOString(), 1200),
    session('4', new Date(2026, 11, 24, 12, 0).toISOString(), null),
  ]
  it('separates timer time from manual entries and ignores missing durations', () => {
    expect(todaySummary(sessions, now)).toEqual({ count: 3, timerMinutes: 60, manualMinutes: 30 })
    expect(todaySummary([], now).count).toBe(0)
  })
  it('builds seven daily totals ending today', () => {
    const w = weeklyMinutes(sessions, now)
    expect(w).toHaveLength(7)
    expect(w[6]!.minutes).toBe(90)
    expect(w[4]!.minutes).toBe(20)
    expect(w[0]!.minutes).toBe(0)
  })
  it('counts distinct study days', () => {
    expect(consistency(sessions, now, 14)).toEqual({ studiedDays: 2, of: 14 })
  })
})

describe('revisions and tests', () => {
  it('uses the latest record of each topic to decide what is due', () => {
    const due = dueRevisions([
      { topic_id: 't1', revised_at: '2026-12-01T00:00:00Z', next_due_on: '2026-12-02', syllabus_topics: null },
      { topic_id: 't1', revised_at: '2026-12-20T00:00:00Z', next_due_on: '2026-12-30', syllabus_topics: null },
      { topic_id: 't2', revised_at: '2026-12-10T00:00:00Z', next_due_on: '2026-12-24', syllabus_topics: null },
    ], now)
    expect(due.map((r) => r.topic_id)).toEqual(['t2'])
  })
  it('computes accuracy only when questions were attempted', () => {
    const a = (c: number | null, i: number | null) => ({ id: 'x', created_at: '', correct: c, incorrect: i, skipped: 0, tests: null })
    expect(attemptAccuracy(a(30, 10))).toBe(75)
    expect(attemptAccuracy(a(0, 0))).toBeNull()
    expect(attemptAccuracy(a(null, null))).toBeNull()
  })
})

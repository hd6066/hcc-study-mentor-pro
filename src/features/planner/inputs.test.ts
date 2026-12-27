import { describe, it, expect } from 'vitest'
import { buildInputs } from './inputs'
import type { TopicRow } from '../dashboard/aggregate'

const today = new Date(2026, 11, 24, 10)
const row = (id: string, over: Partial<TopicRow> & { exam?: string; current?: boolean; paperPos?: number } = {}): TopicRow => ({
  id, title: id, title_hi: null, status: 'not_started', confidence: null, position: Number(id.slice(1)), planned_minutes: null, common_key: over.common_key ?? null,
  syllabus_units: { title: 'U', title_hi: null, position: 0, syllabus_papers: { id: 'p', title: 'P', title_hi: null, position: over.paperPos ?? 0,
    syllabus_versions: { id: 'v', is_current: over.current ?? true, label: 'L', exam_profiles: { id: over.exam ?? 'e1', name: 'E', name_hi: null } } } },
  ...(over.status ? { status: over.status } : {}),
})
const exams = [{ id: 'e1', name: 'E1', name_hi: null, exam_date: '2027-02-22', priority: 4 }, { id: 'e2', name: 'E2', name_hi: null, exam_date: null, priority: 3 }]

describe('planner inputs from your records', () => {
  const base = { exams, revisions: [], sessions: [], studies: [], intervals: [1, 3, 7, 15, 30], missed: [], today }
  it('uses only current syllabus versions and counts days to each exam', () => {
    const r = buildInputs({ ...base, rows: [row('t1'), row('t2', { current: false })] })
    expect(r.topics.map((t) => t.id)).toEqual(['t1'])
    expect(r.examInfo(0).e1!.daysLeft).toBe(60)
    expect(r.examInfo(7).e1!.daysLeft).toBe(53)
    expect(r.examInfo(0).e2!.daysLeft).toBeNull()
  })
  it('finds topics shared between exams, overdue revisions, last study day and missed tasks', () => {
    const r = buildInputs({
      ...base,
      rows: [row('t1', { common_key: 'k' }), row('t2', { common_key: 'k', exam: 'e2' }), row('t3', { status: 'completed' })],
      revisions: [{ topic_id: 't3', revised_at: '2026-12-10T00:00:00Z', next_due_on: '2026-12-21', syllabus_topics: null }],
      sessions: [{ topic_id: 't1', started_at: new Date(2026, 11, 20, 9).toISOString() }],
      studies: [{ topic_id: 't1', started_at: new Date(2026, 11, 20, 9).toISOString() }],
      missed: [{ topic_id: 't1' }, { topic_id: 't1' }],
    })
    const t = Object.fromEntries(r.topics.map((x) => [x.id, x]))
    expect(t.t1).toMatchObject({ commonExams: 2, lastStudiedDays: 4, missedCount: 2, revisionOverdueDays: 3 }) // studied 20 Dec, first revision was due 21 Dec
    expect(t.t3).toMatchObject({ revisionOverdueDays: 3, commonExams: 1 })
  })
  it('counts the time left for an exam only from topics that are not finished', () => {
    const r = buildInputs({ ...base, rows: [row('t1'), row('t2', { status: 'completed' }), row('t3', { status: 'mastered' })] })
    expect(r.examInfo(0).e1!.remainingMinutes).toBe(45)
  })
})

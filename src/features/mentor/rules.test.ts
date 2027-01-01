import { describe, it, expect } from 'vitest'
import { ruleRecs } from './rules'
import type { Facts } from './facts'

const t = (k: string, v?: Record<string, string | number>) => (v ? `${k}${JSON.stringify(v)}` : k)
const base: Facts = {
  date: '2026-12-24', exams: [{ name: 'Exam', nameHi: null, daysLeft: 60, percent: 20, topics: 100, notStarted: 60, priority: 3, startedPerWeek: 2, weeksToFinish: 30 }],
  week: { minutes: 300, prevMinutes: 600, studyDays: 3, sessions: 4, revisions: 2 },
  today: { availableMinutes: 240, planned: [{ topic: 'Groups', topicHi: null, type: 'revision', minutes: 25, reasons: [{ k: 'dueToday' }] }] },
  weak: [{ topic: 'Rings', topicHi: null, exam: 'Exam', confidence: 2, accuracy: 40, attempted: 10 }],
  revision: { dueNow: 12, overdueMax: 9, backlog: 4, cap: 8 }, tests: [], mistakesOpen: 6, tasks: { missed14: 4, overdue: 1 },
  neglected: [{ paper: 'Paper II', exam: 'Exam' }], weekPlan: { minutesByType: { new_topic: 400, revision: 200, weak_topic: 100, practice: 60 }, minutesByExam: [{ exam: 'Exam', minutes: 760 }] }, hasAnyRecords: true,
}

describe('rule based mentor', () => {
  it('gives each suggestion a reason, evidence, priority and a confidence', () => {
    const recs = ruleRecs(base, t as never)
    expect(recs.length).toBeGreaterThan(5)
    for (const r of recs) {
      expect(r.origin).toBe('rule')
      expect(r.reason).not.toBe('')
      expect(r.priority).toBeGreaterThanOrEqual(1)
      expect(r.priority).toBeLessThanOrEqual(5)
      expect(['high', 'medium', 'low']).toContain(r.confidence)
    }
    expect(recs.map((r) => r.priority)).toEqual(recs.map((r) => r.priority).sort((a, b) => b - a))
  })
  it('says the pace is too slow only when the numbers show it', () => {
    expect(ruleRecs(base, t as never).find((r) => r.id === 'pace-Exam')!.title).toContain('late')
    const fast = { ...base, exams: [{ ...base.exams[0]!, weeksToFinish: 5 }] }
    expect(ruleRecs(fast, t as never).find((r) => r.id === 'pace-Exam')!.title).toContain('ok')
  })
  it('does not invent a projection without history', () => {
    const none = { ...base, exams: [{ ...base.exams[0]!, startedPerWeek: null, weeksToFinish: null }] }
    const r = ruleRecs(none, t as never).find((x) => x.id === 'pace-Exam')!
    expect(r.confidence).toBe('low')
    expect(r.uncertainty).toBeTruthy()
  })
  it('asks for a syllabus when there is none, and for a first session when there are no records', () => {
    expect(ruleRecs({ ...base, exams: [] }, t as never).map((r) => r.id)).toEqual(['no-syllabus'])
    const fresh = ruleRecs({ ...base, hasAnyRecords: false, week: { minutes: 0, prevMinutes: 0, studyDays: 0, sessions: 0, revisions: 0 }, revision: { dueNow: 0, overdueMax: 0, backlog: 0, cap: 8 }, weak: [], tasks: { missed14: 0, overdue: 0 }, mistakesOpen: 0, neglected: [], today: { availableMinutes: 240, planned: [] } }, t as never)
    expect(fresh.find((r) => r.id === 'start')!.confidence).toBe('low')
  })
  it('separates a speed problem from an accuracy problem using test numbers', () => {
    const slow = { ...base, tests: [{ title: 'M1', kind: 'mock', date: 'd', percent: 50, accuracy: 85, attemptRate: 60, secondsPerQuestion: 80 }] }
    expect(ruleRecs(slow, t as never).find((r) => r.id === 'tests')!.body).toBe('mn.test.slow')
    const sloppy = { ...base, tests: [{ title: 'M1', kind: 'mock', date: 'd', percent: 20, accuracy: 45, attemptRate: 95, secondsPerQuestion: 50 }] }
    expect(ruleRecs(sloppy, t as never).find((r) => r.id === 'tests')!.body).toBe('mn.test.sloppy')
  })
})

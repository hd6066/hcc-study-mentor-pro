import { describe, it, expect } from 'vitest'
import { bySubject, totals, weeklyTotals } from './analysis'
import type { SessionDetail } from './analysis'

const now = new Date(2026, 11, 24, 15, 0)
const row = (id: string, d: Date, seconds: number | null, source: 'timer' | 'manual' = 'timer', paper = 'Paper I'): SessionDetail => ({
  id, started_at: d.toISOString(), ended_at: null, duration_seconds: seconds, break_seconds: 0, source, notes: null,
  questions_solved: null, questions_correct: null, understanding: null,
  syllabus_topics: { id: 't', title: 'T', title_hi: null, syllabus_units: { syllabus_papers: { title: paper, title_hi: null, syllabus_versions: { exam_profiles: { id: 'e', name: 'Exam', name_hi: null } } } } },
})

describe('tracker analysis', () => {
  const rows = [row('a', new Date(2026, 11, 24, 9), 3600), row('b', new Date(2026, 11, 20, 9), 1800, 'manual'), row('c', new Date(2026, 10, 15, 9), 600), row('d', new Date(2026, 11, 24, 10), null)]
  it('totals today, 7 days and 30 days; missing durations count as zero', () => {
    expect(totals(rows, now)).toEqual({ todayMinutes: 60, last7: 90, last30: 90 })
  })
  it('adds up subject time and keeps manual time visible', () => {
    const s = bySubject([row('a', now, 3600), row('b', now, 1800, 'manual'), row('c', now, 600, 'timer', 'Paper II')])
    expect(s[0]).toMatchObject({ paper: 'Paper I', minutes: 90, manualMinutes: 30 })
    expect(s[1]).toMatchObject({ paper: 'Paper II', minutes: 10 })
  })
  it('gives four weekly totals ending with this week', () => {
    const w = weeklyTotals(rows, now)
    expect(w).toHaveLength(4)
    expect(w[3]!.minutes).toBe(60) // Mon 21 Dec to today
    expect(w[2]!.minutes).toBe(30) // Sunday 20 Dec belongs to the previous week
  })
})

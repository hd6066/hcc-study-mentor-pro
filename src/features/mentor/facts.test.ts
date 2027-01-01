import { describe, it, expect } from 'vitest'
import { paceOf, weekStudy } from './facts'

const now = new Date(2026, 11, 24, 15)
const s = (day: number, seconds: number | null) => ({ started_at: new Date(2026, 11, day, 9).toISOString(), duration_seconds: seconds })

describe('facts from your records', () => {
  it('compares this week with last week and counts study days and revisions', () => {
    const w = weekStudy([s(24, 3600), s(23, 1800), s(20, 1200), s(12, 6000), s(30, 99999)], [{ revised_at: new Date(2026, 11, 22).toISOString() }, { revised_at: new Date(2026, 11, 1).toISOString() }], now)
    expect(w).toEqual({ minutes: 110, prevMinutes: 100, studyDays: 3, sessions: 3, revisions: 1 })
  })
  it('does not project a pace without enough history', () => {
    expect(paceOf([], null, 50, now)).toEqual({ startedPerWeek: null, weeksToFinish: null })
    expect(paceOf(['2026-12-20'], '2026-12-20', 50, now).startedPerWeek).toBeNull() // under 14 days of history
    expect(paceOf(['2026-12-01', '2026-12-05'], '2026-11-01', 50, now).startedPerWeek).toBeNull() // under 3 topics
  })
  it('projects the finish from topics actually started in the last 4 weeks', () => {
    const r = paceOf(['2026-12-01', '2026-12-05', '2026-12-10', '2026-12-15', '2026-12-20', '2026-12-22', '2026-12-23', '2026-12-24'], '2026-11-01', 40, now)
    expect(r).toEqual({ startedPerWeek: 2, weeksToFinish: 20 })
    expect(paceOf(['2026-12-01', '2026-12-05', '2026-12-10'], '2026-11-01', 0, now).weeksToFinish).toBe(0)
  })
})

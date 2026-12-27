import { describe, it, expect } from 'vitest'
import { DEFAULT_INTERVALS as I, buildQueue, dueTopics, effectiveScore, intervalFor, planAfter, replay, revisionDays, topicRevision, validateIntervals, weeklyReport } from './schedule'
import type { RevRec } from './schedule'

const day = (d: number) => new Date(2026, 11, d, 10)
const rec = (d: number, recall: number, over: Partial<RevRec> = {}): RevRec => ({ topic_id: 't', revised_at: day(d).toISOString(), recall, questions_total: null, questions_correct: null, next_due_on: null, ...over })

describe('scoring', () => {
  it('uses recall alone, quiz alone, or a blend, and gives no score for just opening a topic', () => {
    expect(effectiveScore({ recall: 4, total: null, correct: null })).toBe(4)
    expect(effectiveScore({ recall: null, total: 10, correct: 9 })).toBe(5)
    expect(effectiveScore({ recall: 5, total: 10, correct: 4 })).toBe(4) // quiz 40% scores 2: 0.6*5 + 0.4*2 = 3.8
    expect(effectiveScore({ recall: 5, total: 10, correct: 2 })).toBe(3) // quiz 20% scores 1: 3.4
    expect(effectiveScore({ recall: null, total: 2, correct: 2 })).toBeNull() // too few questions to judge
    expect(effectiveScore({ recall: null, total: null, correct: null })).toBeNull()
  })
})

describe('intervals across repeated cycles', () => {
  it('follows 1, 3, 7, 15, 30 days with good recall and then keeps stretching', () => {
    const past: RevRec[] = []
    const days: number[] = []
    for (let n = 0; n < 7; n++) {
      const p = planAfter(past, { recall: 5, total: null, correct: null }, day(1), I, 4)!
      days.push(p.intervalDays)
      past.push(rec(n + 1, 5))
    }
    expect(days).toEqual([3, 7, 15, 30, 45, 68, 101])
  })
  it('repeats the step on a so-so recall, steps back on a poor one and restarts after a blank', () => {
    const at = (recalls: number[]) => planAfter(recalls.slice(0, -1).map((r, i) => rec(i + 1, r)), { recall: recalls[recalls.length - 1]!, total: null, correct: null }, day(1), I, 4)!.intervalDays
    expect(at([5, 5, 3])).toBe(7)  // stage stays at 2
    expect(at([5, 5, 2])).toBe(2)  // back one step (3 days), shortened because the topic is now weak
    expect(at([5, 5, 1])).toBe(1)  // start over
  })
  it('brings weak topics back 25% sooner', () => {
    expect(intervalFor(2, I, false)).toBe(7)
    expect(intervalFor(2, I, true)).toBe(5)
    const p = planAfter([rec(1, 1), rec(2, 2)], { recall: 4, total: null, correct: null }, day(5), I, 4)!
    expect(p.weak).toBe(true) // forgot 2 of the last 3 revisions
    expect(p.intervalDays).toBe(2) // 3 days, shortened
    expect(planAfter([], { recall: 4, total: null, correct: null }, day(5), I, 2)!.weak).toBe(false) // a good recall now clears a low old rating
  })
  it('respects intervals you set yourself, and checks that they make sense', () => {
    expect(planAfter([], { recall: 4, total: null, correct: null }, day(10), [2, 5, 10], 4)!.nextDueOn).toBe('2026-12-15')
    expect(validateIntervals([1, 3, 7])).toBe(true)
    expect(validateIntervals([3, 3])).toBe(false)
    expect(validateIntervals([])).toBe(false)
    expect(validateIntervals([0, 2])).toBe(false)
    expect(validateIntervals(Array.from({ length: 9 }, (_, i) => i + 1))).toBe(false)
  })
  it('replays the ladder from the real history', () => {
    expect(replay([rec(1, 5), rec(5, 4), rec(9, 1)]).stage).toBe(0)
    expect(replay([rec(1, 5), rec(5, 5)])).toMatchObject({ stage: 2, forgotCount: 0 })
  })
})

describe('due dates and missed revisions', () => {
  const today = day(24)
  it('schedules the first revision one day after the first study session', () => {
    const t = topicRevision({ topicId: 't', firstStudied: '2026-12-22', records: [], intervals: I, confidence: null, today })
    expect(t).toMatchObject({ nextDue: '2026-12-23', overdueDays: 1, revisions: 0 })
    expect(topicRevision({ topicId: 't', firstStudied: null, records: [], intervals: I, confidence: null, today }).nextDue).toBeNull()
  })
  it('uses the next date saved with the latest revision', () => {
    const t = topicRevision({ topicId: 't', firstStudied: '2026-12-01', records: [rec(10, 4, { next_due_on: '2026-12-13' }), rec(14, 5, { next_due_on: '2026-12-29' })], intervals: I, confidence: 4, today })
    expect(t).toMatchObject({ nextDue: '2026-12-29', overdueDays: -5, revisions: 2 })
  })
  it('finds due topics from study sessions and revision records together', () => {
    const r = dueTopics({
      sessions: [{ topic_id: 'a', started_at: day(20).toISOString() }, { topic_id: 'b', started_at: day(24).toISOString() }, { topic_id: 'c', started_at: day(1).toISOString() }, { topic_id: null, started_at: day(1).toISOString() }],
      records: [{ topic_id: 'c', revised_at: day(20).toISOString(), next_due_on: '2026-12-30' }], intervals: I, today,
    })
    expect(r.scheduled).toBe(3)
    expect([...r.due.entries()]).toEqual([['a', 3]]) // b is only due tomorrow, c is not due until 30 Dec
  })
  it('caps the daily queue, keeps the rest as backlog, and puts weak and long-overdue topics first', () => {
    const mk = (id: string, overdue: number, weak = false) => ({ topicId: id, firstStudied: null, revisions: 1, lastRevised: null, lastRecall: 3, stage: 1, forgotCount: 0, weak, nextDue: 'x', overdueDays: overdue })
    const q = buildQueue([mk('a', 1), mk('b', 9), mk('c', 2, true), mk('d', -2), mk('e', 0)], 3)
    expect(q.today.map((t) => t.topicId)).toEqual(['b', 'c', 'a'])
    expect(q.backlog.map((t) => t.topicId)).toEqual(['e'])
  })
})

describe('weekly report', () => {
  it('summarises only the real revisions of the last 7 days', () => {
    const records = [rec(24, 4, { duration_seconds: 1500, outcome: 'good' }), rec(23, 2, { duration_seconds: 900, outcome: 'forgot', topic_id: 'x' }), rec(10, 5, { duration_seconds: 600 })]
    const r = weeklyReport(records, day(24))
    expect(r).toMatchObject({ count: 2, minutes: 40, avgRecall: 3, forgotTopics: ['x'] })
    expect(r.perDay[6]!.count).toBe(1)
    expect(revisionDays(records, day(24), 14)).toBe(2)
  })
  it('reports nothing instead of zeros it cannot back up', () => {
    expect(weeklyReport([], day(24)).avgRecall).toBeNull()
  })
})

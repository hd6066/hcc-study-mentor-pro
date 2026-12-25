import { describe, it, expect } from 'vitest'
import { buildDay, buildWeek, paceCheck } from './engine'
import type { ExamInfo, PlanTopic } from './engine'

const T = (id: string, over: Partial<PlanTopic> = {}): PlanTopic => ({
  id, examId: 'e1', status: 'not_started', confidence: null, plannedMinutes: 45, order: Number(id.replace(/\D/g, '')) || 0,
  commonExams: 1, revisionOverdueDays: null, lastStudiedDays: null, missedCount: 0, ...over,
})
const exams = (over: Partial<ExamInfo> = {}): Record<string, ExamInfo> => ({ e1: { id: 'e1', daysLeft: 60, priority: 3, remainingMinutes: 6000, ...over } })
const many = (n: number) => Array.from({ length: n }, (_, i) => T(`t${i + 1}`))
const day = (minutes: number, topics: PlanTopic[], ex = exams()) => buildDay({ date: '2026-12-24', availableMinutes: minutes, topics, exams: ex, blocks: [] })
const sum = (p: ReturnType<typeof day>) => p.items.reduce((n, i) => n + i.minutes, 0)

describe('available hours', () => {
  const topics = [...many(6), T('r1', { status: 'completed', revisionOverdueDays: 2, confidence: 3 }), T('w1', { status: 'in_progress', confidence: 1 }), T('p1', { status: 'completed', confidence: 4, lastStudiedDays: 10 })]
  it('never plans more than the time you have, for any number of hours', () => {
    for (const h of [0, 1, 2, 4, 6, 9]) {
      const p = day(h * 60, topics)
      expect(sum(p)).toBeLessThanOrEqual(h * 60)
      expect(sum(p) + p.unusedMinutes).toBe(h * 60)
    }
    expect(day(0, topics).items).toEqual([])
  })
  it('gives every task a reason and mixes new work, revision and practice on a long day', () => {
    const p = day(360, topics)
    expect(p.items.every((i) => i.reasons.length > 0)).toBe(true)
    expect(new Set(p.items.map((i) => i.type)).size).toBeGreaterThanOrEqual(3)
    expect(p.items.length).toBeLessThanOrEqual(8)
  })
  it('on a short day plans fewer tasks, and the overdue revision is not dropped', () => {
    const p = day(60, topics)
    expect(p.items.length).toBeLessThanOrEqual(3)
    expect(p.items.some((i) => i.topicId === 'r1')).toBe(true)
  })
  it('hands unused revision time to other work when nothing is due', () => {
    const p = day(240, many(10))
    expect(p.items.every((i) => i.type === 'new_topic')).toBe(true)
    expect(sum(p)).toBeGreaterThan(150)
    expect(p.items.filter((i) => i.type === 'new_topic').length).toBeLessThanOrEqual(4)
  })
})

describe('priorities', () => {
  it('puts the exam that is closer and has higher priority first', () => {
    const topics = [T('a1', { examId: 'near' }), T('b1', { examId: 'far' })]
    const ex = { near: { id: 'near', daysLeft: 20, priority: 5, remainingMinutes: 100 }, far: { id: 'far', daysLeft: 150, priority: 2, remainingMinutes: 100 } }
    expect(day(60, topics, ex).items[0]!.topicId).toBe('a1')
  })
  it('skips exams that are already over', () => {
    expect(day(120, [T('a1')], exams({ daysLeft: -3 })).items).toEqual([])
  })
  it('raises the priority of a topic that was missed before, and says so', () => {
    const p = day(45, [T('t1'), T('t2', { missedCount: 2 })])
    expect(p.items[0]!.topicId).toBe('t2')
    expect(p.items[0]!.reasons.some((r) => r.k === 'missed')).toBe(true)
  })
  it('puts the longest overdue revision first and marks weak topics', () => {
    const p = day(50, [T('r1', { status: 'completed', revisionOverdueDays: 1 }), T('r2', { status: 'completed', revisionOverdueDays: 6, confidence: 2 })])
    expect(p.items.filter((i) => i.type === 'revision')[0]!.topicId).toBe('r2')
    expect(p.items.find((i) => i.topicId === 'r2')!.reasons.some((r) => r.k === 'weak')).toBe(true)
  })
  it('is deterministic', () => {
    expect(day(180, many(8))).toEqual(day(180, many(8)))
  })
})

describe('week plan and pace', () => {
  it('plans a topic on only one day and skips days with no hours', () => {
    const w = buildWeek({ start: new Date(2026, 11, 21), availability: [120, 120, 0, 120, 120, 120, 60], topics: many(12), exams: () => exams(), blocks: [] })
    const all = w.flatMap((d) => d.items.map((i) => i.topicId))
    expect(new Set(all).size).toBe(all.length)
    expect(w[2]!.items).toEqual([])
  })
  it('spreads work across the preferred time blocks', () => {
    const p = buildDay({ date: 'd', availableMinutes: 240, topics: many(6), exams: exams(), blocks: ['morning', 'evening'] })
    expect(p.items[0]!.block).toBe('morning')
    expect(p.items[p.items.length - 1]!.block).toBe('evening')
  })
  it('warns honestly when the syllabus does not fit before the exam', () => {
    const r = paceCheck([{ id: 'e1', daysLeft: 30, priority: 3, remainingMinutes: 9000 }], 180)
    expect(r[0]).toMatchObject({ requiredPerDay: 300, fits: false })
    expect(paceCheck([{ id: 'e1', daysLeft: 30, priority: 3, remainingMinutes: 900 }], 180)[0]!.fits).toBe(true)
    expect(paceCheck([{ id: 'e1', daysLeft: null, priority: 3, remainingMinutes: 900 }], 180)).toEqual([])
  })
})

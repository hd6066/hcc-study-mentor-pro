import { addDays, format, getDay, parseISO } from 'date-fns'
import type { Status } from '../syllabus/types'

// Deterministic planner: the same input always gives the same plan. No AI is needed.
export type TaskType = 'new_topic' | 'revision' | 'weak_topic' | 'practice'
export type Block = 'morning' | 'afternoon' | 'evening' | 'night'
export interface Reason { k: string; v?: Record<string, string | number> }

export interface PlanTopic {
  id: string; examId: string; status: Status; confidence: number | null; plannedMinutes: number | null
  /** Position in syllabus order (paper, unit, topic); breaks ties. */
  order: number
  /** Number of different exams whose current syllabus also contains this topic. */
  commonExams: number
  revisionOverdueDays: number | null
  lastStudiedDays: number | null
  missedCount: number
}
export interface ExamInfo { id: string; daysLeft: number | null; priority: number; remainingMinutes: number }

export interface PlanItem { topicId: string; type: TaskType; minutes: number; score: number; reasons: Reason[]; block: Block | null }
export interface DayPlan { date: string; availableMinutes: number; items: PlanItem[]; unusedMinutes: number }
export interface DayInput {
  date: string; availableMinutes: number; topics: PlanTopic[]; exams: Record<string, ExamInfo>
  blocks: Block[]; maxNew?: number; exclude?: Set<string>
}

const SHARE: Record<TaskType, number> = { new_topic: 0.4, revision: 0.25, weak_topic: 0.2, practice: 0.15 }
const ORDER: TaskType[] = ['revision', 'new_topic', 'weak_topic', 'practice']
const MIN_CHUNK = 15
const MAX_TASKS = 8
const DEFAULT_TOPIC_MINUTES = 45

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
const round3 = (n: number) => Math.round(n * 1000) / 1000
const round5 = (n: number) => Math.floor(n / 5) * 5

function parts(t: PlanTopic, e: ExamInfo, maxRemaining: number) {
  const urgency = e.daysLeft === null ? 0.3 : Math.max(0.05, clamp(1 - e.daysLeft / 180))
  const weakness = t.status === 'needs_revision' ? 0.9 : t.confidence === null ? 0.3 : Math.max((5 - t.confidence) / 4, 0)
  const revision = t.revisionOverdueDays === null ? 0 : clamp(0.5 + t.revisionOverdueDays * 0.1)
  const relevance = (e.priority / 5) * 0.85 + (t.commonExams > 1 ? 0.15 : 0)
  const remaining = maxRemaining > 0 ? e.remainingMinutes / maxRemaining : 0
  const missed = Math.min(0.2, t.missedCount * 0.05)
  const stale = t.lastStudiedDays === null ? 0.5 : clamp(t.lastStudiedDays / 14)
  return { urgency, weakness, revision, relevance, remaining, missed, stale }
}

function why(t: PlanTopic, e: ExamInfo, type: TaskType): Reason[] {
  const r: Reason[] = []
  if (type === 'revision' && t.revisionOverdueDays !== null) r.push(t.revisionOverdueDays === 0 ? { k: 'dueToday' } : { k: 'revisionDue', v: { d: t.revisionOverdueDays } })
  if (t.status === 'needs_revision') r.push({ k: 'needsRev' })
  else if (t.confidence !== null && t.confidence <= 2) r.push({ k: 'weak', v: { c: t.confidence } })
  if (type === 'new_topic') r.push(t.status === 'in_progress' ? { k: 'continue' } : { k: 'next' })
  if (type === 'practice') r.push(t.lastStudiedDays === null ? { k: 'practice' } : { k: 'stale', v: { d: t.lastStudiedDays } })
  if (e.daysLeft !== null) r.push({ k: 'exam', v: { d: e.daysLeft } })
  if (t.commonExams > 1) r.push({ k: 'common', v: { n: t.commonExams - 1 } })
  if (t.missedCount > 0) r.push({ k: 'missed', v: { n: t.missedCount } })
  if (r.length === 0) r.push({ k: 'priority', v: { p: e.priority } })
  return r
}

interface Cand { topic: PlanTopic; type: TaskType; score: number; reasons: Reason[] }

function candidates(input: DayInput): Record<TaskType, Cand[]> {
  const out: Record<TaskType, Cand[]> = { new_topic: [], revision: [], weak_topic: [], practice: [] }
  const live = input.topics.filter((t) => {
    const e = input.exams[t.examId]
    return e && (e.daysLeft === null || e.daysLeft >= 0) && !input.exclude?.has(t.id)
  })
  const maxRemaining = Math.max(0, ...Object.values(input.exams).map((e) => e.remainingMinutes))
  for (const t of live) {
    const e = input.exams[t.examId]!
    const p = parts(t, e, maxRemaining)
    const push = (type: TaskType, score: number) => out[type].push({ topic: t, type, score: round3(score + p.missed), reasons: why(t, e, type) })
    if (t.revisionOverdueDays !== null) push('revision', 0.4 * p.revision + 0.25 * p.weakness + 0.2 * p.urgency + 0.15 * p.relevance)
    else if (t.status === 'not_started' || t.status === 'in_progress') push('new_topic', 0.35 * p.urgency + 0.3 * p.relevance + 0.2 * p.remaining + 0.15 * p.weakness)
    if (t.revisionOverdueDays === null && (t.status === 'needs_revision' || (t.confidence !== null && t.confidence <= 2 && t.status !== 'not_started'))) push('weak_topic', 0.45 * p.weakness + 0.25 * p.urgency + 0.2 * p.relevance + 0.1 * p.remaining)
    if (t.status === 'in_progress' || t.status === 'completed') push('practice', 0.3 * p.weakness + 0.3 * p.urgency + 0.2 * p.relevance + 0.2 * p.stale)
  }
  for (const k of ORDER) out[k].sort((a, b) => b.score - a.score || a.topic.order - b.topic.order)
  return out
}

function chunk(type: TaskType, t: PlanTopic): number {
  if (type === 'new_topic') return clamp(round5(t.plannedMinutes ?? DEFAULT_TOPIC_MINUTES), 20, 90)
  return type === 'revision' ? 25 : 30
}

export function buildDay(input: DayInput): DayPlan {
  const total = Math.max(0, Math.round(input.availableMinutes))
  const c = candidates(input)
  const items: PlanItem[] = []
  const used = new Set<string>()
  let newCount = 0
  // Enough new topics to use a long day, but never a long list of different topics on a short one.
  const maxNew = input.maxNew ?? Math.max(3, Math.ceil(total / 75))
  const present = ORDER.filter((k) => c[k].length > 0)
  const shareSum = present.reduce((n, k) => n + SHARE[k], 0)
  const budget: Record<TaskType, number> = { new_topic: 0, revision: 0, weak_topic: 0, practice: 0 }
  for (const k of present) budget[k] = (total * SHARE[k]) / shareSum
  let spent = 0

  const take = (cand: Cand, limit: number) => {
    if (items.length >= MAX_TASKS || used.has(cand.topic.id)) return 0
    if (cand.type === 'new_topic' && newCount >= maxNew) return 0
    const minutes = Math.min(chunk(cand.type, cand.topic), round5(limit))
    if (minutes < MIN_CHUNK) return 0
    items.push({ topicId: cand.topic.id, type: cand.type, minutes, score: cand.score, reasons: cand.reasons, block: null })
    used.add(cand.topic.id)
    if (cand.type === 'new_topic') newCount += 1
    return minutes
  }
  for (const k of present) for (const cand of c[k]) {
    const m = take(cand, Math.min(budget[k], total - spent))
    if (m === 0 && budget[k] < MIN_CHUNK) break
    budget[k] -= m; spent += m
  }
  // Minutes a category could not use go to the best remaining candidates of any category.
  for (const cand of ORDER.flatMap((k) => c[k]).sort((a, b) => b.score - a.score || a.topic.order - b.topic.order)) {
    if (total - spent < MIN_CHUNK) break
    spent += take(cand, total - spent)
  }

  const rank: Record<TaskType, number> = { new_topic: 0, weak_topic: 1, revision: 2, practice: 3 }
  items.sort((a, b) => rank[a.type] - rank[b.type] || b.score - a.score)
  if (input.blocks.length > 0 && spent > 0) {
    let cum = 0
    for (const it of items) {
      it.block = input.blocks[Math.min(input.blocks.length - 1, Math.floor((cum / spent) * input.blocks.length))]!
      cum += it.minutes
    }
  }
  return { date: input.date, availableMinutes: total, items, unusedMinutes: total - spent }
}

export interface WeekInput extends Omit<DayInput, 'date' | 'availableMinutes' | 'exams'> {
  start: Date; /** minutes for Monday..Sunday */ availability: number[]
  exams: (offset: number) => Record<string, ExamInfo>
}

/** A topic is planned for at most one day of the week (revision topics once, new topics once). */
export function buildWeek(input: WeekInput): DayPlan[] {
  const used = new Set<string>(input.exclude ?? [])
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(input.start, i)
    const plan = buildDay({ ...input, date: format(d, 'yyyy-MM-dd'), availableMinutes: input.availability[(getDay(d) + 6) % 7] ?? 0, exams: input.exams(i), exclude: used })
    for (const it of plan.items) used.add(it.topicId)
    return plan
  })
}

export interface PaceResult { examId: string; daysLeft: number; requiredPerDay: number; availablePerDay: number; fits: boolean }

/** Honest check: does the remaining syllabus fit before the exam? 40% of time is kept for revision and practice. */
export function paceCheck(exams: ExamInfo[], availablePerDay: number): PaceResult[] {
  return exams.filter((e) => e.daysLeft !== null && e.daysLeft > 0 && e.remainingMinutes > 0).map((e) => {
    const requiredPerDay = Math.ceil(e.remainingMinutes / e.daysLeft!)
    return { examId: e.id, daysLeft: e.daysLeft!, requiredPerDay, availablePerDay: Math.round(availablePerDay), fits: requiredPerDay <= availablePerDay * 0.6 }
  })
}

export const parseDate = (s: string) => parseISO(s)

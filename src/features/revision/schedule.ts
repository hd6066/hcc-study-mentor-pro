import { addDays, differenceInCalendarDays, format, parseISO, startOfDay, subDays } from 'date-fns'

export const DEFAULT_INTERVALS = [1, 3, 7, 15, 30]
export type Outcome = 'forgot' | 'partial' | 'good'

export interface RevRec {
  topic_id: string; revised_at: string; recall: number | null
  questions_total: number | null; questions_correct: number | null
  next_due_on: string | null; duration_seconds?: number | null; interval_days?: number | null; outcome?: Outcome | null; revision_no?: number
}
export type DueRec = Pick<RevRec, 'topic_id' | 'revised_at' | 'next_due_on'>
export interface Study { topic_id: string | null; started_at: string }

/** Recall (1-5) blended with quiz accuracy when at least 3 questions were attempted. Opening a topic gives no score. */
export function effectiveScore(r: { recall: number | null; total: number | null; correct: number | null }): number | null {
  const quiz = r.total !== null && r.total >= 3 && r.correct !== null
    ? (() => { const a = r.correct / r.total; return a >= 0.85 ? 5 : a >= 0.7 ? 4 : a >= 0.5 ? 3 : a >= 0.3 ? 2 : 1 })()
    : null
  if (r.recall !== null && quiz !== null) return Math.round(0.6 * r.recall + 0.4 * quiz)
  return r.recall ?? quiz
}

export const outcomeOf = (score: number): Outcome => (score <= 2 ? 'forgot' : score === 3 ? 'partial' : 'good')

/** Good recall moves one step up the ladder, so-so recall repeats the step, poor recall steps back, total blank starts over. */
export const advance = (stage: number, score: number) => (score >= 4 ? stage + 1 : score === 3 ? stage : score === 2 ? Math.max(0, stage - 1) : 0)

const scoreOf = (r: RevRec) => effectiveScore({ recall: r.recall, total: r.questions_total, correct: r.questions_correct })
const byDate = (a: RevRec, b: RevRec) => a.revised_at.localeCompare(b.revised_at)

/** Where the topic stands on the ladder, replayed from its real revision records. */
export function replay(records: RevRec[]) {
  let stage = 0
  const outcomes: Outcome[] = []
  for (const r of [...records].sort(byDate)) {
    const s = scoreOf(r)
    if (s === null) continue
    stage = advance(stage, s)
    outcomes.push(outcomeOf(s))
  }
  return { stage, outcomes, forgotCount: outcomes.filter((o) => o === 'forgot').length }
}

/** Weak = you rated confidence 1-2, or forgot it in at least 2 of the last 3 revisions. Weak topics come back 25% sooner. */
export const isWeak = (confidence: number | null, outcomes: Outcome[]) => (confidence !== null && confidence <= 2) || outcomes.slice(-3).filter((o) => o === 'forgot').length >= 2

export function intervalFor(stage: number, intervals: number[], weak: boolean): number {
  const last = intervals[intervals.length - 1]!
  const base = stage < intervals.length ? intervals[stage]! : Math.min(180, Math.round(last * 1.5 ** (stage - intervals.length + 1)))
  return weak ? Math.max(1, Math.round(base * 0.75)) : base
}

export function validateIntervals(list: number[]): boolean {
  return list.length >= 1 && list.length <= 8 && list.every((n, i) => Number.isInteger(n) && n >= 1 && n <= 365 && (i === 0 || n > list[i - 1]!))
}

export interface Planned { outcome: Outcome; score: number; stage: number; intervalDays: number; nextDueOn: string; weak: boolean }

/** What a new revision record should say: its outcome and when the next revision falls due. */
export function planAfter(past: RevRec[], input: { recall: number | null; total: number | null; correct: number | null }, revisedOn: Date, intervals: number[], confidence: number | null): Planned | null {
  const score = effectiveScore(input)
  if (score === null) return null
  const before = replay(past)
  const stage = advance(before.stage, score)
  const outcome = outcomeOf(score)
  const weak = isWeak(input.recall ?? confidence, [...before.outcomes, outcome])
  const intervalDays = intervalFor(stage, intervals, weak)
  return { outcome, score, stage, intervalDays, nextDueOn: format(addDays(revisedOn, intervalDays), 'yyyy-MM-dd'), weak }
}

export interface TopicRevision {
  topicId: string; firstStudied: string | null; revisions: number; lastRevised: string | null; lastRecall: number | null
  stage: number; forgotCount: number; weak: boolean; nextDue: string | null; overdueDays: number | null
}

/** Schedule of one topic. Without any study session or revision there is nothing to schedule. */
export function topicRevision(a: { topicId: string; firstStudied: string | null; records: RevRec[]; intervals: number[]; confidence: number | null; today: Date }): TopicRevision {
  const recs = [...a.records].sort(byDate)
  const r = replay(recs)
  const last = recs[recs.length - 1]
  const nextDue = last ? last.next_due_on : a.firstStudied ? format(addDays(parseISO(a.firstStudied), a.intervals[0]!), 'yyyy-MM-dd') : null
  return {
    topicId: a.topicId, firstStudied: a.firstStudied, revisions: recs.length, lastRevised: last?.revised_at ?? null, lastRecall: last?.recall ?? null,
    stage: r.stage, forgotCount: r.forgotCount, weak: isWeak(a.confidence, r.outcomes), nextDue,
    overdueDays: nextDue ? differenceInCalendarDays(a.today, parseISO(nextDue)) : null,
  }
}

export const firstStudiedMap = (sessions: Study[]) => {
  const m = new Map<string, string>()
  for (const s of sessions) if (s.topic_id && (!m.has(s.topic_id) || s.started_at < m.get(s.topic_id)!)) m.set(s.topic_id, format(parseISO(s.started_at), 'yyyy-MM-dd'))
  return m
}

/** Which topics are due, and how many are scheduled at all. Used by the dashboard and the planner. */
export function dueTopics(a: { sessions: Study[]; records: DueRec[]; intervals: number[]; today: Date }) {
  const first = firstStudiedMap(a.sessions)
  const latest = new Map<string, DueRec>()
  for (const r of a.records) if (!latest.has(r.topic_id) || r.revised_at > latest.get(r.topic_id)!.revised_at) latest.set(r.topic_id, r)
  const due = new Map<string, number>()
  const scheduled = new Set<string>([...first.keys(), ...latest.keys()])
  for (const id of scheduled) {
    const l = latest.get(id)
    const next = l ? l.next_due_on : addDaysKey(first.get(id)!, a.intervals[0]!)
    if (!next) continue
    const days = differenceInCalendarDays(a.today, parseISO(next))
    if (days >= 0) due.set(id, days)
  }
  return { scheduled: scheduled.size, due }
}
const addDaysKey = (k: string, n: number) => format(addDays(parseISO(k), n), 'yyyy-MM-dd')

/** Today's queue is capped; the rest wait in the backlog and move up as you finish. Weak and long-overdue topics come first. */
export function buildQueue(list: TopicRevision[], cap: number) {
  const due = list.filter((t) => t.overdueDays !== null && t.overdueDays >= 0)
    .sort((a, b) => (b.overdueDays! + (b.weak ? 3 : 0) + b.forgotCount) - (a.overdueDays! + (a.weak ? 3 : 0) + a.forgotCount) || a.topicId.localeCompare(b.topicId))
  return { today: due.slice(0, cap), backlog: due.slice(cap) }
}
export const isLongOverdue = (t: TopicRevision) => (t.overdueDays ?? 0) > 14

export function weeklyReport(records: RevRec[], now: Date) {
  const from = subDays(startOfDay(now), 6)
  const week = records.filter((r) => parseISO(r.revised_at) >= from)
  const recalls = week.map((r) => r.recall).filter((x): x is number => x !== null)
  return {
    count: week.length,
    minutes: Math.round(week.reduce((n, r) => n + (r.duration_seconds ?? 0), 0) / 60),
    avgRecall: recalls.length ? Math.round((recalls.reduce((a, b) => a + b, 0) / recalls.length) * 10) / 10 : null,
    forgotTopics: [...new Set(week.filter((r) => r.outcome === 'forgot').map((r) => r.topic_id))],
    perDay: Array.from({ length: 7 }, (_, i) => { const d = format(addDays(from, i), 'yyyy-MM-dd'); return { date: addDays(from, i), count: week.filter((r) => format(parseISO(r.revised_at), 'yyyy-MM-dd') === d).length } }),
  }
}

export const revisionDays = (records: RevRec[], now: Date, days = 14) => {
  const from = subDays(startOfDay(now), days - 1)
  return new Set(records.map((r) => parseISO(r.revised_at)).filter((d) => d >= from).map((d) => format(d, 'yyyy-MM-dd'))).size
}

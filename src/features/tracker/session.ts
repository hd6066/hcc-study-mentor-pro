import type { Key } from '../../i18n/strings'

export type Mode = 'stopwatch' | 'countdown'
export interface Segment { start: number; end: number | null }
export interface Active {
  clientId: string; topicId: string
  topicTitle: string; topicTitleHi: string | null; examName: string; examNameHi: string | null
  mode: Mode; plannedMs: number | null
  startedAt: number; segments: Segment[]; notes: string; lastSeen: number
}
export interface SessionPayload {
  client_id: string; topic_id: string | null; started_at: string; ended_at: string
  duration_seconds: number; break_seconds: number; source: 'timer' | 'manual'
  mode: Mode | null; planned_seconds: number | null; notes: string | null
  questions_solved: number | null; questions_correct: number | null; understanding: number | null
}

/** Gaps longer than this (app closed or phone locked) are never counted without asking. */
export const GAP_THRESHOLD_MS = 10 * 60 * 1000

export const newId = () => crypto.randomUUID()

export function start(input: Pick<Active, 'topicId' | 'topicTitle' | 'topicTitleHi' | 'examName' | 'examNameHi' | 'mode' | 'plannedMs'>, now: number, clientId: string = newId()): Active {
  return { ...input, clientId, startedAt: now, segments: [{ start: now, end: null }], notes: '', lastSeen: now }
}

const last = (a: Active) => a.segments[a.segments.length - 1]
export const isRunning = (a: Active) => last(a)?.end === null

/** Focus time comes only from the timestamps of the running segments. A countdown never counts past its planned length. */
export function focusMs(a: Active, now: number): number {
  const raw = a.segments.reduce((n, s) => n + Math.max(0, (s.end ?? now) - s.start), 0)
  return a.mode === 'countdown' && a.plannedMs ? Math.min(raw, a.plannedMs) : raw
}

export function breakMs(a: Active, now: number): number {
  let total = 0
  for (let i = 1; i < a.segments.length; i++) total += Math.max(0, a.segments[i]!.start - (a.segments[i - 1]!.end ?? a.segments[i]!.start))
  const l = last(a)
  if (l && l.end !== null) total += Math.max(0, now - l.end)
  return total
}

export const remainingMs = (a: Active, now: number) => (a.plannedMs ? Math.max(0, a.plannedMs - focusMs(a, now)) : null)
export const isTimeUp = (a: Active, now: number) => a.mode === 'countdown' && remainingMs(a, now) === 0

export function pause(a: Active, now: number): Active {
  if (!isRunning(a)) return a
  const segments = a.segments.map((s, i) => (i === a.segments.length - 1 ? { ...s, end: now } : s))
  return { ...a, segments, lastSeen: now }
}

export function resume(a: Active, now: number): Active {
  if (isRunning(a) || isTimeUp(a, now)) return a
  return { ...a, segments: [...a.segments, { start: now, end: null }], lastSeen: now }
}

export const touch = (a: Active, now: number): Active => ({ ...a, lastSeen: now })

/** After a long gap, stop the clock at the last moment the app was seen alive and let the user decide. */
export function reconcile(a: Active, now: number): { active: Active; interrupted: { at: number; gapMs: number } | null } {
  if (!isRunning(a) || now - a.lastSeen <= GAP_THRESHOLD_MS) return { active: a, interrupted: null }
  return { active: pause(a, a.lastSeen), interrupted: { at: a.lastSeen, gapMs: now - a.lastSeen } }
}

/** The user chose to count the gap: reopen the segment that was closed at the interruption. */
export function reopenLast(a: Active, now: number): Active {
  const segments = a.segments.map((s, i) => (i === a.segments.length - 1 ? { ...s, end: null } : s))
  return { ...a, segments, lastSeen: now }
}

export interface FinishExtra { questionsSolved: number | null; questionsCorrect: number | null; understanding: number | null }

export function finishPayload(a: Active, now: number, extra: FinishExtra): SessionPayload {
  const closed = pause(a, now)
  const end = closed.segments[closed.segments.length - 1]!.end ?? now
  return {
    client_id: a.clientId, topic_id: a.topicId, started_at: new Date(a.startedAt).toISOString(), ended_at: new Date(end).toISOString(),
    duration_seconds: Math.round(focusMs(closed, end) / 1000), break_seconds: Math.round(breakMs({ ...closed, segments: closed.segments }, end) / 1000),
    source: 'timer', mode: a.mode, planned_seconds: a.plannedMs ? Math.round(a.plannedMs / 1000) : null,
    notes: a.notes.trim() || null, questions_solved: extra.questionsSolved, questions_correct: extra.questionsCorrect, understanding: extra.understanding,
  }
}

export function validateExtra(e: FinishExtra): Key | null {
  if (e.questionsSolved !== null && e.questionsCorrect !== null && e.questionsCorrect > e.questionsSolved) return 'tr.badCounts'
  return null
}

export function manualPayload(i: { topicId: string; start: Date; minutes: number; notes: string }, now: Date): { payload: SessionPayload } | { error: Key } {
  if (!i.topicId) return { error: 'tr.errTopic' }
  if (!Number.isFinite(i.minutes) || i.minutes < 1 || i.minutes > 720) return { error: 'tr.errDuration' }
  const end = new Date(i.start.getTime() + i.minutes * 60000)
  if (Number.isNaN(i.start.getTime()) || end.getTime() > now.getTime()) return { error: 'tr.errFuture' }
  return {
    payload: {
      client_id: newId(), topic_id: i.topicId, started_at: i.start.toISOString(), ended_at: end.toISOString(),
      duration_seconds: Math.round(i.minutes) * 60, break_seconds: 0, source: 'manual', mode: null, planned_seconds: null,
      notes: i.notes.trim() || null, questions_solved: null, questions_correct: null, understanding: null,
    },
  }
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return [h, m, sec].map((n) => String(n).padStart(2, '0')).join(':')
}

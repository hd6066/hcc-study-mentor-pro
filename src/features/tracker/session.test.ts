import { describe, it, expect } from 'vitest'
import { GAP_THRESHOLD_MS, breakMs, clock, finishPayload, focusMs, isRunning, manualPayload, pause, reconcile, remainingMs, reopenLast, resume, start, validateExtra } from './session'

const T0 = Date.UTC(2026, 11, 24, 9, 0, 0)
const min = (n: number) => n * 60000
const base = { topicId: 't1', topicTitle: 'Groups', topicTitleHi: null, examName: 'Exam', examNameHi: null }
const none = { questionsSolved: null, questionsCorrect: null, understanding: null }

describe('timestamp based timing', () => {
  it('counts focus time and break time separately across pause and resume', () => {
    let a = start({ ...base, mode: 'stopwatch', plannedMs: null }, T0, 'c1')
    a = pause(a, T0 + min(25))
    expect(isRunning(a)).toBe(false)
    expect(breakMs(a, T0 + min(30))).toBe(min(5))
    a = resume(a, T0 + min(30))
    expect(focusMs(a, T0 + min(40))).toBe(min(35))
    expect(breakMs(a, T0 + min(40))).toBe(min(5))
    const p = finishPayload(a, T0 + min(40), none)
    expect(p).toMatchObject({ client_id: 'c1', duration_seconds: 35 * 60, break_seconds: 5 * 60, source: 'timer', mode: 'stopwatch' })
  })
  it('does not count time twice when pause or resume is pressed repeatedly', () => {
    let a = start({ ...base, mode: 'stopwatch', plannedMs: null }, T0)
    a = pause(pause(a, T0 + min(10)), T0 + min(12))
    a = resume(resume(a, T0 + min(15)), T0 + min(16))
    expect(a.segments).toHaveLength(2)
    expect(focusMs(a, T0 + min(20))).toBe(min(15))
  })
  it('stops a countdown at its planned length even if the phone was left running', () => {
    const a = start({ ...base, mode: 'countdown', plannedMs: min(25) }, T0)
    expect(remainingMs(a, T0 + min(10))).toBe(min(15))
    expect(focusMs(a, T0 + min(300))).toBe(min(25))
    expect(finishPayload(a, T0 + min(300), none).duration_seconds).toBe(25 * 60)
    expect(resume(pause(a, T0 + min(25)), T0 + min(26))).toEqual(pause(a, T0 + min(25)))
  })
})

describe('interruptions and restart', () => {
  it('continues after a short gap (screen lock, quick app switch)', () => {
    const a = { ...start({ ...base, mode: 'stopwatch', plannedMs: null }, T0), lastSeen: T0 + min(5) }
    const r = reconcile(a, T0 + min(5) + GAP_THRESHOLD_MS)
    expect(r.interrupted).toBeNull()
    expect(isRunning(r.active)).toBe(true)
  })
  it('stops the clock at the last moment the app was alive after a long gap, and lets the user count it', () => {
    const a = { ...start({ ...base, mode: 'stopwatch', plannedMs: null }, T0), lastSeen: T0 + min(20) }
    const now = T0 + min(300)
    const r = reconcile(a, now)
    expect(r.interrupted).toEqual({ at: T0 + min(20), gapMs: min(280) })
    expect(focusMs(r.active, now)).toBe(min(20))
    expect(focusMs(reopenLast(r.active, now), now)).toBe(min(300))
  })
  it('never prompts for a paused session', () => {
    const a = pause(start({ ...base, mode: 'stopwatch', plannedMs: null }, T0), T0 + min(5))
    expect(reconcile(a, T0 + min(500)).interrupted).toBeNull()
  })
})

describe('input checks', () => {
  it('rejects impossible manual entries and marks valid ones as manual', () => {
    const now = new Date(2026, 11, 24, 15, 0)
    expect('error' in manualPayload({ topicId: '', start: new Date(2026, 11, 24, 9), minutes: 30, notes: '' }, now)).toBe(true)
    expect(manualPayload({ topicId: 't', start: new Date(2026, 11, 24, 9), minutes: 0, notes: '' }, now)).toEqual({ error: 'tr.errDuration' })
    expect(manualPayload({ topicId: 't', start: new Date(2026, 11, 24, 14, 50), minutes: 30, notes: '' }, now)).toEqual({ error: 'tr.errFuture' })
    const ok = manualPayload({ topicId: 't', start: new Date(2026, 11, 24, 9), minutes: 45, notes: ' x ' }, now)
    expect('payload' in ok && ok.payload).toMatchObject({ source: 'manual', duration_seconds: 2700, notes: 'x', mode: null })
  })
  it('does not accept more correct answers than questions solved', () => {
    expect(validateExtra({ questionsSolved: 10, questionsCorrect: 11, understanding: null })).toBe('tr.badCounts')
    expect(validateExtra({ questionsSolved: null, questionsCorrect: 5, understanding: 3 })).toBeNull()
  })
  it('formats the clock', () => {
    expect(clock(3723000)).toBe('01:02:03')
  })
})

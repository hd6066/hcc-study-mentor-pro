import { describe, it, expect } from 'vitest'
import { validateAttempt } from './validate'

const ok = { title: 'Mock 1', takenOn: '2026-12-20', marksPerQuestion: 2, negativeFraction: 1 / 3, totalQuestions: 100, correct: 60, incorrect: 30, durationMinutes: 90 }
describe('attempt validation', () => {
  it('accepts a consistent record', () => expect(validateAttempt(ok, '2026-12-24')).toBeNull())
  it('refuses records that cannot be true', () => {
    expect(validateAttempt({ ...ok, title: ' ' }, '2026-12-24')).toBe('pr.errTitle')
    expect(validateAttempt({ ...ok, takenOn: '2026-12-30' }, '2026-12-24')).toBe('pr.errDate')
    expect(validateAttempt({ ...ok, correct: 80, incorrect: 30 }, '2026-12-24')).toBe('pr.errCounts')
    expect(validateAttempt({ ...ok, totalQuestions: 0 }, '2026-12-24')).toBe('pr.errTotal')
    expect(validateAttempt({ ...ok, durationMinutes: 900 }, '2026-12-24')).toBe('pr.errDuration')
  })
  it('will not score without the exam rule being known', () => {
    expect(validateAttempt({ ...ok, negativeFraction: null }, '2026-12-24')).toBe('pr.errRule')
    expect(validateAttempt({ ...ok, marksPerQuestion: null }, '2026-12-24')).toBe('pr.errRule')
  })
})

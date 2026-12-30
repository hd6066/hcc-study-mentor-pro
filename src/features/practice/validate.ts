import type { Key } from '../../i18n/strings'

export interface AttemptInput {
  title: string; takenOn: string; marksPerQuestion: number | null; negativeFraction: number | null
  totalQuestions: number; correct: number; incorrect: number; durationMinutes: number | null
}

/** Returns the translation key of the first problem, or null when the record is consistent. */
export function validateAttempt(a: AttemptInput, today: string): Key | null {
  if (!a.title.trim()) return 'pr.errTitle'
  if (a.takenOn > today) return 'pr.errDate'
  if (a.marksPerQuestion === null || !(a.marksPerQuestion > 0) || a.negativeFraction === null) return 'pr.errRule'
  if (!Number.isInteger(a.totalQuestions) || a.totalQuestions < 1 || a.totalQuestions > 300) return 'pr.errTotal'
  if (a.correct < 0 || a.incorrect < 0 || a.correct + a.incorrect > a.totalQuestions) return 'pr.errCounts'
  if (a.durationMinutes !== null && (!(a.durationMinutes >= 0) || a.durationMinutes > 600)) return 'pr.errDuration'
  return null
}

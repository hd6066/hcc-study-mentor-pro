import { topicPerformance } from './scoring'
import type { QRow, TopicPerf } from './scoring'

export interface AttemptLite { id: string; correct: number | null; incorrect: number | null; tests: { topic_id: string | null } | null }

/** Topic performance from question-wise answers, plus topic tests that were entered as totals only. */
export function topicStats(questions: (QRow & { attempt_id: string })[], attempts: AttemptLite[]): TopicPerf[] {
  const m = new Map<string, { attempted: number; correct: number }>()
  for (const p of topicPerformance(questions)) m.set(p.topicId, { attempted: p.attempted, correct: Math.round((p.accuracy / 100) * p.attempted) })
  const withRows = new Set(questions.map((q) => q.attempt_id))
  for (const a of attempts) {
    const id = a.tests?.topic_id
    if (!id || withRows.has(a.id)) continue
    const e = m.get(id) ?? { attempted: 0, correct: 0 }
    e.attempted += (a.correct ?? 0) + (a.incorrect ?? 0)
    e.correct += a.correct ?? 0
    m.set(id, e)
  }
  return [...m.entries()].filter(([, e]) => e.attempted > 0).map(([topicId, e]) => ({ topicId, attempted: e.attempted, correct: e.correct, accuracy: Math.round((e.correct / e.attempted) * 10000) / 100 }))
}

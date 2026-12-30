import { describe, it, expect } from 'vitest'
import { topicStats } from './analysis'

describe('topic statistics', () => {
  it('adds topic tests entered as totals to question-wise results, without counting an attempt twice', () => {
    const q = [{ attempt_id: 'a1', q_no: 1, result: 'correct' as const, topic_id: 't1', seconds: null }, { attempt_id: 'a1', q_no: 2, result: 'incorrect' as const, topic_id: 't1', seconds: null }]
    const attempts = [
      { id: 'a1', correct: 1, incorrect: 1, tests: { topic_id: 't1' } }, // has question rows, so not added again
      { id: 'a2', correct: 8, incorrect: 2, tests: { topic_id: 't1' } },
      { id: 'a3', correct: 0, incorrect: 0, tests: { topic_id: 't2' } }, // nothing attempted
    ]
    const s = topicStats(q, attempts)
    expect(s).toEqual([{ topicId: 't1', attempted: 12, correct: 9, accuracy: 75 }])
  })
})

import { describe, it, expect } from 'vitest'
import { compare, countResults, formatFraction, parseFraction, parseQuestionCsv, scoreAttempt, secondsPerQuestion, splitByEvidence, topicPerformance } from './scoring'

describe('negative marking, set separately for each exam', () => {
  it('reads fractions the way people write them', () => {
    expect(parseFraction('1/3')).toBeCloseTo(0.3333, 4)
    expect(parseFraction('0.25')).toBe(0.25)
    expect(parseFraction('25%')).toBe(0.25)
    expect(parseFraction('0')).toBe(0)
    expect(parseFraction('')).toBeNull()
    expect(parseFraction('2')).toBeNull()
    expect(parseFraction('abc')).toBeNull()
    expect(formatFraction(1 / 3)).toBe('1/3')
    expect(formatFraction(0.25)).toBe('1/4')
  })
  it('scores a school-teacher paper: 2 marks each, one third lost per wrong answer', () => {
    const s = scoreAttempt({ correct: 60, incorrect: 30, skipped: 10, marksPerQuestion: 2, negativeFraction: 1 / 3 })
    expect(s).toMatchObject({ total: 100, attempted: 90, marks: 100, maxMarks: 200, percent: 50, accuracy: 66.67, attemptRate: 90 })
  })
  it('scores the same answers differently under another exam rule', () => {
    const a = { correct: 60, incorrect: 30, skipped: 10 }
    expect(scoreAttempt({ ...a, marksPerQuestion: 0.5, negativeFraction: 0 }).marks).toBe(30)
    expect(scoreAttempt({ ...a, marksPerQuestion: 0.5, negativeFraction: 1 / 4 }).marks).toBe(26.25) // 30 - 30 x 0.5 x 0.25
    expect(scoreAttempt({ ...a, marksPerQuestion: 4, negativeFraction: 0.25 }).marks).toBe(210)
  })
  it('can go below zero, and never invents accuracy for an empty attempt', () => {
    expect(scoreAttempt({ correct: 1, incorrect: 9, skipped: 0, marksPerQuestion: 2, negativeFraction: 1 / 3 }).marks).toBe(-4)
    const e = scoreAttempt({ correct: 0, incorrect: 0, skipped: 20, marksPerQuestion: 2, negativeFraction: 1 / 3 })
    expect(e).toMatchObject({ marks: 0, accuracy: null, attemptRate: 0 })
    expect(scoreAttempt({ correct: 0, incorrect: 0, skipped: 0, marksPerQuestion: 2, negativeFraction: 0 }).percent).toBeNull()
  })
})

describe('speed and topic performance', () => {
  it('measures seconds per attempted question', () => {
    expect(secondsPerQuestion(5400, 90)).toBe(60)
    expect(secondsPerQuestion(null, 90)).toBeNull()
    expect(secondsPerQuestion(5400, 0)).toBeNull()
  })
  it('ignores skipped questions and calls a topic weak only with enough evidence', () => {
    const rows = [
      ...Array.from({ length: 6 }, (_, i) => ({ topic_id: 'a', result: i < 2 ? 'correct' as const : 'incorrect' as const })),
      ...Array.from({ length: 3 }, () => ({ topic_id: 'b', result: 'incorrect' as const })),
      ...Array.from({ length: 5 }, () => ({ topic_id: 'c', result: 'correct' as const })),
      { topic_id: 'a', result: 'skipped' as const }, { topic_id: null, result: 'incorrect' as const },
    ]
    const perf = topicPerformance(rows)
    expect(perf.find((p) => p.topicId === 'a')).toMatchObject({ attempted: 6, correct: 2, accuracy: 33.33 })
    const s = splitByEvidence(perf)
    expect(s.weak.map((p) => p.topicId)).toEqual(['a'])
    expect(s.strong.map((p) => p.topicId)).toEqual(['c'])
    expect(s.notEnough.map((p) => p.topicId)).toEqual(['b']) // 3 wrong answers are too few to judge
  })
  it('compares two attempts', () => {
    const d = compare({ percent: 40, accuracy: 55, secondsPerQuestion: 70, marks: 80 }, { percent: 52.5, accuracy: 61, secondsPerQuestion: 62, marks: 105 })
    expect(d).toEqual({ percent: 12.5, accuracy: 6, speed: -8, marks: 25 })
    expect(compare({ percent: null, accuracy: null, secondsPerQuestion: null, marks: 0 }, { percent: 50, accuracy: 60, secondsPerQuestion: 60, marks: 10 }).percent).toBeNull()
  })
})

describe('question set import', () => {
  const find = (n: string) => (n.toLowerCase() === 'groups' ? 'topic-groups' : null)
  it('reads a pasted sheet, with or without a header', () => {
    const r = parseQuestionCsv('q_no,result,topic,seconds,my_answer,correct_answer\n1,correct,Groups,45,B,B\n2,wrong,Groups,80,A,C\n3,skip\n4\tc\tRings\t30', find)
    expect(r.errors).toEqual([])
    expect(r.rows.map((x) => x.result)).toEqual(['correct', 'incorrect', 'skipped', 'correct'])
    expect(r.rows[1]).toMatchObject({ topic_id: 'topic-groups', seconds: 80, my_answer: 'A', correct_answer: 'C' })
    expect(r.unknownTopics).toEqual(['Rings'])
    expect(countResults(r.rows)).toEqual({ correct: 2, incorrect: 1, skipped: 1 })
  })
  it('reports bad lines instead of guessing', () => {
    const r = parseQuestionCsv('1,correct\n1,wrong\nx,correct\n5,maybe', find)
    expect(r.rows).toHaveLength(1)
    expect(r.errors).toHaveLength(3)
  })
})

import { describe, it, expect } from 'vitest'
import { computeProgress, topicsOf } from './progress'
import { filterTree, sortTree } from './tree'
import type { Paper, Status, Topic } from './types'

const topic = (id: string, title: string, status: Status, position = 0): Topic => ({
  id, title, position, status, confidence: null, planned_minutes: null,
  common_key: null, notes: null, syllabus_subtopics: [],
})
const papers: Paper[] = [
  { id: 'p1', title: 'Paper I', position: 0, syllabus_units: [
    { id: 'u1', title: 'Analysis', position: 0, syllabus_topics: [
      topic('t2', 'Series', 'completed', 1), topic('t1', 'Sequences', 'not_started', 0),
      topic('t3', 'Continuity', 'mastered', 2), topic('t4', 'Limits', 'in_progress', 3),
    ] },
    { id: 'u2', title: 'Algebra', position: 1, syllabus_topics: [] },
  ] },
]

describe('progress', () => {
  it('counts completed and mastered as done', () => {
    const p = computeProgress(topicsOf(papers))
    expect(p.total).toBe(4)
    expect(p.percent).toBe(50)
    expect(p.counts.in_progress).toBe(1)
  })
  it('never invents progress for an empty syllabus', () => {
    expect(computeProgress([]).percent).toBeNull()
  })
})

describe('tree', () => {
  it('sorts by position', () => {
    expect(sortTree(papers)[0]!.syllabus_units[0]!.syllabus_topics.map((t) => t.id)).toEqual(['t1', 't2', 't3', 't4'])
  })
  it('filters by search text and status and drops empty branches', () => {
    expect(filterTree(papers, 'seq', 'all')[0]!.syllabus_units).toHaveLength(1)
    expect(topicsOf(filterTree(papers, '', 'completed')).map((t) => t.id)).toEqual(['t2'])
    expect(filterTree(papers, 'zzz', 'all')).toHaveLength(0)
  })
  it('returns everything when no filter is set', () => {
    expect(filterTree(papers, '  ', 'all')).toBe(papers)
  })
})

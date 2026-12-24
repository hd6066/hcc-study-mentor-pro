import { STATUSES } from './types'
import type { Paper, Status, Topic } from './types'

export interface Progress {
  total: number
  counts: Record<Status, number>
  /** null when there are no topics: never show 0% or 100% for an empty syllabus. */
  percent: number | null
}

export function topicsOf(papers: Paper[]): Topic[] {
  return papers.flatMap((p) => p.syllabus_units.flatMap((u) => u.syllabus_topics))
}

export function computeProgress(topics: { status: Status }[]): Progress {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>
  for (const t of topics) counts[t.status] += 1
  const total = topics.length
  const done = counts.completed + counts.mastered
  return { total, counts, percent: total === 0 ? null : Math.round((done / total) * 100) }
}

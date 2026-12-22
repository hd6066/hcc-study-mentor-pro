import type { Paper, Status, Topic } from './types'

const by = <T extends { position: number; title: string }>(a: T, b: T) =>
  a.position - b.position || a.title.localeCompare(b.title)

export function sortTree(papers: Paper[]): Paper[] {
  return [...papers].sort(by).map((p) => ({
    ...p,
    syllabus_units: [...p.syllabus_units].sort(by).map((u) => ({
      ...u,
      syllabus_topics: [...u.syllabus_topics].sort(by).map((t) => ({
        ...t,
        syllabus_subtopics: [...t.syllabus_subtopics].sort(by),
      })),
    })),
  }))
}

export function filterTree(papers: Paper[], query: string, status: Status | 'all'): Paper[] {
  const q = query.trim().toLowerCase()
  if (!q && status === 'all') return papers
  const match = (t: Topic) =>
    (status === 'all' || t.status === status) &&
    (!q || t.title.toLowerCase().includes(q) || t.syllabus_subtopics.some((s) => s.title.toLowerCase().includes(q)))
  return papers
    .map((p) => ({
      ...p,
      syllabus_units: p.syllabus_units
        .map((u) => ({ ...u, syllabus_topics: u.syllabus_topics.filter(match) }))
        .filter((u) => u.syllabus_topics.length > 0),
    }))
    .filter((p) => p.syllabus_units.length > 0)
}

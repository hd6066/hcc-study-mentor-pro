import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { loadRevision } from './api'
import type { RevisionData } from './api'
import { firstStudiedMap, topicRevision } from './schedule'
import type { RevRec } from './schedule'

export const useRevision = () => useQuery({ queryKey: ['syllabus', 'revision'], queryFn: loadRevision })

export function useRevisionView(data: RevisionData, today: Date) {
  return useMemo(() => {
    const names = new Map(data.rows.map((r) => [r.id, r]))
    const first = firstStudiedMap(data.studies)
    const byTopic = new Map<string, RevRec[]>()
    for (const r of data.records) byTopic.set(r.topic_id, [...(byTopic.get(r.topic_id) ?? []), r])
    const ids = new Set([...first.keys(), ...byTopic.keys()])
    const topics = [...ids].filter((id) => names.has(id)).map((id) =>
      topicRevision({ topicId: id, firstStudied: first.get(id) ?? null, records: byTopic.get(id) ?? [], intervals: data.settings.intervals, confidence: names.get(id)!.confidence, today }))
    return { names, byTopic, topics }
  }, [data, today])
}

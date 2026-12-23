import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getTree, listAppearances, listAreaUnits, listExams, listVersions } from './api'

export const useExams = () => useQuery({ queryKey: ['syllabus', 'exams'], queryFn: listExams })

export const useVersions = (examId?: string) =>
  useQuery({ queryKey: ['syllabus', 'versions', examId], queryFn: () => listVersions(examId!), enabled: !!examId })

export const useTree = (versionId?: string) =>
  useQuery({ queryKey: ['syllabus', 'tree', versionId], queryFn: () => getTree(versionId!), enabled: !!versionId })

export const useAppearances = (topicId: string, commonKey: string | null, areaKeys: string[], unitId: string, enabled: boolean) =>
  useQuery({
    queryKey: ['syllabus', 'appearances', topicId, commonKey, areaKeys.join(',')],
    queryFn: () => listAppearances(topicId, commonKey, areaKeys, unitId),
    enabled,
  })

export const useAreaUnits = () => useQuery({ queryKey: ['syllabus', 'areaUnits'], queryFn: listAreaUnits })

export function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['syllabus'] })
}

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getTree, listCommon, listExams, listVersions } from './api'

export const useExams = () => useQuery({ queryKey: ['syllabus', 'exams'], queryFn: listExams })

export const useVersions = (examId?: string) =>
  useQuery({ queryKey: ['syllabus', 'versions', examId], queryFn: () => listVersions(examId!), enabled: !!examId })

export const useTree = (versionId?: string) =>
  useQuery({ queryKey: ['syllabus', 'tree', versionId], queryFn: () => getTree(versionId!), enabled: !!versionId })

export const useCommon = (key: string | null, topicId: string) =>
  useQuery({ queryKey: ['syllabus', 'common', key, topicId], queryFn: () => listCommon(key!, topicId), enabled: !!key })

export function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['syllabus'] })
}

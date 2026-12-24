import { useQuery } from '@tanstack/react-query'
import { loadDashboard } from './api'

// Lives under the 'syllabus' key so syllabus edits refresh the dashboard too.
export const useDashboard = () => useQuery({ queryKey: ['syllabus', 'dashboard'], queryFn: loadDashboard })

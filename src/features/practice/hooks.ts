import { useQuery } from '@tanstack/react-query'
import { loadPractice } from './api'

export const usePractice = () => useQuery({ queryKey: ['syllabus', 'practice'], queryFn: loadPractice })

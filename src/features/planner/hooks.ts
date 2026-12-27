import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format, getDay } from 'date-fns'
import { loadPlanner } from './api'
import type { PlannerData } from './api'
import { buildInputs } from './inputs'

export const usePlanner = () => useQuery({ queryKey: ['syllabus', 'planner'], queryFn: loadPlanner })

/** Minutes per weekday, Monday to Sunday. If you have not set weekly hours, your default is used for every day. */
export const weekAvailability = (s: PlannerData['settings']): number[] => s.availability ?? Array<number>(7).fill(s.dailyMinutes)
export const minutesOn = (s: PlannerData['settings'], d: Date) => weekAvailability(s)[(getDay(d) + 6) % 7] ?? 0

export function useInputs(data: PlannerData | undefined, today: Date) {
  return useMemo(() => (data ? buildInputs({ rows: data.rows, exams: data.exams, revisions: data.revisions, studies: data.studies, intervals: data.settings.intervals, sessions: data.sessions, missed: data.missed, today }) : null), [data, today])
}

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd')

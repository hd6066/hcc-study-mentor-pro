export type Status = 'not_started' | 'in_progress' | 'completed' | 'needs_revision' | 'mastered'

export const STATUS_LABELS: Record<Status, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
  needs_revision: 'Needs revision',
  mastered: 'Mastered',
}
export const STATUSES = Object.keys(STATUS_LABELS) as Status[]

export interface Subtopic { id: string; title: string; position: number; status: Status }
export interface Topic {
  id: string; title: string; position: number; status: Status
  confidence: number | null; planned_minutes: number | null
  common_key: string | null; notes: string | null
  syllabus_subtopics: Subtopic[]
}
export interface Unit { id: string; title: string; position: number; syllabus_topics: Topic[] }
export interface Paper { id: string; title: string; position: number; syllabus_units: Unit[] }

export interface Exam { id: string; name: string; code: string }
export type Verification = 'unverified' | 'user_verified' | 'official'
export interface Version {
  id: string; exam_profile_id: string; label: string; source: string
  source_note: string | null; published_on: string | null
  verification: Verification; is_current: boolean
}

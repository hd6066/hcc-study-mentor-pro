export type Status = 'not_started' | 'in_progress' | 'completed' | 'needs_revision' | 'mastered'
export const STATUSES: Status[] = ['not_started', 'in_progress', 'completed', 'needs_revision', 'mastered']

export interface Subtopic { id: string; title: string; title_hi?: string | null; position: number; status: Status }
export interface Topic {
  id: string; title: string; title_hi?: string | null; position: number; status: Status
  confidence: number | null; planned_minutes: number | null
  common_key: string | null; notes: string | null
  syllabus_subtopics: Subtopic[]
}
export interface Unit {
  id: string; title: string; title_hi?: string | null; area_keys?: string[]; position: number
  syllabus_topics: Topic[]
}
export interface Paper { id: string; title: string; title_hi?: string | null; position: number; syllabus_units: Unit[] }

export interface Exam { id: string; name: string; name_hi?: string | null; code: string }
export type Verification = 'unverified' | 'user_verified' | 'official'
export interface Version {
  id: string; exam_profile_id: string; label: string; source: string
  source_note: string | null; published_on: string | null
  verification: Verification; is_current: boolean
}

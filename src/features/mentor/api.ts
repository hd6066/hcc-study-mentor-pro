import { getSupabase } from '../../lib/supabase'
import { loadPlanner } from '../planner/api'
import { loadPractice } from '../practice/api'
import type { Rec } from './rules'

export async function loadMentor() {
  const [planner, practice] = await Promise.all([loadPlanner(), loadPractice()])
  return { planner, practice }
}

export type RecStatus = 'accepted' | 'edited' | 'dismissed'
export interface SavedRec {
  id: string; created_at: string; title: string | null; recommendation: string; reason: string; evidence: { items?: string[] } | null
  priority: number | null; suggested_minutes: number | null; origin: 'ai' | 'rule'; status: string; expected_outcome: string | null; confidence: string | null
}

export async function saveRec(rec: Rec, status: RecStatus, editedBody?: string) {
  const { error } = await getSupabase().from('ai_recommendations').insert({
    kind: rec.id.startsWith('ai-') ? 'ai' : rec.id, title: rec.title, recommendation: (editedBody ?? rec.body).slice(0, 2000), reason: rec.reason.slice(0, 2000),
    evidence: { items: rec.evidence }, priority: rec.priority, suggested_minutes: rec.minutes && rec.minutes > 0 ? rec.minutes : null,
    origin: rec.origin, status, expected_outcome: rec.outcome, confidence: rec.confidence,
  })
  if (error) throw error
}

export async function listSaved(): Promise<SavedRec[]> {
  const { data, error } = await getSupabase().from('ai_recommendations').select('id,created_at,title,recommendation,reason,evidence,priority,suggested_minutes,origin,status,expected_outcome,confidence').order('created_at', { ascending: false }).limit(50)
  if (error) throw error
  return (data ?? []) as SavedRec[]
}

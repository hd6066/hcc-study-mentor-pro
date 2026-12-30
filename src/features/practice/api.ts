import { getSupabase } from '../../lib/supabase'
import { fetchTopicRows } from '../dashboard/api'
import type { TopicRow } from '../dashboard/aggregate'
import { pages } from '../revision/studies'
import type { QRow } from './scoring'

const db = () => getSupabase()
export type Kind = 'topic' | 'unit' | 'pyq' | 'mock'
export const KINDS: Kind[] = ['topic', 'unit', 'pyq', 'mock']

export interface ExamRule { id: string; name: string; name_hi: string | null; code: string; marks_per_question: number | null; negative_fraction: number | null }
export interface TestRow {
  id: string; title: string; kind: Kind; taken_on: string; total_marks: number | null; marks_per_question: number | null
  negative_marking: number; total_questions: number | null; topic_id: string | null; source_note: string | null; exam_profile_id: string | null
}
export interface AttemptRow { id: string; created_at: string; score: number | null; correct: number | null; incorrect: number | null; skipped: number | null; duration_seconds: number | null; tests: TestRow | null }
export interface QuestionRow extends QRow { attempt_id: string }
export interface MistakeRow {
  id: string; topic_id: string | null; attempt_id: string | null; question_note: string; my_answer: string | null; correct_answer: string | null
  reason: string | null; resolved: boolean; created_at: string; syllabus_topics: { title: string; title_hi: string | null } | null
}
export interface PracticeData { exams: ExamRule[]; attempts: AttemptRow[]; questions: QuestionRow[]; mistakes: MistakeRow[]; rows: TopicRow[] }

async function list<T>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const { data, error } = await p
  if (error) throw error
  return (data ?? []) as T[]
}
async function run(p: PromiseLike<{ error: unknown }>) {
  const { error } = await p
  if (error) throw error
}

export async function loadPractice(): Promise<PracticeData> {
  const [exams, attempts, questions, mistakes, rows] = await Promise.all([
    list<ExamRule>(db().from('exam_profiles').select('id,name,name_hi,code,marks_per_question,negative_fraction').order('created_at')),
    list<AttemptRow>(db().from('test_attempts').select('id,created_at,score,correct,incorrect,skipped,duration_seconds,tests(id,title,kind,taken_on,total_marks,marks_per_question,negative_marking,total_questions,topic_id,source_note,exam_profile_id)').order('created_at', { ascending: false }).limit(300)),
    pages<QuestionRow>((f, t) => db().from('attempt_questions').select('attempt_id,q_no,result,topic_id,seconds,my_answer,correct_answer').order('attempt_id').order('q_no').range(f, t)),
    list<MistakeRow>(db().from('mistakes').select('id,topic_id,attempt_id,question_note,my_answer,correct_answer,reason,resolved,created_at,syllabus_topics(title,title_hi)').order('created_at', { ascending: false }).limit(500)),
    fetchTopicRows(),
  ])
  return { exams, attempts, questions, mistakes, rows }
}

export interface SaveAttempt {
  examId: string; kind: Kind; title: string; takenOn: string; marksPerQuestion: number; negativeFraction: number; totalQuestions: number
  durationSeconds: number | null; topicId: string | null; sourceNote: string | null
  counts: { correct: number; incorrect: number; skipped: number }; marks: number; questions: QRow[] | null
}

export async function saveAttempt(a: SaveAttempt): Promise<void> {
  const testId = crypto.randomUUID()
  const attemptId = crypto.randomUUID()
  await run(db().from('tests').insert({
    id: testId, exam_profile_id: a.examId, kind: a.kind, title: a.title.trim(), taken_on: a.takenOn, total_marks: a.totalQuestions * a.marksPerQuestion,
    marks_per_question: a.marksPerQuestion, negative_marking: a.negativeFraction, total_questions: a.totalQuestions, topic_id: a.topicId, source_note: a.sourceNote,
  }))
  try {
    await run(db().from('test_attempts').insert({ id: attemptId, test_id: testId, score: a.marks, ...a.counts, duration_seconds: a.durationSeconds }))
    const qs = (a.questions ?? []).map((q) => ({ attempt_id: attemptId, q_no: q.q_no, topic_id: q.topic_id, result: q.result, seconds: q.seconds, my_answer: q.my_answer ?? null, correct_answer: q.correct_answer ?? null }))
    for (let i = 0; i < qs.length; i += 200) await run(db().from('attempt_questions').insert(qs.slice(i, i + 200)))
  } catch (e) {
    await db().from('tests').delete().eq('id', testId) // removes the partial record: attempt and questions go with it
    throw e
  }
}

export const deleteTest = (testId: string) => run(db().from('tests').delete().eq('id', testId))
export const addMistake = (m: { topic_id: string | null; attempt_id: string | null; question_note: string; my_answer: string | null; correct_answer: string | null; reason: string | null }) => run(db().from('mistakes').insert(m))
export const setMistakeResolved = (id: string, resolved: boolean) => run(db().from('mistakes').update({ resolved }).eq('id', id))
export const deleteMistake = (id: string) => run(db().from('mistakes').delete().eq('id', id))
export const saveExamRule = (id: string, marks: number | null, fraction: number | null) => run(db().from('exam_profiles').update({ marks_per_question: marks, negative_fraction: fraction }).eq('id', id))

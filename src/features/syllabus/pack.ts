import raw from '../../data/syllabusPack.json'

export interface PackTopic { title: string; common_key: string | null }
export interface PackUnit { title: string; title_hi: string | null; area_keys: string[]; topics: PackTopic[] }
export interface PackPaper { title: string; title_hi: string | null; units: PackUnit[] }
export interface PackExam {
  code: string; name: string; name_hi: string | null; label: string; source_note: string; papers: PackPaper[]
}

export const PACK = (raw as unknown as { exams: PackExam[] }).exams

export function packCounts(e: PackExam) {
  const units = e.papers.reduce((n, p) => n + p.units.length, 0)
  const topics = e.papers.reduce((n, p) => n + p.units.reduce((m, u) => m + u.topics.length, 0), 0)
  return { papers: e.papers.length, units, topics }
}

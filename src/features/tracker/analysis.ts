import { addDays, format, isSameDay, parseISO, startOfDay, startOfWeek, subDays } from 'date-fns'

export interface SessionDetail {
  id: string; started_at: string; ended_at: string | null; duration_seconds: number | null; break_seconds: number | null
  source: 'timer' | 'manual'; notes: string | null
  questions_solved: number | null; questions_correct: number | null; understanding: number | null
  syllabus_topics: {
    id: string; title: string; title_hi: string | null
    syllabus_units: { syllabus_papers: { title: string; title_hi: string | null; syllabus_versions: { exam_profiles: { id: string; name: string; name_hi: string | null } } } }
  } | null
}

const secs = (s: SessionDetail) => Math.max(0, s.duration_seconds ?? 0)

export function totals(rows: SessionDetail[], now: Date) {
  const sum = (from: Date) => Math.round(rows.filter((s) => parseISO(s.started_at) >= from).reduce((n, s) => n + secs(s), 0) / 60)
  const todayMinutes = Math.round(rows.filter((s) => isSameDay(parseISO(s.started_at), now)).reduce((n, s) => n + secs(s), 0) / 60)
  return { todayMinutes, last7: sum(subDays(startOfDay(now), 6)), last30: sum(subDays(startOfDay(now), 29)) }
}

export interface SubjectTime { key: string; exam: string; examHi: string | null; paper: string; paperHi: string | null; minutes: number; manualMinutes: number }

export function bySubject(rows: SessionDetail[]): SubjectTime[] {
  const map = new Map<string, SubjectTime & { s: number; m: number }>()
  for (const r of rows) {
    const t = r.syllabus_topics
    if (!t) continue
    const p = t.syllabus_units.syllabus_papers
    const ex = p.syllabus_versions.exam_profiles
    const key = `${ex.id}|${p.title}`
    const e = map.get(key) ?? { key, exam: ex.name, examHi: ex.name_hi, paper: p.title, paperHi: p.title_hi, minutes: 0, manualMinutes: 0, s: 0, m: 0 }
    if (r.source === 'manual') e.m += secs(r)
    else e.s += secs(r)
    map.set(key, e)
  }
  return [...map.values()].map((e) => ({ key: e.key, exam: e.exam, examHi: e.examHi, paper: e.paper, paperHi: e.paperHi, minutes: Math.round((e.s + e.m) / 60), manualMinutes: Math.round(e.m / 60) })).sort((a, b) => b.minutes - a.minutes)
}

export function weeklyTotals(rows: SessionDetail[], now: Date, weeks = 4) {
  const thisWeek = startOfWeek(now, { weekStartsOn: 1 })
  return Array.from({ length: weeks }, (_, i) => {
    const from = subDays(thisWeek, 7 * (weeks - 1 - i))
    const to = addDays(from, 7)
    const total = rows.filter((s) => { const d = parseISO(s.started_at); return d >= from && d < to }).reduce((n, s) => n + secs(s), 0)
    return { label: format(from, 'd MMM'), minutes: Math.round(total / 60) }
  })
}

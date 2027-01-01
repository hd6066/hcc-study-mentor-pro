import { differenceInCalendarDays, format, parseISO, startOfDay, subDays } from 'date-fns'
import type { PlannerData } from '../planner/api'
import { buildDay, buildWeek } from '../planner/engine'
import type { Reason, TaskType } from '../planner/engine'
import { minutesOn, weekAvailability } from '../planner/hooks'
import { buildInputs } from '../planner/inputs'
import { examProgress, weakTopics } from '../dashboard/aggregate'
import type { PracticeData } from '../practice/api'
import { topicStats } from '../practice/analysis'
import { scoreAttempt, secondsPerQuestion, splitByEvidence } from '../practice/scoring'
import { dueTopics, firstStudiedMap } from '../revision/schedule'

/** Everything the mentor knows. Built only from your own records; the AI gets this and nothing else (no ids, notes or contact details). */
export interface Facts {
  date: string
  exams: { name: string; nameHi: string | null; daysLeft: number | null; percent: number | null; topics: number; notStarted: number; priority: number; startedPerWeek: number | null; weeksToFinish: number | null }[]
  week: { minutes: number; prevMinutes: number; studyDays: number; sessions: number; revisions: number }
  today: { availableMinutes: number; planned: { topic: string; topicHi: string | null; type: TaskType; minutes: number; reasons: Reason[] }[] }
  weak: { topic: string; topicHi: string | null; exam: string; confidence: number | null; accuracy: number | null; attempted: number }[]
  revision: { dueNow: number; overdueMax: number; backlog: number; cap: number }
  tests: { title: string; kind: string; date: string; percent: number | null; accuracy: number | null; attemptRate: number | null; secondsPerQuestion: number | null }[]
  mistakesOpen: number
  tasks: { missed14: number; overdue: number }
  neglected: { paper: string; exam: string }[]
  weekPlan: { minutesByType: Record<TaskType, number>; minutesByExam: { exam: string; minutes: number }[] }
  hasAnyRecords: boolean
}

const REVISION_CAP = 8
const secs = (s: { duration_seconds: number | null }) => Math.max(0, s.duration_seconds ?? 0)

export function weekStudy(sessions: { started_at: string; duration_seconds: number | null }[], records: { revised_at: string }[], now: Date) {
  const d0 = startOfDay(now)
  const inRange = (iso: string, from: Date, to: Date) => { const d = parseISO(iso); return d >= from && d < to }
  const end = subDays(d0, -1), from7 = subDays(d0, 6), from14 = subDays(d0, 13)
  const cur = sessions.filter((s) => inRange(s.started_at, from7, end))
  const prev = sessions.filter((s) => inRange(s.started_at, from14, from7))
  return {
    minutes: Math.round(cur.reduce((n, s) => n + secs(s), 0) / 60), prevMinutes: Math.round(prev.reduce((n, s) => n + secs(s), 0) / 60),
    studyDays: new Set(cur.map((s) => format(parseISO(s.started_at), 'yyyy-MM-dd'))).size, sessions: cur.length,
    revisions: records.filter((r) => inRange(r.revised_at, from7, end)).length,
  }
}

/** Pace from real behaviour: new topics started per week over the last 4 weeks. Needs at least 14 days of history and 3 topics, otherwise unknown. */
export function paceOf(firstStudied: string[], firstEver: string | null, notStarted: number, now: Date) {
  if (!firstEver || differenceInCalendarDays(now, parseISO(firstEver)) < 14) return { startedPerWeek: null, weeksToFinish: null }
  const from = subDays(startOfDay(now), 27)
  const started = firstStudied.filter((d) => parseISO(d) >= from).length
  if (started < 3) return { startedPerWeek: null, weeksToFinish: null }
  const perWeek = Math.round((started / 4) * 10) / 10
  return { startedPerWeek: perWeek, weeksToFinish: notStarted === 0 ? 0 : Math.ceil(notStarted / perWeek) }
}

export function computeFacts(p: PlannerData, q: PracticeData, now: Date): Facts {
  const inputs = buildInputs({ rows: p.rows, exams: p.exams, revisions: p.revisions, studies: p.studies, intervals: p.settings.intervals, sessions: p.sessions, missed: p.missed, today: now })
  const info = inputs.examInfo(0)
  const progress = examProgress(p.rows)
  const first = firstStudiedMap(p.studies)
  const rowOf = new Map(p.rows.map((r) => [r.id, r]))
  const examOfTopic = (id: string) => rowOf.get(id)?.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles.id
  const firstEver = [...first.values()].sort()[0] ?? null

  const exams = progress.map((e) => {
    const meta = p.exams.find((x) => x.id === e.examId)
    const topicIds = p.rows.filter((r) => examOfTopic(r.id) === e.examId && r.syllabus_units.syllabus_papers.syllabus_versions.is_current)
    const notStarted = topicIds.filter((r) => r.status === 'not_started').length
    const started = topicIds.map((r) => first.get(r.id)).filter((d): d is string => !!d)
    return { name: e.name, nameHi: e.nameHi, daysLeft: info[e.examId]?.daysLeft ?? null, percent: e.progress.percent, topics: e.progress.total, notStarted, priority: meta?.priority ?? 3, ...paceOf(started, firstEver, notStarted, now) }
  })

  const plan = buildDay({ date: format(now, 'yyyy-MM-dd'), availableMinutes: minutesOn(p.settings, now), topics: inputs.topics, exams: info, blocks: p.settings.blocks })
  const week = buildWeek({ start: now, availability: weekAvailability(p.settings), topics: inputs.topics, exams: inputs.examInfo, blocks: p.settings.blocks })
  const minutesByType: Record<TaskType, number> = { new_topic: 0, revision: 0, weak_topic: 0, practice: 0 }
  const byExam = new Map<string, number>()
  for (const d of week) for (const i of d.items) {
    minutesByType[i.type] += i.minutes
    const t = inputs.topics.find((x) => x.id === i.topicId)
    const nm = t ? p.exams.find((e) => e.id === t.examId)?.name : undefined
    if (nm) byExam.set(nm, (byExam.get(nm) ?? 0) + i.minutes)
  }

  const stats = splitByEvidence(topicStats(q.questions, q.attempts))
  const accuracyOf = new Map(stats.weak.map((w) => [w.topicId, w]))
  const weakMap = new Map<string, Facts['weak'][number]>()
  for (const w of weakTopics(p.rows, 20)) weakMap.set(w.id, { topic: w.title, topicHi: w.titleHi, exam: w.exam, confidence: w.confidence, accuracy: accuracyOf.get(w.id)?.accuracy ?? null, attempted: accuracyOf.get(w.id)?.attempted ?? 0 })
  for (const w of stats.weak) {
    const r = rowOf.get(w.topicId)
    if (r && !weakMap.has(w.topicId)) weakMap.set(w.topicId, { topic: r.title, topicHi: r.title_hi, exam: r.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles.name, confidence: r.confidence, accuracy: w.accuracy, attempted: w.attempted })
  }

  const due = dueTopics({ sessions: p.studies, records: p.revisions, intervals: p.settings.intervals, today: now })
  const dueDays = [...due.due.values()]

  const from14 = subDays(startOfDay(now), 13)
  const paperMin = new Map<string, number>()
  for (const s of p.sessions) {
    if (!s.topic_id || parseISO(s.started_at) < from14) continue
    const r = rowOf.get(s.topic_id)
    if (r) { const k = `${r.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles.name}|${r.syllabus_units.syllabus_papers.title}`; paperMin.set(k, (paperMin.get(k) ?? 0) + secs(s)) }
  }
  const neglected: Facts['neglected'] = []
  if (paperMin.size > 0) {
    const seen = new Set<string>()
    for (const r of p.rows) {
      const v = r.syllabus_units.syllabus_papers.syllabus_versions
      if (!v.is_current) continue
      const k = `${v.exam_profiles.name}|${r.syllabus_units.syllabus_papers.title}`
      if (!seen.has(k) && !paperMin.has(k)) { seen.add(k); neglected.push({ paper: r.syllabus_units.syllabus_papers.title, exam: v.exam_profiles.name }) }
    }
  }

  const today = format(now, 'yyyy-MM-dd')
  const tests = q.attempts.slice(0, 5).map((a) => {
    const t = a.tests
    const counts = { correct: a.correct ?? 0, incorrect: a.incorrect ?? 0, skipped: a.skipped ?? 0 }
    const s = t?.marks_per_question ? scoreAttempt({ ...counts, marksPerQuestion: t.marks_per_question, negativeFraction: t.negative_marking }) : null
    return { title: t?.title ?? '', kind: t?.kind ?? '', date: t?.taken_on ?? '', percent: s?.percent ?? null, accuracy: s?.accuracy ?? null, attemptRate: s?.attemptRate ?? null, secondsPerQuestion: secondsPerQuestion(a.duration_seconds, counts.correct + counts.incorrect) }
  })

  return {
    date: today, exams, week: weekStudy(p.sessions, p.revisions, now),
    today: { availableMinutes: plan.availableMinutes, planned: plan.items.map((i) => { const r = rowOf.get(i.topicId); return { topic: r?.title ?? '', topicHi: r?.title_hi ?? null, type: i.type, minutes: i.minutes, reasons: i.reasons } }) },
    weak: [...weakMap.values()].sort((a, b) => (a.confidence ?? 3) - (b.confidence ?? 3)).slice(0, 6),
    revision: { dueNow: due.due.size, overdueMax: dueDays.length ? Math.max(...dueDays) : 0, backlog: Math.max(0, due.due.size - REVISION_CAP), cap: REVISION_CAP },
    tests, mistakesOpen: q.mistakes.filter((m) => !m.resolved).length,
    tasks: { missed14: p.tasks.filter((k) => k.status === 'missed').length, overdue: p.tasks.filter((k) => k.status === 'pending' && k.planned_for < today).length },
    neglected: neglected.slice(0, 3),
    weekPlan: { minutesByType, minutesByExam: [...byExam.entries()].map(([exam, minutes]) => ({ exam, minutes })).sort((a, b) => b.minutes - a.minutes) },
    hasAnyRecords: p.studies.length > 0 || p.revisions.length > 0 || q.attempts.length > 0,
  }
}

/** What leaves the phone for the AI: the facts above, trimmed. Topic titles and numbers only. */
export const toSnapshot = (f: Facts): Record<string, unknown> => ({
  ...f,
  today: { availableMinutes: f.today.availableMinutes, planned: f.today.planned.slice(0, 8).map((x) => ({ topic: x.topic, type: x.type, minutes: x.minutes, reasons: x.reasons.map((r) => r.k) })) },
  weak: f.weak.map(({ topicHi: _h, ...w }) => w),
  exams: f.exams.map(({ nameHi: _h, ...e }) => e),
})

export type Result = 'correct' | 'incorrect' | 'skipped'
export interface QRow { q_no: number; result: Result; topic_id: string | null; seconds: number | null; my_answer?: string | null; correct_answer?: string | null }

const r2 = (n: number) => Math.round(n * 100) / 100

/** "1/3", "0.25", "0" or "25%" become a fraction of the marks lost per wrong answer. Empty text means not set. */
export function parseFraction(text: string): number | null {
  const s = text.trim()
  if (s === '') return null
  const frac = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(s)
  const pct = /^(\d+(?:\.\d+)?)\s*%$/.exec(s)
  const v = frac ? Number(frac[1]) / Number(frac[2]) : pct ? Number(pct[1]) / 100 : Number(s)
  return Number.isFinite(v) && v >= 0 && v <= 1 ? v : null
}
export function formatFraction(f: number | null): string {
  if (f === null) return ''
  for (const d of [2, 3, 4, 5]) if (Math.abs(f - 1 / d) < 1e-6) return `1/${d}`
  return f === 0 ? '0' : String(Math.round(f * 10000) / 10000)
}

export interface Scored { total: number; attempted: number; marks: number; maxMarks: number; percent: number | null; accuracy: number | null; attemptRate: number | null }

/** Marks = correct x marks - wrong x marks x penalty. Accuracy counts attempted questions only; skipped ones cost nothing. */
export function scoreAttempt(a: { correct: number; incorrect: number; skipped: number; marksPerQuestion: number; negativeFraction: number }): Scored {
  const total = a.correct + a.incorrect + a.skipped
  const attempted = a.correct + a.incorrect
  const marks = r2(a.correct * a.marksPerQuestion - a.incorrect * a.marksPerQuestion * a.negativeFraction)
  const maxMarks = r2(total * a.marksPerQuestion)
  return {
    total, attempted, marks, maxMarks,
    percent: maxMarks > 0 ? r2((marks / maxMarks) * 100) : null,
    accuracy: attempted > 0 ? r2((a.correct / attempted) * 100) : null,
    attemptRate: total > 0 ? r2((attempted / total) * 100) : null,
  }
}

export const secondsPerQuestion = (durationSeconds: number | null, attempted: number) => (durationSeconds && attempted > 0 ? Math.round(durationSeconds / attempted) : null)

export const countResults = (rows: { result: Result }[]) => ({
  correct: rows.filter((r) => r.result === 'correct').length, incorrect: rows.filter((r) => r.result === 'incorrect').length, skipped: rows.filter((r) => r.result === 'skipped').length,
})

export interface TopicPerf { topicId: string; attempted: number; correct: number; accuracy: number }
export function topicPerformance(rows: { topic_id: string | null; result: Result }[]): TopicPerf[] {
  const m = new Map<string, { attempted: number; correct: number }>()
  for (const r of rows) {
    if (!r.topic_id || r.result === 'skipped') continue
    const e = m.get(r.topic_id) ?? { attempted: 0, correct: 0 }
    e.attempted += 1
    if (r.result === 'correct') e.correct += 1
    m.set(r.topic_id, e)
  }
  return [...m.entries()].map(([topicId, e]) => ({ topicId, ...e, accuracy: r2((e.correct / e.attempted) * 100) }))
}

/** A topic is called weak only with enough attempted questions behind it. Small samples are shown separately, never as a verdict. */
export function splitByEvidence(perf: TopicPerf[], minAttempted = 5, weakBelow = 60) {
  return {
    weak: perf.filter((p) => p.attempted >= minAttempted && p.accuracy < weakBelow).sort((a, b) => a.accuracy - b.accuracy),
    strong: perf.filter((p) => p.attempted >= minAttempted && p.accuracy >= 80).sort((a, b) => b.accuracy - a.accuracy),
    notEnough: perf.filter((p) => p.attempted < minAttempted),
  }
}

export interface Summary { percent: number | null; accuracy: number | null; secondsPerQuestion: number | null; marks: number }
export const compare = (a: Summary, b: Summary) => ({
  percent: a.percent !== null && b.percent !== null ? r2(b.percent - a.percent) : null,
  accuracy: a.accuracy !== null && b.accuracy !== null ? r2(b.accuracy - a.accuracy) : null,
  speed: a.secondsPerQuestion !== null && b.secondsPerQuestion !== null ? b.secondsPerQuestion - a.secondsPerQuestion : null, // negative = faster
  marks: r2(b.marks - a.marks),
})

const RESULT_WORDS: Record<string, Result> = {
  correct: 'correct', c: 'correct', right: 'correct', '1': 'correct', '✓': 'correct', sahi: 'correct',
  incorrect: 'incorrect', wrong: 'incorrect', w: 'incorrect', i: 'incorrect', '0': 'incorrect', '✗': 'incorrect', galat: 'incorrect',
  skipped: 'skipped', s: 'skipped', skip: 'skipped', blank: 'skipped', unattempted: 'skipped', '-': 'skipped',
}

/** Question set pasted from a sheet: q_no, result, topic, seconds, my_answer, correct_answer (comma or tab separated). */
export function parseQuestionCsv(text: string, findTopic: (name: string) => string | null): { rows: QRow[]; errors: string[]; unknownTopics: string[] } {
  const rows: QRow[] = []
  const errors: string[] = []
  const unknown = new Set<string>()
  const seen = new Set<number>()
  text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const c = line.split(/\t|,/).map((x) => x.trim())
    if (i === 0 && !/^\d+$/.test(c[0] ?? '')) return // header row
    const n = Number(c[0])
    const result = RESULT_WORDS[(c[1] ?? '').toLowerCase()]
    if (!Number.isInteger(n) || n < 1 || n > 300) return void errors.push(`${i + 1}: q_no`)
    if (!result) return void errors.push(`${i + 1}: result`)
    if (seen.has(n)) return void errors.push(`${i + 1}: duplicate q_no ${n}`)
    seen.add(n)
    const topic = c[2] ? findTopic(c[2]) : null
    if (c[2] && !topic) unknown.add(c[2])
    const secs = c[3] ? Number(c[3]) : null
    rows.push({ q_no: n, result, topic_id: topic, seconds: secs !== null && Number.isFinite(secs) && secs >= 0 ? Math.round(secs) : null, my_answer: c[4] || null, correct_answer: c[5] || null })
  })
  return { rows: rows.sort((a, b) => a.q_no - b.q_no), errors, unknownTopics: [...unknown] }
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { TopicPicker } from '../tracker/TopicPicker'
import type { PickedTopic } from '../tracker/TopicPicker'
import { KINDS, saveAttempt } from './api'
import type { Kind, PracticeData } from './api'
import { RULES_FROM_PDF } from './rules'
import { countResults, formatFraction, parseFraction, parseQuestionCsv, scoreAttempt } from './scoring'
import type { QRow, Result } from './scoring'
import { validateAttempt } from './validate'

const NEXT: Record<Result, Result> = { skipped: 'correct', correct: 'incorrect', incorrect: 'skipped' }
const COLOR: Record<Result, string> = { skipped: 'border border-border bg-surface', correct: 'bg-success text-bg', incorrect: 'bg-danger text-bg' }
const blank = (n: number): QRow[] => Array.from({ length: n }, (_, i) => ({ q_no: i + 1, result: 'skipped', topic_id: null, seconds: null }))

export function RecordForm({ data }: { data: PracticeData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const today = format(new Date(), 'yyyy-MM-dd')
  const [examId, setExamId] = useState(data.exams[0]?.id ?? '')
  const [kind, setKind] = useState<Kind>('mock')
  const [title, setTitle] = useState('')
  const [takenOn, setTakenOn] = useState(today)
  const [source, setSource] = useState('')
  const [marks, setMarks] = useState('')
  const [neg, setNeg] = useState('')
  const [total, setTotal] = useState('100')
  const [minutes, setMinutes] = useState('')
  const [mode, setMode] = useState<'summary' | 'questions'>('summary')
  const [correct, setCorrect] = useState('')
  const [incorrect, setIncorrect] = useState('')
  const [qs, setQs] = useState<QRow[]>(blank(100))
  const [topic, setTopic] = useState<PickedTopic | null>(null)
  const [range, setRange] = useState({ from: '', to: '' })
  const [rangeTopic, setRangeTopic] = useState<PickedTopic | null>(null)
  const [csv, setCsv] = useState('')
  const [csvInfo, setCsvInfo] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const onTopic = useCallback((p: PickedTopic | null) => setTopic(p), [])
  const onRangeTopic = useCallback((p: PickedTopic | null) => setRangeTopic(p), [])

  const exam = data.exams.find((e) => e.id === examId)
  useEffect(() => { setMarks(exam?.marks_per_question?.toString() ?? ''); setNeg(formatFraction(exam?.negative_fraction ?? null)) }, [exam?.id, exam?.marks_per_question, exam?.negative_fraction])
  const n = Math.round(Number(total))
  useEffect(() => { if (n >= 1 && n <= 300) setQs((q) => (q.length === n ? q : n > q.length ? [...q, ...blank(n).slice(q.length)] : q.slice(0, n))) }, [n])

  const topicIds = useMemo(() => new Map(data.rows.filter((r) => r.syllabus_units.syllabus_papers.syllabus_versions.is_current).map((r) => [r.title.toLowerCase(), r.id])), [data.rows])
  const counts = mode === 'questions' ? countResults(qs) : { correct: Number(correct) || 0, incorrect: Number(incorrect) || 0, skipped: Math.max(0, n - (Number(correct) || 0) - (Number(incorrect) || 0)) }
  const m = marks.trim() === '' ? null : Number(marks)
  const f = parseFraction(neg)
  const score = m && m > 0 && f !== null && n >= 1 ? scoreAttempt({ ...counts, marksPerQuestion: m, negativeFraction: f }) : null

  function applyCsv() {
    const r = parseQuestionCsv(csv, (name) => topicIds.get(name.toLowerCase()) ?? null)
    const size = Math.max(n >= 1 ? n : 0, ...r.rows.map((x) => x.q_no))
    const next = blank(size)
    for (const row of r.rows) next[row.q_no - 1] = row
    setQs(next); setTotal(String(size)); setMode('questions')
    setCsvInfo([r.errors.length ? t('pr.csvErrors', { n: r.errors.length }) : '', r.unknownTopics.length ? t('pr.csvUnknown', { t: r.unknownTopics.join(', ') }) : ''].filter(Boolean).join(' · ') || null)
  }
  function applyRange() {
    const a = Number(range.from), b = Number(range.to)
    if (!rangeTopic || !(a >= 1) || !(b >= a)) return
    setQs((q) => q.map((x) => (x.q_no >= a && x.q_no <= b ? { ...x, topic_id: rangeTopic.id } : x)))
  }

  async function save() {
    const bad = validateAttempt({ title, takenOn, marksPerQuestion: m, negativeFraction: f, totalQuestions: n, correct: counts.correct, incorrect: counts.incorrect, durationMinutes: minutes.trim() === '' ? null : Number(minutes) }, today)
    if (bad) return setMsg({ ok: false, text: t(bad) })
    if (kind === 'topic' && !topic) return setMsg({ ok: false, text: t('tr.errTopic') })
    setBusy(true)
    try {
      await saveAttempt({ examId, kind, title, takenOn, marksPerQuestion: m!, negativeFraction: f!, totalQuestions: n, durationSeconds: minutes.trim() === '' ? null : Math.round(Number(minutes) * 60), topicId: kind === 'topic' ? topic!.id : null, sourceNote: source.trim() || null, counts, marks: score!.marks, questions: mode === 'questions' ? qs : null })
      await refresh()
      setMsg({ ok: true, text: `${t('pr.saved')} ${score!.marks} / ${score!.maxMarks}` })
      setTitle('')
    } catch (e) { setMsg({ ok: false, text: friendlyError(e) }) } finally { setBusy(false) }
  }
  if (data.exams.length === 0) return <Card><p className="text-sm text-muted">{t('dash.noSyllabusDesc')}</p></Card>
  const pdf = exam ? RULES_FROM_PDF[exam.code] : undefined
  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        <select className={field} aria-label={t('syl.exam')} value={examId} onChange={(e) => setExamId(e.target.value)}>
          {data.exams.map((e) => <option key={e.id} value={e.id}>{pick(lang, e.name, e.name_hi)}</option>)}
        </select>
        <div className="flex flex-wrap gap-1" role="group">
          {KINDS.map((k) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-10 rounded-xl px-3 text-sm ${kind === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`pr.kind.${k}`)}</button>)}
        </div>
        {kind === 'topic' && <TopicPicker onChange={onTopic} />}
        <input className={field} placeholder={t('pr.titlePh')} aria-label={t('pr.title')} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted">{t('tr.date')}<input className={field} type="date" value={takenOn} onChange={(e) => setTakenOn(e.target.value)} /></label>
          <label className="text-xs text-muted">{t('pr.minutes')}<input className={field} type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
        </div>
        <input className={field} placeholder={t('pr.source')} aria-label={t('pr.source')} value={source} onChange={(e) => setSource(e.target.value)} />
        <p className="text-xs text-muted">{t('pr.sourceNote')}</p>
      </Card>

      <Card className="space-y-2">
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-muted">{t('pr.marksPer')}<input className={field} inputMode="decimal" value={marks} onChange={(e) => setMarks(e.target.value)} /></label>
          <label className="text-xs text-muted">{t('pr.negativeShort')}<input className={field} placeholder="1/3" value={neg} onChange={(e) => setNeg(e.target.value)} /></label>
          <label className="text-xs text-muted">{t('pr.total')}<input className={field} type="number" min={1} max={300} value={total} onChange={(e) => setTotal(e.target.value)} /></label>
        </div>
        {(m === null || f === null) && <p className="text-xs text-warning">{t('pr.ruleMissing')}{pdf?.note === 'noAmount' ? ` ${t('pr.pdfNoAmount')}` : ''}</p>}
        <div className="flex gap-1" role="group">
          {(['summary', 'questions'] as const).map((k) => <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)} className={`min-h-10 flex-1 rounded-xl text-sm ${mode === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`pr.mode.${k}`)}</button>)}
        </div>
        {mode === 'summary' ? (
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs text-muted">{t('pr.correct')}<input className={field} type="number" min={0} value={correct} onChange={(e) => setCorrect(e.target.value)} /></label>
            <label className="text-xs text-muted">{t('pr.incorrect')}<input className={field} type="number" min={0} value={incorrect} onChange={(e) => setIncorrect(e.target.value)} /></label>
            <div className="text-xs text-muted">{t('pr.skipped')}<p className="flex min-h-11 items-center text-sm text-text">{counts.skipped}</p></div>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted">{t('pr.tapHint')}</p>
            <div className="grid grid-cols-10 gap-1">
              {qs.map((q) => <button key={q.q_no} aria-label={`${q.q_no}: ${q.result}`} onClick={() => setQs((a) => a.map((x) => (x.q_no === q.q_no ? { ...x, result: NEXT[x.result] } : x)))} className={`min-h-9 rounded-md text-[11px] ${COLOR[q.result]}`}>{q.q_no}</button>)}
            </div>
            <p className="text-xs">{t('pr.correct')} {counts.correct} · {t('pr.incorrect')} {counts.incorrect} · {t('pr.skipped')} {counts.skipped}</p>
            <details className="rounded-xl border border-border p-2"><summary className="min-h-9 cursor-pointer text-sm">{t('pr.rangeTopic')}</summary>
              <div className="space-y-2 pt-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-muted">{t('pr.from')}<input className={field} type="number" min={1} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
                  <label className="text-xs text-muted">{t('pr.to')}<input className={field} type="number" min={1} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
                </div>
                <TopicPicker onChange={onRangeTopic} />
                <Button variant="ghost" onClick={applyRange}>{t('pr.apply')}</Button>
              </div></details>
          </>
        )}
        <details className="rounded-xl border border-border p-2"><summary className="min-h-9 cursor-pointer text-sm">{t('pr.csv')}</summary>
          <div className="space-y-2 pt-2">
            <p className="text-xs text-muted">{t('pr.csvHelp')}</p>
            <textarea className={`${field} py-2 font-mono text-xs`} rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} />
            <Button variant="ghost" onClick={applyCsv}>{t('pr.csvApply')}</Button>
            {csvInfo && <p role="status" className="text-xs text-warning">{csvInfo}</p>}
          </div></details>
        {score && <p className="text-sm font-medium">{t('pr.preview', { m: score.marks, max: score.maxMarks, p: score.percent ?? '—', a: score.accuracy ?? '—', r: score.attemptRate ?? '—' })}</p>}
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</p>}
        <Button className="w-full" disabled={busy} onClick={() => void save()}>{t('pr.save')}</Button>
      </Card>
    </div>
  )
}

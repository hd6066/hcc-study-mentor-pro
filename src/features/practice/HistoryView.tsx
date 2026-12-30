import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { deleteTest } from './api'
import type { AttemptRow, PracticeData } from './api'
import { MistakeForm } from './MistakesView'
import { compare, scoreAttempt, secondsPerQuestion } from './scoring'
import type { Summary } from './scoring'

export function summarize(a: AttemptRow) {
  const t = a.tests
  const counts = { correct: a.correct ?? 0, incorrect: a.incorrect ?? 0, skipped: a.skipped ?? 0 }
  const s = t?.marks_per_question ? scoreAttempt({ ...counts, marksPerQuestion: t.marks_per_question, negativeFraction: t.negative_marking }) : null
  const sum: Summary = { percent: s?.percent ?? null, accuracy: s?.accuracy ?? null, secondsPerQuestion: secondsPerQuestion(a.duration_seconds, counts.correct + counts.incorrect), marks: a.score ?? s?.marks ?? 0 }
  return { ...sum, maxMarks: s?.maxMarks ?? t?.total_marks ?? null }
}

function Compare({ data }: { data: PracticeData }) {
  const t = useT()
  const list = data.attempts
  const [a, setA] = useState(list[1]?.id ?? list[0]?.id ?? '')
  const [b, setB] = useState(list[0]?.id ?? '')
  const A = list.find((x) => x.id === a), B = list.find((x) => x.id === b)
  const d = A && B ? compare(summarize(A), summarize(B)) : null
  const sign = (n: number | null, unit = '') => (n === null ? '—' : `${n > 0 ? '+' : ''}${n}${unit}`)
  const label = (x: AttemptRow) => `${x.tests?.title ?? '—'} · ${x.tests ? format(parseISO(x.tests.taken_on), 'd MMM') : ''}`
  return (
    <Card className="space-y-2">
      <h2 className="text-sm font-semibold">{t('pr.compare')}</h2>
      <select className={field} aria-label={t('pr.compareA')} value={a} onChange={(e) => setA(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}</select>
      <select className={field} aria-label={t('pr.compareB')} value={b} onChange={(e) => setB(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}</select>
      {d && (
        <ul className="space-y-1 text-sm">
          <li>{t('pr.dPercent', { d: sign(d.percent) })}</li>
          <li>{t('pr.dAcc', { d: sign(d.accuracy) })}</li>
          <li>{t('pr.dSpeed', { d: sign(d.speed), w: d.speed === null || d.speed === 0 ? '' : d.speed < 0 ? t('pr.faster') : t('pr.slower') })}</li>
          <li>{t('pr.dMarks', { d: sign(d.marks) })}</li>
        </ul>
      )}
    </Card>
  )
}

export function HistoryView({ data }: { data: PracticeData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const [open, setOpen] = useState<string | null>(null)
  const [mistake, setMistake] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const names = useMemo(() => new Map(data.rows.map((r) => [r.id, r])), [data.rows])
  if (data.attempts.length === 0) return <Card><p className="text-sm text-muted">{t('pr.none')}</p></Card>
  return (
    <div className="space-y-3">
      {data.attempts.length > 1 && <Compare data={data} />}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      {data.attempts.map((a) => {
        const s = summarize(a)
        const wrong = data.questions.filter((q) => q.attempt_id === a.id && q.result === 'incorrect')
        return (
          <Card key={a.id} className="space-y-1">
            <button className="w-full text-left" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>
              <p className="text-sm font-semibold">{a.tests?.title ?? '—'}</p>
              <p className="text-xs text-muted">{a.tests ? `${t(`pr.kind.${a.tests.kind}`)} · ${format(parseISO(a.tests.taken_on), 'd MMM yyyy')}` : ''}</p>
              <p className="text-xs">{s.maxMarks !== null ? t('pr.marks', { m: s.marks, max: s.maxMarks }) : s.marks}{s.percent !== null ? ` (${s.percent}%)` : ''}{s.accuracy !== null ? ` · ${t('pr.acc', { a: s.accuracy })}` : ''}{s.secondsPerQuestion !== null ? ` · ${t('pr.speed', { s: s.secondsPerQuestion })}` : ''}</p>
            </button>
            {open === a.id && (
              <div className="space-y-2 pt-2">
                {a.tests?.source_note && <p className="text-xs text-muted">{a.tests.source_note}</p>}
                <p className="text-xs">{t('pr.correct')} {a.correct ?? 0} · {t('pr.incorrect')} {a.incorrect ?? 0} · {t('pr.skipped')} {a.skipped ?? 0}</p>
                {wrong.length > 0 && <p className="text-xs font-medium">{t('pr.incorrectList')}</p>}
                {wrong.map((q) => (
                  <div key={q.q_no} className="rounded-lg border border-border p-2">
                    <p className="text-xs">Q{q.q_no}{q.topic_id && names.get(q.topic_id) ? ` · ${pick(lang, names.get(q.topic_id)!.title, names.get(q.topic_id)!.title_hi)}` : ''}</p>
                    {mistake === `${a.id}-${q.q_no}` ? <MistakeForm init={{ topicId: q.topic_id, attemptId: a.id, note: `Q${q.q_no}`, mine: q.my_answer ?? '', right: q.correct_answer ?? '' }} onDone={() => setMistake(null)} />
                      : <Button variant="ghost" onClick={() => setMistake(`${a.id}-${q.q_no}`)}>{t('pr.addMistake')}</Button>}
                  </div>
                ))}
                {a.tests && (confirm === a.tests.id
                  ? <div className="flex gap-2"><Button variant="ghost" className="text-danger" onClick={() => { setErr(null); void deleteTest(a.tests!.id).then(() => { setConfirm(null); return refresh() }).catch((e) => setErr(friendlyError(e))) }}>{t('common.delete')}</Button><Button variant="ghost" onClick={() => setConfirm(null)}>{t('common.keep')}</Button></div>
                  : <Button variant="ghost" onClick={() => setConfirm(a.tests!.id)}>{t('pr.deleteTest')}</Button>)}
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )
}

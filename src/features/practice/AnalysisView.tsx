import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { SimpleLineChart } from '../../components/charts/charts'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { field } from '../syllabus/components'
import type { PracticeData } from './api'
import { topicStats } from './analysis'
import { summarize } from './HistoryView'
import { splitByEvidence } from './scoring'

export function AnalysisView({ data }: { data: PracticeData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const examIds = [...new Set(data.attempts.map((a) => a.tests?.exam_profile_id).filter((x): x is string => !!x))]
  const [examId, setExamId] = useState(examIds[0] ?? '')
  const view = useMemo(() => {
    const attempts = data.attempts.filter((a) => a.tests?.exam_profile_id === examId).sort((a, b) => (a.tests!.taken_on + a.created_at).localeCompare(b.tests!.taken_on + b.created_at))
    const ids = new Set(attempts.map((a) => a.id))
    const sums = attempts.map((a) => ({ a, s: summarize(a) }))
    const acc = sums.map((x) => x.s.accuracy).filter((x): x is number => x !== null)
    const spd = sums.map((x) => x.s.secondsPerQuestion).filter((x): x is number => x !== null)
    const stats = splitByEvidence(topicStats(data.questions.filter((q) => ids.has(q.attempt_id)), attempts))
    const open = new Map<string, number>()
    for (const m of data.mistakes) if (!m.resolved && m.topic_id) open.set(m.topic_id, (open.get(m.topic_id) ?? 0) + 1)
    return {
      sums, stats, open,
      trend: sums.filter((x) => x.s.percent !== null).map((x) => ({ label: format(parseISO(x.a.tests!.taken_on), 'd MMM'), value: Math.max(0, x.s.percent!) })),
      avgAcc: acc.length ? Math.round(acc.reduce((p, c) => p + c, 0) / acc.length) : null,
      avgSpeed: spd.length ? Math.round(spd.reduce((p, c) => p + c, 0) / spd.length) : null,
    }
  }, [data, examId])
  const names = useMemo(() => new Map(data.rows.map((r) => [r.id, r])), [data.rows])
  if (examIds.length === 0) return <Card><p className="text-sm text-muted">{t('pr.noAnalysis')}</p></Card>
  const line = (p: { topicId: string; attempted: number; correct: number; accuracy: number }) => {
    const r = names.get(p.topicId)
    return (
      <li key={p.topicId} className="text-sm">{r ? pick(lang, r.title, r.title_hi) : p.topicId}
        <span className="block text-xs text-muted">{p.accuracy}% · {t('pr.attemptedLine', { c: p.correct, a: p.attempted, m: view.open.get(p.topicId) ?? 0 })}</span></li>
    )
  }
  return (
    <div className="space-y-3">
      <select className={field} aria-label={t('syl.exam')} value={examId} onChange={(e) => setExamId(e.target.value)}>
        {examIds.map((id) => { const e = data.exams.find((x) => x.id === id); return <option key={id} value={id}>{e ? pick(lang, e.name, e.name_hi) : id}</option> })}
      </select>
      <Card className="space-y-2">
        <h2 className="text-sm font-semibold text-muted">{t('pr.trend')}</h2>
        {view.trend.length < 2 ? <p className="text-sm text-muted">{t('pr.trendFew')}</p> : <SimpleLineChart label={t('pr.trend')} data={view.trend} />}
        <p className="text-xs text-muted">{view.avgAcc !== null ? t('pr.avgAcc', { a: view.avgAcc, n: view.sums.length }) : ''}{view.avgSpeed !== null ? ` · ${t('pr.avgSpeed', { s: view.avgSpeed })}` : ''}</p>
      </Card>
      <Card className="space-y-1"><h2 className="text-sm font-semibold">{t('pr.weak')}</h2>
        {view.stats.weak.length === 0 ? <p className="text-xs text-muted">{t('rv.none')}</p> : <ul className="space-y-1">{view.stats.weak.map(line)}</ul>}</Card>
      <Card className="space-y-1"><h2 className="text-sm font-semibold">{t('pr.strong')}</h2>
        {view.stats.strong.length === 0 ? <p className="text-xs text-muted">{t('rv.none')}</p> : <ul className="space-y-1">{view.stats.strong.map(line)}</ul>}</Card>
      {view.stats.notEnough.length > 0 && <Card className="space-y-1"><h2 className="text-sm font-semibold">{t('pr.few')}</h2><ul className="space-y-1">{view.stats.notEnough.map(line)}</ul></Card>}
    </div>
  )
}

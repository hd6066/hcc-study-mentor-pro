import { useState } from 'react'
import { addDays, format } from 'date-fns'
import { Button } from '../../components/common/Button'
import { useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import type { TopicRow } from '../dashboard/aggregate'
import { recordRevision } from './api'
import { planAfter } from './schedule'
import type { RevRec } from './schedule'

export function RecordForm({ row, records, intervals, onDone }: { row: TopicRow; records: RevRec[]; intervals: number[]; onDone: () => void }) {
  const t = useT()
  const refresh = useRefresh()
  const [minutes, setMinutes] = useState('20')
  const [recall, setRecall] = useState<number | null>(null)
  const [total, setTotal] = useState('')
  const [correct, setCorrect] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.floor(Number(v))))
  const q = { total: num(total), correct: num(correct) }
  const planned = recall ? planAfter(records, { recall, ...q }, new Date(), intervals, row.confidence) : null

  async function save() {
    const m = Math.round(Number(minutes))
    if (!(m >= 1 && m <= 240)) return setErr(t('rv.errDuration'))
    if (!recall || !planned) return setErr(t('rv.errRecall'))
    if (q.total !== null && q.correct !== null && q.correct > q.total) return setErr(t('tr.badCounts'))
    setBusy(true)
    try {
      await recordRevision({ topicId: row.id, planned, revisionNo: records.length + 1, durationSeconds: m * 60, recall, questionsTotal: q.total, questionsCorrect: q.correct, currentStatus: row.status })
      await refresh()
      onDone()
    } catch (e) {
      setErr(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-2 pt-2">
      <label className="block text-xs text-muted">{t('rv.duration')}
        <input className={field} type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </label>
      <p className="text-xs text-muted">{t('rv.recall')}</p>
      <div className="grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} aria-pressed={recall === n} onClick={() => setRecall(n)} className={`min-h-12 rounded-xl text-xs ${recall === n ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>
            <span className="block text-base font-bold">{n}</span>{t(`rv.recall.${n}` as 'rv.recall.1')}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">{t('rv.quiz')}<input className={field} type="number" min={0} value={total} onChange={(e) => setTotal(e.target.value)} /></label>
        <label className="text-xs text-muted">{t('rv.quizCorrect')}<input className={field} type="number" min={0} value={correct} onChange={(e) => setCorrect(e.target.value)} /></label>
      </div>
      {planned && <p className="text-xs">{t('rv.preview', { d: planned.intervalDays, date: format(addDays(new Date(), planned.intervalDays), 'd MMM') })}</p>}
      <p className="text-xs text-muted">{t('rv.confidenceNote')}</p>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => void save()}>{t('rv.save')}</Button>
        <Button variant="ghost" onClick={onDone}>{t('common.cancel')}</Button>
      </div>
    </div>
  )
}

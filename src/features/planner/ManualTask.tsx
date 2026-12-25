import { useCallback, useState } from 'react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { TopicPicker } from '../tracker/TopicPicker'
import type { PickedTopic } from '../tracker/TopicPicker'
import { addTask } from './api'

export function ManualTask({ defaultDate }: { defaultDate: string }) {
  const t = useT()
  const refresh = useRefresh()
  const [topic, setTopic] = useState<PickedTopic | null>(null)
  const [date, setDate] = useState(defaultDate)
  const [minutes, setMinutes] = useState('30')
  const [err, setErr] = useState<string | null>(null)
  const onTopic = useCallback((p: PickedTopic | null) => setTopic(p), [])
  async function add() {
    const m = Math.round(Number(minutes))
    if (!topic) return setErr(t('tr.errTopic'))
    if (!(m >= 15 && m <= 240)) return setErr(t('pl.errMinutes'))
    try {
      await addTask({ topic_id: topic.id, task_type: 'new_topic', planned_for: date, planned_minutes: m, reason: null, origin: 'manual', time_block: null, reschedule_count: 0 })
      setErr(null)
      await refresh()
    } catch (e) { setErr(friendlyError(e)) }
  }
  return (
    <Card className="space-y-2">
      <h2 className="text-sm font-semibold">{t('pl.addYours')}</h2>
      <TopicPicker onChange={onTopic} />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">{t('tr.date')}<input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="text-xs text-muted">{t('tr.duration')}<input className={field} type="number" min={15} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
      </div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <Button variant="ghost" onClick={() => void add()}>{t('pl.addTask')}</Button>
    </Card>
  )
}

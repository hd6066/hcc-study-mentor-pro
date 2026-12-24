import { useCallback, useState } from 'react'
import { format, subMinutes } from 'date-fns'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { useT } from '../../i18n/store'
import { field } from '../syllabus/components'
import { manualPayload } from './session'
import { TopicPicker } from './TopicPicker'
import type { PickedTopic } from './TopicPicker'
import { useTracker } from './store'

export function ManualForm() {
  const t = useT()
  const addManual = useTracker((s) => s.addManual)
  const [topic, setTopic] = useState<PickedTopic | null>(null)
  const [start, setStart] = useState(() => format(subMinutes(new Date(), 60), "yyyy-MM-dd'T'HH:mm"))
  const [minutes, setMinutes] = useState('30')
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const onTopic = useCallback((p: PickedTopic | null) => setTopic(p), [])

  async function save() {
    const r = manualPayload({ topicId: topic?.id ?? '', start: new Date(start), minutes: Number(minutes), notes }, new Date())
    if ('error' in r) return setMsg({ ok: false, text: t(r.error) })
    setBusy(true)
    const res = await addManual(r.payload)
    setBusy(false)
    setNotes('')
    setMsg({ ok: res === 'saved', text: res === 'saved' ? t('tr.saved') : t('tr.queued') })
  }
  return (
    <Card className="space-y-3">
      <p className="text-xs text-muted">{t('tr.manualNote')}</p>
      <TopicPicker onChange={onTopic} />
      <label className="block text-xs text-muted">{t('tr.startAt')}
        <input className={field} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <label className="block text-xs text-muted">{t('tr.duration')}
        <input className={field} type="number" min={1} max={720} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </label>
      <label className="block text-xs text-muted">{t('tr.notes')}
        <textarea className={`${field} py-2`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</p>}
      <Button className="w-full" disabled={busy} onClick={() => void save()}>{t('tr.addManual')}</Button>
    </Card>
  )
}

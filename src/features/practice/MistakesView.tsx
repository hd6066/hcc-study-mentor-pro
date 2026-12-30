import { useCallback, useState } from 'react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { TopicPicker } from '../tracker/TopicPicker'
import type { PickedTopic } from '../tracker/TopicPicker'
import { addMistake, deleteMistake, setMistakeResolved } from './api'
import type { PracticeData } from './api'

export const REASONS = ['concept', 'calculation', 'silly', 'guess', 'time', 'forgot'] as const

export interface MistakeInit { topicId: string | null; attemptId: string | null; note: string; mine: string; right: string }

export function MistakeForm({ init, onDone }: { init: MistakeInit; onDone: () => void }) {
  const t = useT()
  const refresh = useRefresh()
  const [topic, setTopic] = useState<PickedTopic | null>(null)
  const [note, setNote] = useState(init.note)
  const [mine, setMine] = useState(init.mine)
  const [right, setRight] = useState(init.right)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const onTopic = useCallback((p: PickedTopic | null) => setTopic(p), [])
  async function save() {
    if (!note.trim()) return setErr(t('pr.errNote'))
    try {
      await addMistake({ topic_id: init.topicId ?? topic?.id ?? null, attempt_id: init.attemptId, question_note: note.trim(), my_answer: mine.trim() || null, correct_answer: right.trim() || null, reason: reason || null })
      await refresh()
      onDone()
    } catch (e) { setErr(friendlyError(e)) }
  }
  return (
    <div className="space-y-2 pt-2">
      {!init.topicId && <TopicPicker onChange={onTopic} />}
      <label className="block text-xs text-muted">{t('pr.mNote')}<textarea className={`${field} py-2`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">{t('pr.mMine')}<input className={field} value={mine} onChange={(e) => setMine(e.target.value)} /></label>
        <label className="text-xs text-muted">{t('pr.mRight')}<input className={field} value={right} onChange={(e) => setRight(e.target.value)} /></label>
      </div>
      <label className="block text-xs text-muted">{t('pr.mReason')}
        <select className={field} value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">—</option>
          {REASONS.map((r) => <option key={r} value={r}>{t(`pr.reason.${r}`)}</option>)}
        </select>
      </label>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="flex gap-2"><Button onClick={() => void save()}>{t('common.save')}</Button><Button variant="ghost" onClick={onDone}>{t('common.cancel')}</Button></div>
    </div>
  )
}

export function MistakesView({ data }: { data: PracticeData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const [filter, setFilter] = useState<'open' | 'solved' | 'all'>('open')
  const [adding, setAdding] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const list = data.mistakes.filter((m) => filter === 'all' || (filter === 'open' ? !m.resolved : m.resolved))
  const act = async (fn: () => Promise<void>) => { setErr(null); try { await fn(); await refresh() } catch (e) { setErr(friendlyError(e)) } }
  return (
    <div className="space-y-3">
      <div className="flex gap-1">
        {(['open', 'solved', 'all'] as const).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`min-h-10 flex-1 rounded-xl text-sm ${filter === f ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`pr.m.${f}`)}</button>
        ))}
      </div>
      {adding ? <Card><MistakeForm init={{ topicId: null, attemptId: null, note: '', mine: '', right: '' }} onDone={() => setAdding(false)} /></Card> : <Button variant="ghost" onClick={() => setAdding(true)}>{t('pr.mAdd')}</Button>}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      {list.length === 0 && <Card><p className="text-sm text-muted">{t('pr.mEmpty')}</p></Card>}
      {list.map((m) => (
        <Card key={m.id} className="space-y-1">
          <p className="text-sm font-medium">{m.question_note}</p>
          <p className="text-xs text-muted">{m.syllabus_topics ? pick(lang, m.syllabus_topics.title, m.syllabus_topics.title_hi) : '—'}{m.reason ? ` · ${t(`pr.reason.${m.reason}` as 'pr.reason.concept')}` : ''}</p>
          {(m.my_answer || m.correct_answer) && <p className="text-xs">{t('pr.mMine')}: {m.my_answer ?? '—'} · {t('pr.mRight')}: {m.correct_answer ?? '—'}</p>}
          <div className="flex gap-2 pt-1">
            <Button variant="ghost" onClick={() => void act(() => setMistakeResolved(m.id, !m.resolved))}>{m.resolved ? t('pr.mReopen') : t('pr.mSolve')}</Button>
            {confirm === m.id
              ? <><Button variant="ghost" className="text-danger" onClick={() => void act(() => deleteMistake(m.id))}>{t('common.delete')}</Button><Button variant="ghost" onClick={() => setConfirm(null)}>{t('common.keep')}</Button></>
              : <Button variant="ghost" onClick={() => setConfirm(m.id)}>{t('common.delete')}</Button>}
          </div>
        </Card>
      ))}
    </div>
  )
}

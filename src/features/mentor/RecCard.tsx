import { useState } from 'react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { saveRec } from './api'
import type { RecStatus } from './api'
import type { Rec } from './rules'

export function RecCard({ rec }: { rec: Rec }) {
  const t = useT()
  const [state, setState] = useState<'idle' | 'editing' | 'done' | 'hidden'>('idle')
  const [text, setText] = useState(rec.body)
  const [err, setErr] = useState<string | null>(null)
  async function act(status: RecStatus, edited?: string) {
    setErr(null)
    try { await saveRec(rec, status, edited); setState(status === 'dismissed' ? 'hidden' : 'done') } catch (e) { setErr(friendlyError(e)) }
  }
  if (state === 'hidden') return null
  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className={`rounded-full px-2 py-0.5 font-semibold ${rec.origin === 'ai' ? 'bg-primary text-primary-fg' : 'bg-surface-2'}`}>{rec.origin === 'ai' ? t('mn.ai') : t('mn.rule')}</span>
        <span className="text-muted">{t('mn.priority', { p: rec.priority })}{rec.minutes ? ` · ${t('dash.minutes', { m: rec.minutes })}` : ''} · {t(`mn.conf.${rec.confidence}`)}</span>
      </div>
      <h3 className="text-sm font-semibold">{rec.title}</h3>
      {state === 'editing'
        ? <textarea className={`${field} py-2`} rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        : <p className="text-sm">{state === 'done' && text !== rec.body ? text : rec.body}</p>}
      <p className="text-xs text-muted"><span className="font-medium">{t('mn.why')}:</span> {rec.reason}</p>
      {rec.evidence.length > 0 && (
        <div><p className="text-xs font-medium text-muted">{t('mn.evidence')}</p>
          <ul className="list-inside list-disc text-xs text-muted">{rec.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul></div>
      )}
      <p className="text-xs text-muted"><span className="font-medium">{t('mn.expected')}:</span> {rec.outcome}</p>
      {rec.uncertainty && <p className="text-xs text-warning">{rec.uncertainty}</p>}
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
      {state === 'done' ? <p role="status" className="text-xs text-success">{t('mn.savedOk')}</p>
        : state === 'editing' ? <div className="flex gap-2"><Button onClick={() => void act('edited', text.trim() || rec.body)}>{t('common.save')}</Button><Button variant="ghost" onClick={() => { setState('idle'); setText(rec.body) }}>{t('common.cancel')}</Button></div>
        : <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={() => void act('accepted')}>{t('mn.accept')}</Button><Button variant="ghost" onClick={() => setState('editing')}>{t('mn.edit')}</Button><Button variant="ghost" onClick={() => void act('dismissed')}>{t('mn.dismiss')}</Button></div>}
    </Card>
  )
}

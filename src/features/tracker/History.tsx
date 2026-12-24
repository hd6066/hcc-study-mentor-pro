import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { subDays } from 'date-fns'
import { Trash2 } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { Skeleton } from '../../components/common/Skeleton'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { useRefresh } from '../syllabus/hooks'
import { deleteSession, listSessions } from './api'

export function History() {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const q = useQuery({ queryKey: ['syllabus', 'sessions', 'history'], queryFn: () => listSessions(subDays(new Date(), 60).toISOString(), 100) })
  const [confirm, setConfirm] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  if (q.isLoading) return <Skeleton className="h-40 w-full" />
  if (q.error) return <p role="alert" className="text-danger">{friendlyError(q.error)}</p>
  const rows = q.data ?? []
  if (rows.length === 0) return <Card><p className="text-sm text-muted">{t('tr.noHistory')}</p></Card>
  const when = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return (
    <Card className="divide-y divide-border">
      {err && <p role="alert" className="pb-2 text-xs text-danger">{err}</p>}
      {rows.map((s) => (
        <div key={s.id} className="flex items-start gap-2 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{s.syllabus_topics ? pick(lang, s.syllabus_topics.title, s.syllabus_topics.title_hi) : '—'}</p>
            <p className="text-xs text-muted">
              {when.format(new Date(s.started_at))} · {t('dash.minutes', { m: Math.round((s.duration_seconds ?? 0) / 60) })}
              {(s.break_seconds ?? 0) > 0 ? ` · ${t('tr.breaks', { m: Math.round((s.break_seconds ?? 0) / 60) })}` : ''} · {s.source === 'manual' ? t('dash.manual') : t('tr.timer')}
              {s.questions_solved !== null ? ` · ${s.questions_correct ?? '?'}/${s.questions_solved}` : ''}
            </p>
            {s.notes && <p className="text-xs">{s.notes}</p>}
          </div>
          {confirm === s.id ? (
            <>
              <Button variant="ghost" className="text-danger" onClick={() => void deleteSession(s.id).then(() => { setConfirm(null); return refresh() }).catch((e) => setErr(friendlyError(e)))}>{t('common.delete')}</Button>
              <Button variant="ghost" onClick={() => setConfirm(null)}>{t('common.keep')}</Button>
            </>
          ) : (
            <button className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2" aria-label={t('common.delete')} onClick={() => setConfirm(s.id)}><Trash2 size={15} /></button>
          )}
        </div>
      ))}
    </Card>
  )
}

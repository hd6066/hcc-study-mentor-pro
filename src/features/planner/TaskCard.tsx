import { useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { deleteTask, setTaskStatus, updateTask } from './api'
import type { TaskRow } from './api'
import { renderReason } from './reasons'

export function TaskCard({ task, recordedMinutes, past }: { task: TaskRow; recordedMinutes: number; past: boolean }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const [err, setErr] = useState<string | null>(null)
  const pending = task.status === 'pending'
  const canDone = recordedMinutes >= task.planned_minutes * 0.5
  const act = async (fn: () => Promise<void>) => {
    setErr(null)
    try { await fn(); await refresh() } catch (e) { setErr(friendlyError(e)) }
  }
  const name = task.syllabus_topics ? pick(lang, task.syllabus_topics.title, task.syllabus_topics.title_hi) : '—'
  return (
    <div className={`space-y-2 rounded-xl border border-border p-3 ${task.status === 'missed' ? 'opacity-70' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">{name}</p>
          <p className="text-xs text-muted">
            {task.task_type !== 'other' ? t(`pl.type.${task.task_type}`) : ''}{task.origin === 'manual' ? ` · ${t('dash.manual')}` : ''}{task.time_block ? ` · ${t(`pl.block.${task.time_block}`)}` : ''}
          </p>
        </div>
        <p className="shrink-0 text-sm font-semibold">{t('dash.minutes', { m: task.planned_minutes })}</p>
      </div>
      {task.reason && <p className="text-xs text-muted">{t('pl.why')}: {renderReason(task.reason, t)}</p>}
      {task.status !== 'pending' && <p className="text-xs font-medium">{t(`pl.status.${task.status}`)}</p>}
      {pending && (
        <>
          <p className="text-xs text-muted">{t('pl.recorded', { r: Math.round(recordedMinutes), p: task.planned_minutes })}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" disabled={!canDone} onClick={() => void act(() => setTaskStatus(task.id, 'done'))}>{t('pl.done')}</Button>
            {past && <Button variant="ghost" onClick={() => void act(() => setTaskStatus(task.id, 'missed'))}>{t('pl.missed')}</Button>}
            <button aria-label="-15" className="grid size-9 place-items-center rounded-lg border border-border" onClick={() => void act(() => updateTask(task.id, { planned_minutes: Math.max(15, task.planned_minutes - 15) }))}><Minus size={14} /></button>
            <button aria-label="+15" className="grid size-9 place-items-center rounded-lg border border-border" onClick={() => void act(() => updateTask(task.id, { planned_minutes: Math.min(240, task.planned_minutes + 15) }))}><Plus size={14} /></button>
            <input aria-label={t('pl.moveTo')} type="date" className={`${field} max-w-40`} value={task.planned_for} onChange={(e) => e.target.value && void act(() => updateTask(task.id, { planned_for: e.target.value }))} />
            <button aria-label={t('common.delete')} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2" onClick={() => void act(() => deleteTask(task.id))}><Trash2 size={15} /></button>
          </div>
          {!canDone && <p className="text-xs text-muted">{t('pl.doneHint')}</p>}
        </>
      )}
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
    </div>
  )
}

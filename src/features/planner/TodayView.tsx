import { useMemo, useState } from 'react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { useRefresh } from '../syllabus/hooks'
import { markMissed, savePlan } from './api'
import type { PlannerData } from './api'
import { buildDay, paceCheck } from './engine'
import { dayKey, minutesOn, useInputs, weekAvailability } from './hooks'
import { PlanItems, toNewTasks } from './PlanView'
import { TaskCard } from './TaskCard'
import { ManualTask } from './ManualTask'

export function TodayView({ data }: { data: PlannerData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const today = useMemo(() => new Date(), [])
  const todayStr = dayKey(today)
  const inputs = useInputs(data, today)!
  const [replan, setReplan] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const names = useMemo(() => new Map(data.rows.map((r) => [r.id, r])), [data.rows])

  const tasksToday = data.tasks.filter((k) => k.planned_for === todayStr)
  const pendingPlanner = tasksToday.filter((k) => k.status === 'pending' && k.origin === 'planner')
  const kept = tasksToday.filter((k) => !(k.status === 'pending' && k.origin === 'planner'))
  const overdue = data.tasks.filter((k) => k.status === 'pending' && k.planned_for < todayStr)
  const avail = minutesOn(data.settings, today)
  const keptMinutes = kept.filter((k) => k.status !== 'missed').reduce((n, k) => n + k.planned_minutes, 0)
  const exclude = new Set(kept.map((k) => k.topic_id).filter((x): x is string => !!x))
  const preview = useMemo(
    () => buildDay({ date: todayStr, availableMinutes: Math.max(0, avail - keptMinutes), topics: inputs.topics, exams: inputs.examInfo(0), blocks: data.settings.blocks, exclude }),
    [inputs, avail, keptMinutes, data.settings.blocks, todayStr, kept.length],
  )
  const recorded = (topicId: string | null, date: string) =>
    data.sessions.filter((s) => s.topic_id === topicId && dayKey(new Date(s.started_at)) === date).reduce((n, s) => n + Math.max(0, s.duration_seconds ?? 0), 0) / 60
  const avg = weekAvailability(data.settings).reduce((a, b) => a + b, 0) / 7
  const exName = (id: string) => { const e = data.exams.find((x) => x.id === id); return e ? pick(lang, e.name, e.name_hi) : '' }
  const tight = paceCheck(Object.values(inputs.examInfo(0)), avg).filter((p) => !p.fits)
  const undated = data.exams.filter((e) => !e.exam_date).length

  async function act(fn: () => Promise<void>) {
    setErr(null)
    try { await fn(); setReplan(false); await refresh() } catch (e) { setErr(friendlyError(e)) }
  }
  const showPreview = pendingPlanner.length === 0 || replan

  return (
    <div className="space-y-3">
      <p className="text-sm">{t('pl.available', { m: avail })}</p>
      {data.settings.availability === null && <p className="text-xs text-warning">{t('pl.defaultAvail', { m: data.settings.dailyMinutes })}</p>}
      {undated > 0 && <p className="text-xs text-warning">{t('pl.noDates')}</p>}
      {tight.map((p) => <p key={p.examId} role="status" className="text-xs text-warning">{t('pl.pace', { e: exName(p.examId), r: p.requiredPerDay, d: p.daysLeft, a: p.availablePerDay })}</p>)}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}

      {overdue.length > 0 && (
        <Card className="space-y-2">
          <h2 className="text-sm font-semibold">{t('pl.overdue')} ({overdue.length})</h2>
          <p className="text-xs text-muted">{t('pl.overdueNote')}</p>
          {overdue.map((k) => <TaskCard key={k.id} task={k} recordedMinutes={recorded(k.topic_id, k.planned_for)} past />)}
          <Button onClick={() => void act(() => markMissed(overdue.map((k) => k.id)))}>{t('pl.reschedule')}</Button>
        </Card>
      )}

      {tasksToday.length > 0 && (
        <Card className="space-y-2">
          <h2 className="text-sm font-semibold">{t('pl.planned')}</h2>
          {tasksToday.map((k) => <TaskCard key={k.id} task={k} recordedMinutes={recorded(k.topic_id, k.planned_for)} past />)}
          {pendingPlanner.length > 0 && !replan && <Button variant="ghost" onClick={() => setReplan(true)}>{t('pl.replan')}</Button>}
        </Card>
      )}

      {showPreview && (
        <Card className="space-y-2">
          <h2 className="text-sm font-semibold">{t('pl.suggested')}</h2>
          <PlanItems plan={preview} names={names} />
          {preview.items.length > 0 && <Button onClick={() => void act(() => savePlan(toNewTasks(preview, inputs.topics), [todayStr]))}>{t('pl.save')}</Button>}
        </Card>
      )}
      <ManualTask defaultDate={todayStr} />
    </div>
  )
}

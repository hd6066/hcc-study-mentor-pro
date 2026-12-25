import { useMemo, useState } from 'react'
import { addDays } from 'date-fns'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { useRefresh } from '../syllabus/hooks'
import { savePlan } from './api'
import type { PlannerData } from './api'
import { buildWeek } from './engine'
import { dayKey, useInputs, weekAvailability } from './hooks'
import { PlanItems, toNewTasks } from './PlanView'

export function WeekView({ data }: { data: PlannerData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const today = useMemo(() => new Date(), [])
  const inputs = useInputs(data, today)!
  const names = useMemo(() => new Map(data.rows.map((r) => [r.id, r])), [data.rows])
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const week = useMemo(() => {
    const dates = new Set(Array.from({ length: 7 }, (_, i) => dayKey(addDays(today, i))))
    const keep = data.tasks.filter((k) => dates.has(k.planned_for) && !(k.status === 'pending' && k.origin === 'planner'))
    const exclude = new Set(keep.map((k) => k.topic_id).filter((x): x is string => !!x))
    return buildWeek({ start: today, availability: weekAvailability(data.settings), topics: inputs.topics, exams: inputs.examInfo, blocks: data.settings.blocks, exclude })
  }, [data, inputs, today])
  const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

  async function save() {
    setErr(null)
    try {
      await savePlan(week.flatMap((d) => toNewTasks(d, inputs.topics)), week.map((d) => d.date))
      setOk(true)
      await refresh()
    } catch (e) { setErr(friendlyError(e)) }
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">{t('pl.weekNote')}</p>
      {week.map((d) => (
        <Card key={d.date}>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-medium">
              <span>{fmt.format(new Date(d.date + 'T00:00:00'))}</span>
              <span className="text-xs text-muted">{t('dash.minutes', { m: d.items.reduce((n, i) => n + i.minutes, 0) })} / {t('dash.minutes', { m: d.availableMinutes })}</span>
            </summary>
            <div className="pt-2"><PlanItems plan={d} names={names} /></div>
          </details>
        </Card>
      ))}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      {ok && <p role="status" className="text-sm text-success">{t('pl.savedOk')}</p>}
      <Button className="w-full" onClick={() => void save()}>{t('pl.saveWeek')}</Button>
    </div>
  )
}

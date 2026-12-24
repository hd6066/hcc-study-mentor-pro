import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { subDays } from 'date-fns'
import { SimpleBarChart } from '../../components/charts/charts'
import { Card } from '../../components/common/Card'
import { Skeleton } from '../../components/common/Skeleton'
import { pick, useI18n, useT } from '../../i18n/store'
import { weeklyMinutes } from '../dashboard/aggregate'
import { friendlyError } from '../syllabus/api'
import { bySubject, totals, weeklyTotals } from './analysis'
import { listSessions } from './api'

export function Analysis() {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const q = useQuery({ queryKey: ['syllabus', 'sessions', 'analysis'], queryFn: () => listSessions(subDays(new Date(), 35).toISOString(), 1000) })
  const view = useMemo(() => {
    if (!q.data) return null
    const now = new Date()
    return { totals: totals(q.data, now), week: weeklyMinutes(q.data, now), weeks: weeklyTotals(q.data, now), subjects: bySubject(q.data.filter((s) => new Date(s.started_at) >= subDays(now, 30))) }
  }, [q.data])
  if (q.isLoading) return <Skeleton className="h-48 w-full" />
  if (q.error) return <p role="alert" className="text-danger">{friendlyError(q.error)}</p>
  if (!view || (q.data ?? []).length === 0) return <Card><p className="text-sm text-muted">{t('tr.noAnalysis')}</p></Card>
  const day = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short' })
  const stat = (label: string, m: number) => (
    <div className="flex-1 rounded-xl bg-surface-2 p-3 text-center"><p className="text-xs text-muted">{label}</p><p className="text-lg font-bold">{t('dash.minutes', { m })}</p></div>
  )
  return (
    <div className="space-y-3">
      <div className="flex gap-2">{stat(t('tr.today'), view.totals.todayMinutes)}{stat(t('tr.last7'), view.totals.last7)}{stat(t('tr.last30'), view.totals.last30)}</div>
      <Card className="space-y-2"><h2 className="text-sm font-semibold text-muted">{t('tr.last7')}</h2>
        <SimpleBarChart label={t('tr.last7')} data={view.week.map((w) => ({ label: day.format(w.date), value: w.minutes }))} /></Card>
      <Card className="space-y-2"><h2 className="text-sm font-semibold text-muted">{t('tr.weeks')}</h2>
        <SimpleBarChart label={t('tr.weeks')} data={view.weeks.map((w) => ({ label: w.label, value: w.minutes }))} /></Card>
      <Card className="space-y-2">
        <h2 className="text-sm font-semibold text-muted">{t('tr.bySubject')}</h2>
        <ul className="space-y-1">
          {view.subjects.map((s) => (
            <li key={s.key} className="flex justify-between gap-2 text-sm">
              <span>{pick(lang, s.paper, s.paperHi)}<span className="block text-xs text-muted">{pick(lang, s.exam, s.examHi)}</span></span>
              <span className="shrink-0 font-medium">{t('dash.minutes', { m: s.minutes })}{s.manualMinutes > 0 ? <span className="block text-xs font-normal text-muted">{t('dash.manual')} {s.manualMinutes}</span> : null}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

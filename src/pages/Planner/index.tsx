import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { Skeleton } from '../../components/common/Skeleton'
import { useT } from '../../i18n/store'
import { friendlyError } from '../../features/syllabus/api'
import { usePlanner } from '../../features/planner/hooks'
import { SettingsView } from '../../features/planner/SettingsView'
import { TodayView } from '../../features/planner/TodayView'
import { WeekView } from '../../features/planner/WeekView'

type Tab = 'today' | 'week' | 'settings'

export default function Planner() {
  const t = useT()
  const q = usePlanner()
  const [tab, setTab] = useState<Tab>('today')
  const tabs: Tab[] = ['today', 'week', 'settings']
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.planner')}</h1>
      <div className="flex gap-1" role="tablist">
        {tabs.map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-11 flex-1 rounded-xl text-sm font-medium ${tab === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`pl.tab.${k}`)}</button>
        ))}
      </div>
      {q.isLoading && <Skeleton className="h-48 w-full" />}
      {q.error && <p role="alert" className="text-danger">{friendlyError(q.error)}</p>}
      {q.data && q.data.rows.length === 0 && <Card><EmptyState icon={CalendarDays} title={t('dash.noSyllabus')} description={t('pl.needSyllabus')} /></Card>}
      {q.data && q.data.rows.length > 0 && (tab === 'today' ? <TodayView data={q.data} /> : tab === 'week' ? <WeekView data={q.data} /> : <SettingsView data={q.data} />)}
      {q.data && q.data.rows.length === 0 && tab === 'settings' && <SettingsView data={q.data} />}
    </div>
  )
}

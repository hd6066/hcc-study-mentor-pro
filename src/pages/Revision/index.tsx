import { useState } from 'react'
import { Skeleton } from '../../components/common/Skeleton'
import { useT } from '../../i18n/store'
import { friendlyError } from '../../features/syllabus/api'
import { useRevision } from '../../features/revision/hooks'
import { HistoryView, QueueView, ReportView, ScheduleView, SettingsView } from '../../features/revision/Views'

type Tab = 'queue' | 'schedule' | 'history' | 'report' | 'settings'

export default function Revision() {
  const t = useT()
  const q = useRevision()
  const [tab, setTab] = useState<Tab>('queue')
  const tabs: Tab[] = ['queue', 'schedule', 'history', 'report', 'settings']
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.revision')}</h1>
      <div className="flex gap-1 overflow-x-auto" role="tablist">
        {tabs.map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-11 shrink-0 rounded-xl px-3 text-sm font-medium ${tab === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`rv.tab.${k}`)}</button>
        ))}
      </div>
      {q.isLoading && <Skeleton className="h-48 w-full" />}
      {q.error && <p role="alert" className="text-danger">{friendlyError(q.error)}</p>}
      {q.data && (tab === 'queue' ? <QueueView data={q.data} /> : tab === 'schedule' ? <ScheduleView data={q.data} /> : tab === 'history' ? <HistoryView data={q.data} /> : tab === 'report' ? <ReportView data={q.data} /> : <SettingsView data={q.data} />)}
    </div>
  )
}

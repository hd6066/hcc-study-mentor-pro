import { useEffect, useState } from 'react'
import { Button } from '../../components/common/Button'
import { useT } from '../../i18n/store'
import { useRefresh } from '../../features/syllabus/hooks'
import { Analysis } from '../../features/tracker/Analysis'
import { History } from '../../features/tracker/History'
import { ManualForm } from '../../features/tracker/ManualForm'
import { ActivePanel, StartPanel } from '../../features/tracker/TimerPanel'
import { useTracker } from '../../features/tracker/store'

type Tab = 'timer' | 'manual' | 'history' | 'analysis'

export default function Tracker() {
  const t = useT()
  const refresh = useRefresh()
  const { active, pending, pendingError, savedTick, flush, flushing } = useTracker()
  const [tab, setTab] = useState<Tab>('timer')
  useEffect(() => { if (savedTick > 0) void refresh() }, [savedTick, refresh])
  const tabs: Tab[] = ['timer', 'manual', 'history', 'analysis']
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.tracker')}</h1>
      {pending > 0 && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-warning p-3 text-sm">
          <span>{t('tr.waiting', { n: pending })}{pendingError ? ` (${pendingError})` : ''}</span>
          <Button variant="ghost" disabled={flushing} onClick={() => void flush()}>{t('tr.retry')}</Button>
        </div>
      )}
      <div className="flex gap-1" role="tablist">
        {tabs.map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-11 flex-1 rounded-xl px-1 text-xs font-medium sm:text-sm ${tab === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>
            {t(`tr.tab.${k}`)}
          </button>
        ))}
      </div>
      {tab === 'timer' && (active ? <ActivePanel /> : <><ActivePanel /><StartPanel /></>)}
      {tab === 'manual' && <ManualForm />}
      {tab === 'history' && <History />}
      {tab === 'analysis' && <Analysis />}
    </div>
  )
}

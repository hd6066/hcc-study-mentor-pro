import { useState } from 'react'
import { Skeleton } from '../../components/common/Skeleton'
import { useT } from '../../i18n/store'
import { friendlyError } from '../../features/syllabus/api'
import { AnalysisView } from '../../features/practice/AnalysisView'
import { HistoryView } from '../../features/practice/HistoryView'
import { usePractice } from '../../features/practice/hooks'
import { MistakesView } from '../../features/practice/MistakesView'
import { RecordForm } from '../../features/practice/RecordForm'
import { ScoringView } from '../../features/practice/ScoringView'

type Tab = 'record' | 'history' | 'analysis' | 'mistakes' | 'scoring'

export default function Practice() {
  const t = useT()
  const q = usePractice()
  const [tab, setTab] = useState<Tab>('record')
  const tabs: Tab[] = ['record', 'history', 'analysis', 'mistakes', 'scoring']
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.tests')}</h1>
      <div className="flex gap-1 overflow-x-auto" role="tablist">
        {tabs.map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-11 shrink-0 rounded-xl px-3 text-sm font-medium ${tab === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`pr.tab.${k}`)}</button>
        ))}
      </div>
      {q.isLoading && <Skeleton className="h-48 w-full" />}
      {q.error && <p role="alert" className="text-danger">{friendlyError(q.error)}</p>}
      {q.data && (tab === 'record' ? <RecordForm data={q.data} /> : tab === 'history' ? <HistoryView data={q.data} /> : tab === 'analysis' ? <AnalysisView data={q.data} /> : tab === 'mistakes' ? <MistakesView data={q.data} /> : <ScoringView data={q.data} />)}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '../../components/common/Card'
import { Skeleton } from '../../components/common/Skeleton'
import { useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../../features/syllabus/api'
import { listSaved, loadMentor } from '../../features/mentor/api'
import { AiPanel } from '../../features/mentor/AiPanel'
import { computeFacts, toSnapshot } from '../../features/mentor/facts'
import { RecCard } from '../../features/mentor/RecCard'
import { ruleRecs } from '../../features/mentor/rules'
import type { Tab } from '../../features/mentor/rules'

type View = Tab | 'ask' | 'saved'

function Saved() {
  const t = useT()
  const q = useQuery({ queryKey: ['syllabus', 'mentorSaved'], queryFn: listSaved })
  if (q.isLoading) return <Skeleton className="h-24 w-full" />
  if (q.error) return <p role="alert" className="text-danger">{friendlyError(q.error)}</p>
  if (!q.data || q.data.length === 0) return <Card><p className="text-sm text-muted">{t('mn.savedEmpty')}</p></Card>
  return <>{q.data.map((s) => (
    <Card key={s.id} className="space-y-1">
      <p className="text-[11px] font-semibold text-muted">{s.origin === 'ai' ? t('mn.ai') : t('mn.rule')} · {s.status}</p>
      <p className="text-sm font-semibold">{s.title ?? ''}</p><p className="text-sm">{s.recommendation}</p><p className="text-xs text-muted">{s.reason}</p>
    </Card>
  ))}</>
}

export default function Mentor() {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const q = useQuery({ queryKey: ['syllabus', 'mentor'], queryFn: loadMentor })
  const [view, setView] = useState<View>('today')
  const facts = useMemo(() => (q.data ? computeFacts(q.data.planner, q.data.practice, new Date()) : null), [q.data])
  const recs = useMemo(() => (facts ? ruleRecs(facts, t, lang) : []), [facts, t, lang])
  const snapshot = useMemo(() => (facts ? toSnapshot(facts) : {}), [facts])
  const views: View[] = ['today', 'week', 'ask', 'saved']
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.mentor')}</h1>
      <p className="text-xs text-muted">{t('mn.disclaimer')}</p>
      <div className="flex gap-1" role="tablist">
        {views.map((k) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`min-h-11 flex-1 rounded-xl text-sm font-medium ${view === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`mn.tab.${k}`)}</button>)}
      </div>
      {q.isLoading && <><p className="text-sm text-muted">{t('mn.loading')}</p><Skeleton className="h-40 w-full" /></>}
      {q.error && <p role="alert" className="text-danger">{friendlyError(q.error)}</p>}
      {facts && (view === 'today' || view === 'week') && (
        <>
          {recs.filter((r) => r.tab === view).map((r) => <RecCard key={r.id} rec={r} />)}
          <AiPanel kinds={view === 'today' ? ['daily'] : ['weekly', 'report', 'strategy']} tab={view} snapshot={snapshot} />
        </>
      )}
      {facts && view === 'ask' && <AiPanel kinds={['ask']} tab="today" snapshot={snapshot} ask />}
      {view === 'saved' && <Saved />}
    </div>
  )
}

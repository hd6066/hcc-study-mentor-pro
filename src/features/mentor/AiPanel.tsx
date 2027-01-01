import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { useI18n, useT } from '../../i18n/store'
import { field } from '../syllabus/components'
import { AiError, askAi } from './ai'
import type { AiKind, AiResult } from './ai'
import { RecCard } from './RecCard'
import type { Rec, Tab } from './rules'

const LABEL = { daily: 'mn.askAi', weekly: 'mn.askAi', strategy: 'mn.strategyAi', report: 'mn.report', ask: 'mn.askBtn' } as const

export function AiPanel({ kinds, tab, snapshot, ask = false }: { kinds: AiKind[]; tab: Tab; snapshot: Record<string, unknown>; ask?: boolean }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<AiError['code'] | null>(null)
  const [res, setRes] = useState<{ data: AiResult; cached: boolean } | null>(null)
  const [usage, setUsage] = useState<{ requests: number; limit: number } | null>(null)
  const [question, setQuestion] = useState('')
  const [n, setN] = useState(0)

  async function run(kind: AiKind) {
    if (kind === 'ask' && !question.trim()) return
    setBusy(true); setErr(null)
    try {
      const r = await askAi({ kind, lang, question: kind === 'ask' ? question.trim() : undefined, snapshot })
      setRes({ data: r.data, cached: r.cached }); setUsage(r.usage); setN((x) => x + 1)
    } catch (e) { setRes(null); setErr(e instanceof AiError ? e.code : 'server_error') } finally { setBusy(false) }
  }
  const recs: Rec[] = res ? res.data.recommendations.map((r, i) => ({
    id: `ai-${n}-${i}`, tab, origin: 'ai', title: r.title, body: r.recommendation, reason: r.reason, evidence: r.evidence, priority: r.priority,
    minutes: r.suggestedMinutes && r.suggestedMinutes > 0 ? r.suggestedMinutes : null, outcome: r.expectedOutcome, confidence: r.confidence, uncertainty: r.uncertainty ?? null,
  })) : []
  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        {ask && (
          <>
            <div className="flex flex-wrap gap-1">{(['mn.q1', 'mn.q2', 'mn.q3', 'mn.q4'] as const).map((k) => <button key={k} className="min-h-9 rounded-xl border border-border bg-surface px-2 text-xs" onClick={() => setQuestion(t(k))}>{t(k)}</button>)}</div>
            <textarea className={`${field} py-2`} rows={2} maxLength={500} placeholder={t('mn.askPlaceholder')} aria-label={t('mn.askPlaceholder')} value={question} onChange={(e) => setQuestion(e.target.value)} />
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => <Button key={k} variant={ask ? 'primary' : 'ghost'} disabled={busy} onClick={() => void run(k)}><Sparkles size={15} aria-hidden className="mr-2" />{busy ? t('mn.working') : t(LABEL[k])}</Button>)}
        </div>
        <p className="text-xs text-muted">{t('mn.aiNote')}</p>
        {usage && <p className="text-xs text-muted">{t('mn.usage', { n: usage.requests, l: usage.limit })}{res?.cached ? ` · ${t('mn.cached')}` : ''}</p>}
        {err && <p role="alert" className="text-sm text-warning">{t(`mn.err.${err}`)}</p>}
      </Card>
      {res?.data.answer && <Card className="space-y-1"><div className="flex items-center gap-2 text-[11px]"><span className="rounded-full bg-primary px-2 py-0.5 font-semibold text-primary-fg">{t('mn.ai')}</span></div><h3 className="text-sm font-semibold">{t('mn.answer')}</h3><p className="whitespace-pre-line text-sm">{res.data.answer}</p></Card>}
      {res?.data.report && <Card className="space-y-1"><div className="flex items-center gap-2 text-[11px]"><span className="rounded-full bg-primary px-2 py-0.5 font-semibold text-primary-fg">{t('mn.ai')}</span></div><p className="whitespace-pre-line text-sm">{res.data.report}</p></Card>}
      {recs.map((r) => <RecCard key={r.id} rec={r} />)}
    </div>
  )
}

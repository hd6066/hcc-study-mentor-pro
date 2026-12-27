import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { SimpleBarChart } from '../../components/charts/charts'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { saveRevisionSettings } from './api'
import type { RevisionData } from './api'
import { useRevisionView } from './hooks'
import { RecordForm } from './RecordForm'
import { DEFAULT_INTERVALS, buildQueue, isLongOverdue, revisionDays, validateIntervals, weeklyReport } from './schedule'
import type { TopicRevision } from './schedule'

type View = ReturnType<typeof useRevisionView>
const useToday = () => useMemo(() => new Date(), [])

function TopicLine({ item, view, data, open, onToggle }: { item: TopicRevision; view: View; data: RevisionData; open: boolean; onToggle: () => void }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const row = view.names.get(item.topicId)!
  const od = item.overdueDays ?? 0
  const ex = row.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles
  return (
    <div className="space-y-1 rounded-xl border border-border p-3">
      <p className="text-sm font-medium">{pick(lang, row.title, row.title_hi)}</p>
      <p className="text-xs text-muted">{pick(lang, ex.name, ex.name_hi)}</p>
      <p className={`text-xs ${od > 0 ? 'text-warning' : ''}`}>{od === 0 ? t('rv.dueToday') : od > 0 ? t('rv.overdue', { d: od }) : t('rv.nextDue', { date: item.nextDue ? format(parseISO(item.nextDue), 'd MMM') : '' })}{item.weak ? ` · ${t('rv.weak')}` : ''}</p>
      <p className="text-xs text-muted">{item.revisions === 0 ? t('rv.never') : t('rv.count', { n: item.revisions })}{item.lastRevised ? ` · ${t('rv.last', { d: format(parseISO(item.lastRevised), 'd MMM') })}` : ''}</p>
      {isLongOverdue(item) && <p className="text-xs text-warning">{t('rv.long')}</p>}
      {open ? <RecordForm row={row} records={view.byTopic.get(item.topicId) ?? []} intervals={data.settings.intervals} onDone={onToggle} /> : <Button variant="ghost" onClick={onToggle}>{t('rv.record')}</Button>}
    </div>
  )
}

export function QueueView({ data }: { data: RevisionData }) {
  const t = useT()
  const today = useToday()
  const view = useRevisionView(data, today)
  const [open, setOpen] = useState<string | null>(null)
  const q = buildQueue(view.topics, data.settings.cap)
  return (
    <div className="space-y-3">
      {q.today.length === 0 && <Card><p className="text-sm font-medium">{t('rv.empty')}</p><p className="mt-1 text-xs text-muted">{t('rv.emptyDesc')}</p></Card>}
      {q.today.map((i) => <TopicLine key={i.topicId} item={i} view={view} data={data} open={open === i.topicId} onToggle={() => setOpen(open === i.topicId ? null : i.topicId)} />)}
      {q.backlog.length > 0 && <Card><p className="text-sm font-medium">{t('rv.backlog', { n: q.backlog.length })}</p><p className="text-xs text-muted">{t('rv.backlogDesc')}</p></Card>}
      <p className="text-xs text-muted">{t('rv.studiedBefore')}</p>
    </div>
  )
}

export function ScheduleView({ data }: { data: RevisionData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const view = useRevisionView(data, useToday())
  const list = [...view.topics].filter((x) => x.nextDue).sort((a, b) => a.nextDue!.localeCompare(b.nextDue!)).slice(0, 100)
  if (list.length === 0) return <Card><p className="text-sm text-muted">{t('rv.noSchedule')}</p></Card>
  return (
    <Card className="divide-y divide-border">
      {list.map((i) => {
        const r = view.names.get(i.topicId)!
        return (
          <div key={i.topicId} className="flex items-start justify-between gap-2 py-2">
            <div className="min-w-0"><p className="text-sm">{pick(lang, r.title, r.title_hi)}</p><p className="text-xs text-muted">{t('rv.count', { n: i.revisions })} · {t('rv.stage', { s: i.stage + 1 })}{i.weak ? ` · ${t('rv.weak')}` : ''}</p></div>
            <p className={`shrink-0 text-xs ${(i.overdueDays ?? -1) >= 0 ? 'text-warning' : 'text-muted'}`}>{format(parseISO(i.nextDue!), 'd MMM')}</p>
          </div>
        )
      })}
    </Card>
  )
}

export function HistoryView({ data }: { data: RevisionData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const names = useMemo(() => new Map(data.rows.map((r) => [r.id, r])), [data.rows])
  const list = [...data.records].sort((a, b) => b.revised_at.localeCompare(a.revised_at)).slice(0, 100)
  if (list.length === 0) return <Card><p className="text-sm text-muted">{t('rv.historyEmpty')}</p></Card>
  return (
    <Card className="divide-y divide-border">
      {list.map((r, i) => {
        const row = names.get(r.topic_id)
        return (
          <div key={`${r.topic_id}${r.revised_at}${i}`} className="py-2">
            <p className="text-sm">{row ? pick(lang, row.title, row.title_hi) : '—'}</p>
            <p className="text-xs text-muted">
              {format(parseISO(r.revised_at), 'd MMM, HH:mm')} · {t('dash.minutes', { m: Math.round((r.duration_seconds ?? 0) / 60) })} · {r.recall ?? '—'}/5{r.outcome ? ` · ${t(`rv.outcome.${r.outcome}` as 'rv.outcome.good')}` : ''}
              {r.questions_total !== null ? ` · ${r.questions_correct ?? '?'}/${r.questions_total}` : ''}{r.next_due_on ? ` · ${t('rv.nextDue', { date: format(parseISO(r.next_due_on), 'd MMM') })}` : ''}
            </p>
          </div>
        )
      })}
    </Card>
  )
}

export function ReportView({ data }: { data: RevisionData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const today = useToday()
  const view = useRevisionView(data, today)
  const rep = weeklyReport(data.records, today)
  const day = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short' })
  const name = (id: string) => { const r = view.names.get(id); return r ? pick(lang, r.title, r.title_hi) : id }
  const repeat = view.topics.filter((x) => x.forgotCount >= 2).sort((a, b) => b.forgotCount - a.forgotCount).slice(0, 5)
  if (data.records.length === 0) return <Card><p className="text-sm text-muted">{t('rv.historyEmpty')}</p></Card>
  return (
    <div className="space-y-3">
      <Card className="space-y-1">
        <p className="text-sm font-semibold">{t('rv.weekCount', { n: rep.count })}</p>
        <p className="text-xs text-muted">{t('rv.weekMinutes', { m: rep.minutes })}{rep.avgRecall !== null ? ` · ${t('rv.avgRecall', { r: rep.avgRecall })}` : ''}</p>
        <p className="text-xs text-muted">{t('rv.days14', { d: revisionDays(data.records, today, 14) })}</p>
        <SimpleBarChart label={t('rv.weekCount', { n: rep.count })} data={rep.perDay.map((d) => ({ label: day.format(d.date), value: d.count }))} height={140} />
      </Card>
      <Card className="space-y-1"><p className="text-sm font-semibold">{t('rv.forgotWeek')}</p>
        {rep.forgotTopics.length === 0 ? <p className="text-xs text-muted">{t('rv.none')}</p> : rep.forgotTopics.map((id) => <p key={id} className="text-sm">{name(id)}</p>)}</Card>
      <Card className="space-y-1"><p className="text-sm font-semibold">{t('rv.repeat')}</p>
        {repeat.length === 0 ? <p className="text-xs text-muted">{t('rv.none')}</p> : repeat.map((x) => <p key={x.topicId} className="text-sm">{name(x.topicId)}<span className="text-xs text-muted"> · {x.forgotCount}×</span></p>)}</Card>
    </div>
  )
}

export function SettingsView({ data }: { data: RevisionData }) {
  const t = useT()
  const refresh = useRefresh()
  const [text, setText] = useState(data.settings.intervals.join(', '))
  const [cap, setCap] = useState(String(data.settings.cap))
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  async function save() {
    const list = text.split(/[ ,]+/).filter(Boolean).map(Number)
    const c = Math.round(Number(cap))
    if (!validateIntervals(list)) return setMsg({ ok: false, text: t('rv.errIntervals') })
    if (!(c >= 1 && c <= 50)) return setMsg({ ok: false, text: t('rv.errCap') })
    try { await saveRevisionSettings(list, c); setMsg({ ok: true, text: t('pl.savedOk') }); await refresh() } catch (e) { setMsg({ ok: false, text: friendlyError(e) }) }
  }
  return (
    <Card className="space-y-3">
      <label className="block text-sm font-medium">{t('rv.intervals')}
        <input className={field} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="text-xs text-muted">{t('rv.intervalsHelp')}</p>
      <label className="block text-sm font-medium">{t('rv.cap')}
        <input className={field} type="number" min={1} max={50} value={cap} onChange={(e) => setCap(e.target.value)} />
      </label>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</p>}
      <div className="flex gap-2">
        <Button onClick={() => void save()}>{t('common.save')}</Button>
        <Button variant="ghost" onClick={() => setText(DEFAULT_INTERVALS.join(', '))}>{t('rv.reset')}</Button>
      </div>
    </Card>
  )
}

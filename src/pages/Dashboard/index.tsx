import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CalendarDays, Clock, Flame, RefreshCw, Target, Timer, TrendingUp } from 'lucide-react'
import { SimpleBarChart, SimpleLineChart } from '../../components/charts/charts'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { ProgressBar } from '../../components/common/ProgressBar'
import { Skeleton } from '../../components/common/Skeleton'
import {
  attemptAccuracy, consistency, examProgress, pendingTopics, todaySummary, weakTopics, weeklyMinutes,
} from '../../features/dashboard/aggregate'
import { useDashboard } from '../../features/dashboard/hooks'
import { renderReason } from '../../features/planner/reasons'
import { dueTopics } from '../../features/revision/schedule'
import { friendlyError } from '../../features/syllabus/api'
import { pick, useI18n, useT } from '../../i18n/store'
import type { Key } from '../../i18n/strings'

const quick: { to: string; label: Key; icon: typeof Timer }[] = [
  { to: '/tracker', label: 'dash.qaSession', icon: Timer },
  { to: '/syllabus', label: 'dash.qaTopic', icon: BookOpen },
  { to: '/planner', label: 'dash.qaPlan', icon: CalendarDays },
]

function Title({ icon: Icon, children }: { icon: typeof Clock; children: string }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold text-muted">
      <Icon size={16} aria-hidden />
      {children}
    </h2>
  )
}

export default function Dashboard() {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const q = useDashboard()
  const d = q.data
  const now = useMemo(() => new Date(), [q.dataUpdatedAt])
  const view = useMemo(() => {
    if (!d) return null
    return {
      exams: examProgress(d.topics), weak: weakTopics(d.topics), pending: pendingTopics(d.topics), today: todaySummary(d.sessions, now),
      week: weeklyMinutes(d.sessions, now), streak: consistency(d.sessions, now), due: dueTopics({ sessions: d.studies, records: d.revisions, intervals: d.revisionIntervals, today: now }),
      accuracy: d.attempts.map((a) => ({ label: new Date(a.created_at).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' }), value: attemptAccuracy(a) })).filter((p): p is { label: string; value: number } => p.value !== null),
    }
  }, [d, now, lang])

  if (q.isLoading) return <div className="mx-auto max-w-5xl space-y-3"><Skeleton className="h-8 w-40" /><Skeleton className="h-32 w-full" /><Skeleton className="h-48 w-full" /></div>
  if (q.error || !d || !view) return <p role="alert" className="text-danger">{t('dash.loadError')} {q.error ? friendlyError(q.error) : ''}</p>

  const loc = lang === 'hi' ? 'hi-IN' : 'en-IN'
  const weekday = new Intl.DateTimeFormat(loc, { weekday: 'short' })
  const when = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const todayTotal = view.today.timerMinutes + view.today.manualMinutes
  const weekHasData = view.week.some((w) => w.minutes > 0)
  const nameOf = (n: { title: string; title_hi: string | null } | null) => (n ? pick(lang, n.title, n.title_hi) : '')

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t('nav.home')}</h1>
        <p className="text-sm text-muted">{t('dash.sub')}</p>
      </div>
      {d.failed.length > 0 && <p role="status" className="text-xs text-warning">{t('dash.partial')}</p>}

      <Card className="space-y-2">
        <Title icon={Clock}>{t('dash.studiedToday')}</Title>
        {view.today.count === 0 ? (
          <>
            <p className="text-lg font-semibold">{t('dash.noSessions')}</p>
            <p className="text-xs text-muted">{t('dash.noSessionsDesc')}</p>
          </>
        ) : (
          <>
            <p className="text-2xl font-bold">{t('dash.minutes', { m: todayTotal })}</p>
            {d.dailyTargetMinutes ? <ProgressBar value={(todayTotal / d.dailyTargetMinutes) * 100} label={t('dash.studiedToday')} /> : null}
            <p className="text-xs text-muted">{t('dash.splitLine', { t: view.today.timerMinutes, m: view.today.manualMinutes })}</p>
          </>
        )}
        {d.dailyTargetMinutes ? <p className="text-xs text-muted">{t('dash.target', { m: d.dailyTargetMinutes })}</p> : null}
      </Card>

      <Card className="space-y-3">
        <Title icon={BookOpen}>{t('dash.examProgress')}</Title>
        {view.exams.length === 0 ? (
          <EmptyState icon={BookOpen} title={t('dash.noSyllabus')} description={t('dash.noSyllabusDesc')}
            action={<Link to="/syllabus" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-fg">{t('dash.openSyllabus')}</Link>} />
        ) : (
          <ul className="space-y-4">
            {view.exams.map((e) => (
              <li key={e.examId} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold">{pick(lang, e.name, e.nameHi)}</p>
                  <p className="text-sm font-bold">{e.progress.percent === null ? t('common.noData') : `${e.progress.percent}%`}</p>
                </div>
                {e.progress.percent !== null && <ProgressBar value={e.progress.percent} label={e.name} />}
                <p className="text-xs text-muted">{t('syl.progressLine', { p: e.progress.percent ?? 0, n: e.progress.total })} · {t('dash.version', { v: e.versionLabel })}</p>
                <details className="text-xs">
                  <summary className="min-h-9 cursor-pointer py-2 text-primary">{t('dash.papers')} ({e.papers.length})</summary>
                  <ul className="space-y-1">
                    {e.papers.map((p) => (
                      <li key={p.id} className="flex justify-between gap-2">
                        <span>{pick(lang, p.title, p.titleHi)}</span>
                        <span className="shrink-0 text-muted">{p.progress.percent === null ? '—' : `${p.progress.percent}%`} · {p.progress.total}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <Title icon={Target}>{t('dash.pending')}</Title>
          <p className="mt-2 text-lg font-semibold">{view.pending.total === 0 ? t('common.noData') : view.pending.notStarted + view.pending.inProgress}</p>
          {view.pending.total > 0 && <p className="text-xs text-muted">{t('dash.pendingLine', { n: view.pending.notStarted, p: view.pending.inProgress })}</p>}
        </Card>
        <Card>
          <Title icon={RefreshCw}>{t('dash.revisionDue')}</Title>
          {view.due.scheduled === 0 ? <p className="mt-2 text-sm text-muted">{t('dash.revisionNone')}</p> : (
            <>
              <p className="mt-2 text-lg font-semibold">{view.due.due.size}</p>
              <p className="text-xs text-muted">{t('dash.revisionLine')}</p>
            </>
          )}
        </Card>
        <Card>
          <Title icon={Flame}>{t('dash.consistency')}</Title>
          {d.sessions.length === 0 ? <p className="mt-2 text-sm text-muted">{t('dash.noSessions')}</p> : (
            <p className="mt-2 text-sm font-medium">{t('dash.consistencyLine', { d: view.streak.studiedDays, n: view.streak.of })}</p>
          )}
        </Card>
      </div>

      <Card className="space-y-2">
        <Title icon={Clock}>{t('dash.weekly')}</Title>
        {weekHasData
          ? <SimpleBarChart label={t('dash.weekly')} data={view.week.map((w) => ({ label: weekday.format(w.date), value: w.minutes }))} />
          : <p className="text-sm text-muted">{t('dash.noSessionsDesc')}</p>}
      </Card>

      <Card className="space-y-2">
        <Title icon={Target}>{t('dash.weak')}</Title>
        <p className="text-xs text-muted">{t('dash.weakDesc')}</p>
        {view.weak.length === 0 ? <p className="text-sm text-muted">{t('dash.weakNone')}</p> : (
          <ul className="space-y-1">
            {view.weak.map((w) => (
              <li key={w.id} className="text-sm">
                {pick(lang, w.title, w.titleHi)}
                <span className="block text-xs text-muted">{pick(lang, w.exam, w.examHi)} · {w.confidence !== null ? `${t('syl.confidence')}: ${w.confidence}` : t(`status.${w.status}`)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card className="space-y-2">
          <Title icon={Clock}>{t('dash.recent')}</Title>
          {d.sessions.length === 0 ? <p className="text-sm text-muted">{t('dash.noSessions')}</p> : (
            <ul className="space-y-1">
              {d.sessions.slice(0, 5).map((s) => (
                <li key={s.id} className="text-sm">
                  {nameOf(s.syllabus_topics) || '—'}
                  <span className="block text-xs text-muted">
                    {when.format(new Date(s.started_at))} · {t('dash.minutes', { m: Math.round((s.duration_seconds ?? 0) / 60) })}{s.source === 'manual' ? ` · ${t('dash.manual')}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="space-y-2">
          <Title icon={CalendarDays}>{t('dash.upcoming')}</Title>
          {d.tasks.length === 0 ? <p className="text-sm text-muted">{t('dash.noTasks')}</p> : (
            <ul className="space-y-1">
              {d.tasks.map((k) => (
                <li key={k.id} className="text-sm">
                  {nameOf(k.syllabus_topics) || k.task_type}
                  <span className="block text-xs text-muted">{k.planned_for} · {t('dash.minutes', { m: k.planned_minutes })}{k.reason ? ` · ${renderReason(k.reason, t)}` : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="space-y-2">
        <Title icon={TrendingUp}>{t('dash.perf')}</Title>
        {view.accuracy.length === 0 ? <p className="text-sm text-muted">{t('dash.perfNone')}</p> : <SimpleLineChart label={t('dash.accuracy')} data={view.accuracy} />}
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {quick.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">
            <Icon size={18} aria-hidden className="text-primary" />
            {t(label)}
          </Link>
        ))}
      </div>
    </div>
  )
}

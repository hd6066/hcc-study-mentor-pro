import { Link } from 'react-router-dom'
import { BookOpen, CalendarDays, Clock, RefreshCw, Target, Timer } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { useT } from '../../i18n/store'
import type { Key } from '../../i18n/strings'

const stats: { title: Key; icon: typeof Clock; hint: Key }[] = [
  { title: 'dash.today', icon: Clock, hint: 'dash.hintToday' },
  { title: 'dash.syllabus', icon: BookOpen, hint: 'dash.hintSyllabus' },
  { title: 'dash.revision', icon: RefreshCw, hint: 'dash.hintRevision' },
  { title: 'dash.weekly', icon: Target, hint: 'dash.hintWeekly' },
]
const actions: { to: string; label: Key; icon: typeof Timer }[] = [
  { to: '/tracker', label: 'dash.qaSession', icon: Timer },
  { to: '/syllabus', label: 'dash.qaTopic', icon: BookOpen },
  { to: '/planner', label: 'dash.qaPlan', icon: CalendarDays },
]

export default function Dashboard() {
  const t = useT()
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('nav.home')}</h1>
        <p className="text-sm text-muted">{t('dash.sub')}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ title, icon: Icon, hint }) => (
          <Card key={title}>
            <div className="flex items-center gap-2 text-sm text-muted">
              <Icon size={16} aria-hidden />
              {t(title)}
            </div>
            <p className="mt-2 text-lg font-semibold">{t('common.noData')}</p>
            <p className="text-xs text-muted">{t(hint)}</p>
          </Card>
        ))}
      </div>
      <Card>
        <EmptyState
          icon={CalendarDays}
          title={t('dash.noPlan')}
          description={t('dash.noPlanDesc')}
          action={
            <Link to="/syllabus" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-fg">
              {t('dash.openSyllabus')}
            </Link>
          }
        />
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {actions.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">
            <Icon size={18} aria-hidden className="text-primary" />
            {t(label)}
          </Link>
        ))}
      </div>
    </div>
  )
}

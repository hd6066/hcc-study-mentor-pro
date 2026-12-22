import { Link } from 'react-router-dom'
import { BookOpen, CalendarDays, Clock, RefreshCw, Target, Timer } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'

const stats = [
  { title: "Today's study", icon: Clock, hint: 'Appears after your first study session.' },
  { title: 'Syllabus completion', icon: BookOpen, hint: 'Appears once a syllabus is added.' },
  { title: 'Revisions due', icon: RefreshCw, hint: 'Appears after you finish a topic.' },
  { title: 'Weekly study hours', icon: Target, hint: 'Appears after sessions are recorded.' },
]

export default function Dashboard() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Home</h1>
        <p className="text-sm text-muted">Every number here comes from your own records. Nothing is estimated.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ title, icon: Icon, hint }) => (
          <Card key={title}>
            <div className="flex items-center gap-2 text-sm text-muted">
              <Icon size={16} aria-hidden />
              {title}
            </div>
            <p className="mt-2 text-lg font-semibold">No data yet</p>
            <p className="text-xs text-muted">{hint}</p>
          </Card>
        ))}
      </div>
      <Card>
        <EmptyState
          icon={CalendarDays}
          title="No study plan for today"
          description="Add your syllabus first. The planner then builds a realistic plan from your available hours and explains every task."
          action={
            <Link to="/syllabus" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-fg">
              Open syllabus
            </Link>
          }
        />
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { to: '/tracker', label: 'Start a session', icon: Timer },
          { to: '/syllabus', label: 'Add a topic', icon: BookOpen },
          { to: '/planner', label: 'Plan the week', icon: CalendarDays },
        ].map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">
            <Icon size={18} aria-hidden className="text-primary" />
            {label}
          </Link>
        ))}
      </div>
    </div>
  )
}

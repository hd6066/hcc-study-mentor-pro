import { Link } from 'react-router-dom'
import { navItems } from '../../app/nav'

export default function More() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">More</h1>
      <ul className="grid gap-2 sm:grid-cols-2">
        {navItems.filter((i) => !i.primary).map(({ path, label, icon: Icon, description }) => (
          <li key={path}>
            <Link to={path} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-surface p-3 hover:bg-surface-2">
              <Icon size={20} aria-hidden className="text-primary" />
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs text-muted">{description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

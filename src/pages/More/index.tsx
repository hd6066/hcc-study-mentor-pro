import { Link } from 'react-router-dom'
import { navItems } from '../../app/nav'
import { useT } from '../../i18n/store'

export default function More() {
  const t = useT()
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.more')}</h1>
      <ul className="grid gap-2 sm:grid-cols-2">
        {navItems.filter((i) => !i.primary).map(({ id, path, icon: Icon }) => (
          <li key={path}>
            <Link to={path} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-surface p-3 hover:bg-surface-2">
              <Icon size={20} aria-hidden className="text-primary" />
              <span>
                <span className="block text-sm font-semibold">{t(`nav.${id}`)}</span>
                <span className="block text-xs text-muted">{t(`navDesc.${id}`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

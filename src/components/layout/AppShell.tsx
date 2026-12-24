import { useEffect } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { navItems } from '../../app/nav'
import { useT } from '../../i18n/store'
import { ActiveSessionBar } from '../../features/tracker/ActiveSessionBar'
import { initTracker } from '../../features/tracker/store'
import { ErrorBoundary } from '../common/ErrorBoundary'
import { LanguageToggle } from './LanguageToggle'
import { ThemeToggle } from './ThemeToggle'

const link = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${
    isActive ? 'bg-primary text-primary-fg' : 'text-muted hover:bg-surface-2 hover:text-text'
  }`

const tab = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs ${
    isActive ? 'text-primary font-semibold' : 'text-muted'
  }`

export function AppShell() {
  const t = useT()
  useEffect(() => { initTracker() }, [])
  const primary = navItems.filter((i) => i.primary)
  return (
    <div className="flex h-full">
      <aside className="hidden w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r border-border bg-surface p-3 md:flex">
        <div className="px-3 py-4 text-base font-bold">HCC Study</div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {navItems.map(({ id, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className={link}>
              <Icon size={18} aria-hidden />
              {t(`nav.${id}`)}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <span className="font-semibold md:hidden">HCC Study</span>
          <span className="hidden text-sm text-muted md:inline">{t('shell.exams')}</span>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </header>
        <ActiveSessionBar />
        <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-8 md:pb-8">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
        <nav
          aria-label="Primary"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {primary.map(({ id, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className={tab}>
              <Icon size={20} aria-hidden />
              {t(`nav.${id}`)}
            </NavLink>
          ))}
          <NavLink to="/more" className={tab}>
            <Menu size={20} aria-hidden />
            {t('nav.more')}
          </NavLink>
        </nav>
      </div>
    </div>
  )
}

import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../app/providers/theme'
import type { ThemeMode } from '../../app/providers/theme'
import { useT } from '../../i18n/store'
import type { Key } from '../../i18n/strings'

const options: { mode: ThemeMode; label: Key; icon: typeof Sun }[] = [
  { mode: 'light', label: 'theme.light', icon: Sun },
  { mode: 'system', label: 'theme.system', icon: Monitor },
  { mode: 'dark', label: 'theme.dark', icon: Moon },
]

export function ThemeToggle() {
  const { mode, setMode } = useTheme()
  const t = useT()
  return (
    <div role="group" aria-label={t('theme.label')} className="flex rounded-xl border border-border bg-surface p-1">
      {options.map(({ mode: m, label, icon: Icon }) => (
        <button
          key={m}
          aria-label={t(label)}
          aria-pressed={mode === m}
          onClick={() => setMode(m)}
          className={`grid size-9 place-items-center rounded-lg ${
            mode === m ? 'bg-primary text-primary-fg' : 'text-muted hover:text-text'
          }`}
        >
          <Icon size={16} aria-hidden />
        </button>
      ))}
    </div>
  )
}

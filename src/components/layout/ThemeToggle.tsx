import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../app/providers/theme'
import type { ThemeMode } from '../../app/providers/theme'

const options = [
  { mode: 'light', label: 'Light theme', icon: Sun },
  { mode: 'system', label: 'System theme', icon: Monitor },
  { mode: 'dark', label: 'Dark theme', icon: Moon },
] as const satisfies readonly { mode: ThemeMode; label: string; icon: typeof Sun }[]

export function ThemeToggle() {
  const { mode, setMode } = useTheme()
  return (
    <div role="group" aria-label="Theme" className="flex rounded-xl border border-border bg-surface p-1">
      {options.map(({ mode: m, label, icon: Icon }) => (
        <button
          key={m}
          aria-label={label}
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

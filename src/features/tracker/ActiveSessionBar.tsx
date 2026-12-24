import { Link } from 'react-router-dom'
import { Timer } from 'lucide-react'
import { pick, useI18n, useT } from '../../i18n/store'
import { clock, focusMs, isRunning, remainingMs } from './session'
import { useTracker } from './store'
import { useNow } from './useNow'

export function ActiveSessionBar() {
  const active = useTracker((s) => s.active)
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const now = useNow(!!active && isRunning(active))
  if (!active) return null
  const shown = active.mode === 'countdown' ? (remainingMs(active, now) ?? 0) : focusMs(active, now)
  return (
    <Link to="/tracker" className="flex items-center gap-2 bg-surface-2 px-4 py-2 text-sm">
      <Timer size={16} aria-hidden className="text-primary" />
      <span className="font-semibold tabular-nums">{clock(shown)}</span>
      <span className="truncate text-muted">{t('tr.bar', { n: pick(lang, active.topicTitle, active.topicTitleHi) })}</span>
    </Link>
  )
}

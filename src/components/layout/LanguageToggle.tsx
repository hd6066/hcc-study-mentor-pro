import { useI18n } from '../../i18n/store'
import type { Lang } from '../../i18n/store'

const opts: { lang: Lang; label: string; name: string }[] = [
  { lang: 'en', label: 'EN', name: 'English' },
  { lang: 'hi', label: 'हिं', name: 'हिन्दी' },
]

export function LanguageToggle() {
  const { lang, setLang } = useI18n()
  return (
    <div role="group" aria-label="Language / भाषा" className="flex rounded-xl border border-border bg-surface p-1">
      {opts.map((o) => (
        <button
          key={o.lang}
          aria-label={o.name}
          aria-pressed={lang === o.lang}
          onClick={() => setLang(o.lang)}
          className={`min-h-9 min-w-10 rounded-lg px-2 text-sm font-semibold ${
            lang === o.lang ? 'bg-primary text-primary-fg' : 'text-muted hover:text-text'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

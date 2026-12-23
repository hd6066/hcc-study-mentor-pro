import { useT } from '../../i18n/store'
import { useUpdate } from '../../services/update/store'

// Rendered outside the router, so it links with a plain hash anchor.
export function UpdateBanner() {
  const { status, info } = useUpdate()
  const t = useT()
  if (status !== 'available' || !info) return null
  return (
    <div className="flex items-center justify-between gap-3 bg-primary px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-sm text-primary-fg">
      <span>{t('upd.banner', { v: info.versionName })}</span>
      <a href="#/settings" className="rounded-lg bg-primary-fg/15 px-3 py-1.5 font-medium">
        {t('upd.action')}
      </a>
    </div>
  )
}

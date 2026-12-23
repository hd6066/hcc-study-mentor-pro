import { Capacitor } from '@capacitor/core'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { ProgressBar } from '../../components/common/ProgressBar'
import { LanguageToggle } from '../../components/layout/LanguageToggle'
import { ThemeToggle } from '../../components/layout/ThemeToggle'
import { useT } from '../../i18n/store'
import { useUpdate } from '../../services/update/store'

function UpdateCard() {
  const { status, info, currentVersion, percent, message, check, install } = useUpdate()
  const t = useT()
  const native = Capacitor.isNativePlatform()
  const busy = status === 'checking' || status === 'downloading'
  return (
    <Card>
      <h2 className="font-semibold">{t('upd.title')}</h2>
      {!native ? (
        <p className="mt-2 text-sm text-muted">{t('upd.webOnly')}</p>
      ) : (
        <div className="mt-2 space-y-3 text-sm">
          {currentVersion && <p className="text-muted">{t('upd.installed', { v: currentVersion })}</p>}
          {status === 'uptodate' && <p>{t('upd.latest')}</p>}
          {status === 'available' && info && (
            <>
              <p>{t('upd.ready', { v: info.versionName })}</p>
              {info.notes && <p className="whitespace-pre-line text-muted">{info.notes}</p>}
              <Button onClick={() => void install()}>{t('upd.install')}</Button>
            </>
          )}
          {status === 'permission' && (
            <>
              <p>{t('upd.allow')}</p>
              <Button onClick={() => void install()}>{t('upd.continue')}</Button>
            </>
          )}
          {status === 'downloading' && (
            <>
              <p>{t('upd.downloading', { p: percent })}</p>
              <ProgressBar value={percent} label={t('upd.title')} />
            </>
          )}
          {status === 'error' && <p role="alert" className="text-danger">{message}</p>}
          <Button variant="ghost" disabled={busy} onClick={() => void check(false)}>
            {status === 'checking' ? t('upd.checking') : t('upd.check')}
          </Button>
        </div>
      )}
    </Card>
  )
}

export default function Settings() {
  const t = useT()
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.settings')}</h1>
      <Card>
        <h2 className="mb-3 font-semibold">{t('lang.label')}</h2>
        <LanguageToggle />
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">{t('theme.label')}</h2>
        <ThemeToggle />
      </Card>
      <UpdateCard />
    </div>
  )
}

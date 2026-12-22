import { Capacitor } from '@capacitor/core'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { ProgressBar } from '../../components/common/ProgressBar'
import { ThemeToggle } from '../../components/layout/ThemeToggle'
import { useUpdate } from '../../services/update/store'

function UpdateCard() {
  const { status, info, currentVersion, percent, message, check, install } = useUpdate()
  const native = Capacitor.isNativePlatform()
  const busy = status === 'checking' || status === 'downloading'
  return (
    <Card>
      <h2 className="font-semibold">App updates</h2>
      {!native ? (
        <p className="mt-2 text-sm text-muted">In-app updates are available in the Android app.</p>
      ) : (
        <div className="mt-2 space-y-3 text-sm">
          {currentVersion && <p className="text-muted">Installed version {currentVersion}</p>}
          {status === 'uptodate' && <p>You have the latest version.</p>}
          {status === 'available' && info && (
            <>
              <p>Version {info.versionName} is ready.</p>
              {info.notes && <p className="whitespace-pre-line text-muted">{info.notes}</p>}
              <Button onClick={() => void install()}>Download and install</Button>
            </>
          )}
          {status === 'permission' && (
            <>
              <p>Allow HCC Study to install updates in the settings screen that opened, then come back.</p>
              <Button onClick={() => void install()}>Continue</Button>
            </>
          )}
          {status === 'downloading' && (
            <>
              <p>Downloading update… {percent}%</p>
              <ProgressBar value={percent} label="Update download" />
            </>
          )}
          {status === 'error' && <p role="alert" className="text-danger">{message}</p>}
          <Button variant="ghost" disabled={busy} onClick={() => void check(false)}>
            {status === 'checking' ? 'Checking…' : 'Check for updates'}
          </Button>
        </div>
      )}
    </Card>
  )
}

export default function Settings() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <h2 className="mb-3 font-semibold">Theme</h2>
        <ThemeToggle />
      </Card>
      <UpdateCard />
    </div>
  )
}

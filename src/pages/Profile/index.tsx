import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { useAuth } from '../../features/auth/authStore'
import { useT } from '../../i18n/store'

export default function Profile() {
  const { session, signOut } = useAuth()
  const t = useT()
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.profile')}</h1>
      <Card>
        <p className="text-sm text-muted">{t('profile.signedIn')}</p>
        <p className="font-medium">{session?.user.email}</p>
        <Button variant="ghost" className="mt-4" onClick={() => void signOut()}>
          {t('profile.logout')}
        </Button>
      </Card>
    </div>
  )
}

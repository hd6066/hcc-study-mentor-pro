import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { useAuth } from '../../features/auth/authStore'

export default function Profile() {
  const { session, signOut } = useAuth()
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Profile</h1>
      <Card>
        <p className="text-sm text-muted">Signed in as</p>
        <p className="font-medium">{session?.user.email}</p>
        <Button variant="ghost" className="mt-4" onClick={() => void signOut()}>
          Log out
        </Button>
      </Card>
    </div>
  )
}

import { useState } from 'react'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { LanguageToggle } from '../../components/layout/LanguageToggle'
import { useAuth } from '../../features/auth/authStore'
import { validateCredentials } from '../../features/auth/authSchema'
import { useT } from '../../i18n/store'

const field = 'min-h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm'

export default function AuthPage() {
  const { signIn, signUp } = useAuth()
  const t = useT()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setInfo(false)
    const problem = validateCredentials(email, password)
    if (problem) return setError(t(problem))
    setError(null)
    setBusy(true)
    try {
      if (mode === 'login') {
        setError(await signIn(email, password))
      } else {
        const r = await signUp(email, password)
        setError(r.error)
        if (!r.error && r.needsConfirm) setInfo(true)
      }
    } catch {
      setError(t('auth.network'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-full place-items-center p-4">
      <div className="w-full max-w-sm space-y-3">
        <div className="flex justify-end pt-[env(safe-area-inset-top)]">
          <LanguageToggle />
        </div>
        <Card>
          <h1 className="text-xl font-bold">HCC Study</h1>
          <p className="mb-4 text-sm text-muted">{mode === 'login' ? t('auth.loginSub') : t('auth.signupSub')}</p>
          <form onSubmit={(e) => void submit(e)} className="space-y-3" noValidate>
            <label className="block text-sm">
              {t('auth.email')}
              <input className={field} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block text-sm">
              {t('auth.password')}
              <input className={field} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            {info && <p role="status" className="text-sm text-success">{t('auth.confirm')}</p>}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? t('auth.wait') : mode === 'login' ? t('auth.login') : t('auth.signup')}
            </Button>
          </form>
          <button
            className="mt-4 min-h-11 w-full text-sm text-primary"
            onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(null); setInfo(false) }}
          >
            {mode === 'login' ? t('auth.toSignup') : t('auth.toLogin')}
          </button>
        </Card>
      </div>
    </main>
  )
}

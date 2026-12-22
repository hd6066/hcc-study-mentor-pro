import { useState } from 'react'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { useAuth } from '../../features/auth/authStore'
import { validateCredentials } from '../../features/auth/authSchema'

const field = 'min-h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm'

export default function AuthPage() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setInfo(null)
    const problem = validateCredentials(email, password)
    if (problem) return setError(problem)
    setError(null)
    setBusy(true)
    try {
      if (mode === 'login') {
        setError(await signIn(email, password))
      } else {
        const r = await signUp(email, password)
        setError(r.error)
        if (!r.error && r.needsConfirm) setInfo('Account created. Open the confirmation email, then log in.')
      }
    } catch {
      setError('Could not reach the server. Check your internet connection.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-full place-items-center p-4">
      <Card className="w-full max-w-sm">
        <h1 className="text-xl font-bold">HCC Study</h1>
        <p className="mb-4 text-sm text-muted">
          {mode === 'login' ? 'Log in to your study records.' : 'Create your account.'}
        </p>
        <form onSubmit={(e) => void submit(e)} className="space-y-3" noValidate>
          <label className="block text-sm">
            Email
            <input className={field} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block text-sm">
            Password
            <input className={field} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          {info && <p role="status" className="text-sm text-success">{info}</p>}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}
          </Button>
        </form>
        <button
          className="mt-4 min-h-11 w-full text-sm text-primary"
          onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(null); setInfo(null) }}
        >
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
      </Card>
    </main>
  )
}

import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { envResult } from '../../lib/env'
import { Card } from '../../components/common/Card'
import { Skeleton } from '../../components/common/Skeleton'
import AuthPage from '../../pages/Auth'
import { useAuth } from './authStore'

const env = envResult()

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, ready, init } = useAuth()
  useEffect(() => {
    if (env.ok) init()
  }, [init])

  if (!env.ok) {
    return (
      <main className="grid min-h-full place-items-center p-4">
        <Card className="max-w-sm">
          <h1 className="text-lg font-semibold">App is not configured</h1>
          <p role="alert" className="mt-2 text-sm text-muted">{env.message}. This build is missing its Supabase settings.</p>
        </Card>
      </main>
    )
  }
  if (!ready) {
    return (
      <div className="space-y-3 p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }
  return session ? <>{children}</> : <AuthPage />
}

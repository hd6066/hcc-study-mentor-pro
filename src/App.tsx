import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router } from './app/router'
import { ErrorBoundary } from './components/common/ErrorBoundary'
import { UpdateBanner } from './components/common/UpdateBanner'
import { useUpdate } from './services/update/store'

const queryClient = new QueryClient()

export function App() {
  useEffect(() => {
    void useUpdate.getState().check(true)
  }, [])
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <div className="flex h-full flex-col">
          <UpdateBanner />
          <div className="min-h-0 flex-1">
            <RouterProvider router={router} />
          </div>
        </div>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}

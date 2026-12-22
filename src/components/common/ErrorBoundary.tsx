import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="mx-auto max-w-md p-8 text-center">
          <h2 className="text-lg font-semibold">Something went wrong on this screen</h2>
          <p className="mt-2 text-sm text-muted">
            Your saved data is not affected. Try again, or reload the app if this keeps happening.
          </p>
          <button
            onClick={() => this.setState({ error: null })}
            className="mt-4 min-h-11 rounded-xl bg-primary px-4 text-sm font-medium text-primary-fg"
          >
            Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

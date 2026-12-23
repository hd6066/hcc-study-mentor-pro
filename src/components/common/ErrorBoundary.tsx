import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { translate, useI18n } from '../../i18n/store'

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
      const lang = useI18n.getState().lang
      return (
        <div role="alert" className="mx-auto max-w-md p-8 text-center">
          <h2 className="text-lg font-semibold">{translate(lang, 'err.title')}</h2>
          <p className="mt-2 text-sm text-muted">{translate(lang, 'err.desc')}</p>
          <button
            onClick={() => this.setState({ error: null })}
            className="mt-4 min-h-11 rounded-xl bg-primary px-4 text-sm font-medium text-primary-fg"
          >
            {translate(lang, 'err.retry')}
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

import { UiText } from '../context/I18nContext'
import React from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary caught error]:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center">
          <div className="rounded-full bg-rose-500/10 p-4 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
            <AlertTriangle size={32} />
          </div>
          <h2 className="mt-4 font-serif text-2xl font-bold text-ink dark:text-sand">
            <UiText text="Something went wrong" />
          </h2>
          <p className="mt-2 max-w-md text-sm text-ink/70 dark:text-sand/70">
            {this.state.error?.message || 'An unexpected application error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null })
              window.location.reload()
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-pine px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-sand shadow-sm hover:bg-moss"
          >
            <RefreshCw size={14} />
            <UiText text="Reload Page" />
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import styles from './ErrorBoundary.module.css'

interface ErrorBoundaryProps {
  readonly children: ReactNode
  readonly label?: string
}

interface ErrorBoundaryState {
  readonly error: Error | null
}

/**
 * Isolates runtime errors per feature so a single crashing module
 * does not take down the entire application.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary${this.props.label ? `: ${this.props.label}` : ''}]`, error, info)
  }

  private readonly handleReset = (): void => {
    this.setState({ error: null })
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className={styles.card} role="alert">
          <div className={styles.header}>
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{this.props.label ? `Erreur dans ${this.props.label}` : 'Une erreur est survenue'}</span>
          </div>
          <p className={styles.message}>{this.state.error.message}</p>
          <button type="button" className={styles.retry} onClick={this.handleReset}>
            Réessayer
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

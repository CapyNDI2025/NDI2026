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

interface ErrorTexts {
  readonly logTag: string
  readonly title: string
}

/** Préfixe du journal et titre de la carte, avec ou sans nom de module. */
function errorTexts(label: string | undefined): ErrorTexts {
  if (!label) {
    return { logTag: '[ErrorBoundary]', title: 'Une erreur est survenue' }
  }
  return { logTag: `[ErrorBoundary: ${label}]`, title: `Erreur dans ${label}` }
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
    console.error(errorTexts(this.props.label).logTag, error, info)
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
            <span>{errorTexts(this.props.label).title}</span>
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

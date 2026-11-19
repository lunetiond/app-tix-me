import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AppShell } from './components/layout/app-shell'

interface ErrorBoundaryProps {
    children: ReactNode
}

interface ErrorBoundaryState {
    hasError: boolean
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false }

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { hasError: true }
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Render error:', error, info.componentStack)
    }

    render() {
        if (this.state.hasError) {
            return (
                <div
                    style={{
                        minHeight: '100dvh',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '12px',
                        padding: '24px',
                        textAlign: 'center',
                        background: 'var(--color-bg)',
                        color: 'var(--color-text)',
                    }}
                >
                    <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Something went wrong</h1>
                    <p
                        style={{
                            margin: 0,
                            maxWidth: '300px',
                            fontSize: '0.875rem',
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        The app hit an unexpected error. Your data is safe in local storage.
                        Reload to continue.
                    </p>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        style={{
                            minHeight: '44px',
                            padding: '0 24px',
                            borderRadius: '10px',
                            background: 'var(--color-accent)',
                            color: 'var(--color-accent-contrast)',
                            fontWeight: 600,
                        }}
                    >
                        Reload app
                    </button>
                </div>
            )
        }
        return this.props.children
    }
}

export default function App() {
    return (
        <ErrorBoundary>
            <AppShell />
        </ErrorBoundary>
    )
}
import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isFirestoreError: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isFirestoreError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected application error occurred.';
    let isFirestoreError = false;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        isFirestoreError = true;
        message = `Database ${parsed.operationType} on ${parsed.path || 'workspace'} failed: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      message,
      isFirestoreError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Cadence ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-ed-ground dark:bg-ed-dark-ground text-ed-ink dark:text-ed-dark-ink flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-ed-crimson-soft text-ed-on-crimson flex items-center justify-center">
                <span className="material-symbols-outlined">error</span>
              </div>
              <div>
                <h1 className="font-serif text-lg font-bold">
                  {this.state.isFirestoreError
                    ? 'Cloud Sync Permission Notice'
                    : 'Something went wrong'}
                </h1>
                <p className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Cadence workspace recovery
                </p>
              </div>
            </div>
            <p className="text-sm font-mono bg-ed-linen dark:bg-ed-dark-linen p-3 rounded-lg border border-ed-border dark:border-ed-dark-border break-words">
              {this.state.message}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '', isFirestoreError: false });
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-full bg-ed-forest text-ed-on-forest text-sm font-semibold hover:bg-ed-forest-hover transition-colors cursor-pointer"
              >
                Reload Workspace
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

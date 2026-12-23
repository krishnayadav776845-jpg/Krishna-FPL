import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let msg = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(msg);
      if (parsed?.error) msg = parsed.error;
    } catch {
      // plain message
    }
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: Error) {
    console.error('FPL ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas text-main flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-hairline rounded-2xl p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold">Something went wrong</h2>
            <p className="text-sm text-muted-ink">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer"
            >
              Reload FPL
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

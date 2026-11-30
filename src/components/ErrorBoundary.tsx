import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  onReset?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Desi Brawl UI error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="viewport-warning" role="alert">
          <div className="overlay-card outcome-loss">
            <h2 className="overlay-title">UNABLE TO LOAD ARENA</h2>
            <p className="overlay-subtitle">{this.state.error.message}</p>
            <div className="overlay-actions">
              <button
                type="button"
                className="play-btn overlay-btn"
                onClick={() => {
                  this.setState({ error: null });
                  this.props.onReset?.();
                }}
              >
                ↻ Retry
              </button>
              <button
                type="button"
                className="menu-btn overlay-secondary-btn"
                onClick={() => window.location.reload()}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

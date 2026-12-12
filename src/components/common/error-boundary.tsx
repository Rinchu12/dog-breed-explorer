import { Component, type ErrorInfo, type ReactNode } from 'react';

import { ErrorFallback } from './error-fallback';

type Props = {
  children: ReactNode;
  /** Changing this value resets the boundary (e.g. when navigating to another breed). */
  resetKey?: string;
  /** Optional custom fallback; defaults to `ErrorFallback`. */
  renderFallback?: (reset: () => void) => ReactNode;
};

type State = { hasError: boolean; resetKey?: string };

/**
 * Contains render errors to one feature area so the rest of the screen keeps
 * working. Error details are deliberately not shown to users.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey !== state.resetKey ? { hasError: false, resetKey: props.resetKey } : null;
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (__DEV__) {
      console.error('ErrorBoundary caught an error', error, info.componentStack);
    }
  }

  private reset = () => this.setState({ hasError: false });

  render() {
    if (!this.state.hasError) return this.props.children;
    return this.props.renderFallback?.(this.reset) ?? <ErrorFallback onRetry={this.reset} />;
  }
}

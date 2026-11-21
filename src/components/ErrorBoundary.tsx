import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  failed: boolean;
}

/** Last line of defence: shows a reload prompt instead of a blank page if rendering crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The app crashed while rendering', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    // The language setting may be what failed, so this message is shown in both languages.
    return (
      <div className="boot" role="alert">
        <p>Something went wrong.</p>
        <p lang="ar" dir="rtl">
          حدث خطأ ما.
        </p>
        <button type="button" className="pill-button" onClick={() => window.location.reload()}>
          Reload / إعادة التحميل
        </button>
      </div>
    );
  }
}

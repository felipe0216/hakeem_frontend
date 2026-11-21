import { useEffect, useState } from 'react';
import type { PublicConfig } from '../shared/config';
import { AuthGate } from './auth/AuthGate';
import { ChatScreen } from './chat/ChatScreen';
import { loadRuntimeConfig } from './config/runtimeConfig';
import { I18nProvider } from './i18n/I18nProvider';

type State =
  | { status: 'loading' }
  | { status: 'ready'; config: PublicConfig }
  | { status: 'error' };

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadRuntimeConfig(controller.signal)
      .then((config) => setState({ status: 'ready', config }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Could not load settings', error);
        setState({ status: 'error' });
      });
    return () => controller.abort();
  }, [attempt]);

  if (state.status === 'loading') {
    return <div className="boot" aria-busy="true" />;
  }

  if (state.status === 'error') {
    // Settings failed to load, so the language is unknown: show both.
    return (
      <div className="boot" role="alert">
        <p>The app could not load its settings.</p>
        <p lang="ar" dir="rtl">
          تعذّر على التطبيق تحميل إعداداته.
        </p>
        <button
          type="button"
          className="pill-button"
          onClick={() => {
            setState({ status: 'loading' });
            setAttempt((value) => value + 1);
          }}
        >
          Try again / حاول مرة أخرى
        </button>
      </div>
    );
  }

  return (
    <I18nProvider defaultLanguage={state.config.defaultLanguage}>
      <AuthGate config={state.config}>
        {(session) => <ChatScreen config={state.config} session={session} />}
      </AuthGate>
    </I18nProvider>
  );
}

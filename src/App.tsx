import { useEffect, useState } from 'react';
import type { PublicConfig } from '../shared/config';
import { loadRuntimeConfig } from './config/runtimeConfig';

type State =
  | { status: 'loading' }
  | { status: 'ready'; config: PublicConfig }
  | { status: 'error'; message: string };

/** Placeholder shell. Replaced by the real interface in later items. */
export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    loadRuntimeConfig(controller.signal)
      .then((config) => setState({ status: 'ready', config }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      });
    return () => controller.abort();
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 32 }}>
      <h1>Hakeem</h1>
      {state.status === 'loading' && <p>Loading settings…</p>}
      {state.status === 'error' && (
        <p role="alert">Could not load settings from the server. {state.message}</p>
      )}
      {state.status === 'ready' && (
        <ul>
          <li>Agent: {state.config.agentTransport}</li>
          <li>Sign-in: {state.config.auth.enabled ? 'on' : 'off'}</li>
          <li>Default language: {state.config.defaultLanguage}</li>
        </ul>
      )}
    </main>
  );
}

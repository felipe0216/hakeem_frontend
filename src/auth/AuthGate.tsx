import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { PublicConfig } from '../../shared/config';
import { Header } from '../components/Header';
import { Logo } from '../components/Logo';
import { useI18n } from '../i18n/I18nProvider';
import { SceneLayer } from '../scene/SceneLayer';
import type { TransportIdentity } from '../transport/createTransport';
import type { AuthClient, SignedInUser } from './authClient';
import './auth.css';

export interface Session {
  user: SignedInUser;
  identity: TransportIdentity;
  signOut: () => void;
}

interface AuthGateProps {
  config: PublicConfig;
  /** Receives the session, or null when sign-in is switched off. */
  children: (session: Session | null) => ReactNode;
}

type State =
  | { status: 'starting' }
  | { status: 'signed-out'; failed: boolean }
  | { status: 'signed-in'; user: SignedInUser };

/** Shows the sign-in screen until the user has signed in. Does nothing when sign-in is off. */
export function AuthGate({ config, children }: AuthGateProps) {
  const { t, direction } = useI18n();
  const enabled = config.auth.enabled;
  const [state, setState] = useState<State>({ status: 'starting' });
  const [client, setClient] = useState<AuthClient | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void import('./authClient')
      .then(({ createAuthClient }) => createAuthClient(config.auth))
      .then(async (created) => {
        const user = await created.start();
        if (cancelled) return;
        setClient(created);
        setState(user ? { status: 'signed-in', user } : { status: 'signed-out', failed: false });
      })
      .catch((error: unknown) => {
        console.error('Sign-in could not start', error);
        if (!cancelled) setState({ status: 'signed-out', failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, config.auth]);

  const signIn = useCallback(() => {
    if (!client) {
      setState({ status: 'signed-out', failed: true });
      return;
    }
    client.signIn().catch((error: unknown) => {
      console.error('Sign-in failed', error);
      setState({ status: 'signed-out', failed: true });
    });
  }, [client]);

  const user = state.status === 'signed-in' ? state.user : null;
  const session = useMemo<Session | null>(() => {
    if (!user || !client) return null;
    return {
      user,
      identity: {
        userId: user.id,
        getIdToken: () => client.getIdToken(),
        exchangeToken: (card) => client.exchangeToken(card),
      },
      signOut: () => {
        client.signOut().catch((error: unknown) => {
          console.error('Sign-out failed', error);
        });
      },
    };
  }, [user, client]);

  if (!enabled) return children(null);
  if (session) return children(session);

  return (
    <div className="app" data-mode="chat">
      <SceneLayer mode="chat" thinking={state.status === 'starting'} rtl={direction === 'rtl'} />
      <Header mode="hero" demo={false} onNewChat={() => {}} />
      <main className="app-main">
        <section className="sign-in" aria-busy={state.status === 'starting'}>
          <Logo variant="lockup-on-dark" height={170} />
          {state.status === 'signed-out' && (
            <>
              <h1>{t('signInTitle')}</h1>
              <p>{t('signInBody')}</p>
              {state.failed && (
                <p className="sign-in-error" role="alert">
                  {t('signInFailed')}
                </p>
              )}
              <button type="button" className="primary-button" onClick={signIn}>
                {t('signInButton')}
              </button>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

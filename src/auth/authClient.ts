import {
  InteractionRequiredAuthError,
  PublicClientApplication,
  type AccountInfo,
} from '@azure/msal-browser';
import type { PublicConfig } from '../../shared/config';
import type { OAuthCardContent } from '../transport/activities';
import { scopeForExchange } from './scope';

export interface SignedInUser {
  /** Stable ID of the user in the company directory. */
  id: string;
  name: string;
  email: string;
}

export interface AuthClient {
  /** Finishes a sign-in that is in progress and returns the user, if any. */
  start(): Promise<SignedInUser | null>;
  /** Sends the browser to the company sign-in page. */
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Proves who the user is to this app's own server. */
  getIdToken(): Promise<string | null>;
  /** Answers the agent's sign-in request without showing a prompt. */
  exchangeToken(card: OAuthCardContent): Promise<string | null>;
}

function toUser(account: AccountInfo): SignedInUser {
  return {
    id: account.localAccountId,
    name: account.name ?? account.username,
    email: account.username,
  };
}

/** Wraps the Microsoft sign-in library. Only loaded when sign-in is switched on. */
export async function createAuthClient(config: PublicConfig['auth']): Promise<AuthClient> {
  const { tenantId, canvasClientId, tokenExchangeScope } = config;
  if (!tenantId || !canvasClientId || !tokenExchangeScope) {
    throw new Error('Sign-in is switched on but its settings are incomplete.');
  }

  const client = new PublicClientApplication({
    auth: {
      clientId: canvasClientId,
      authority: `https://login.microsoftonline.com/${tenantId}`,
      // Sign-in returns to a dedicated page that hands the result back to the app.
      redirectUri: `${window.location.origin}/redirect.html`,
      postLogoutRedirectUri: window.location.origin,
    },
    cache: { cacheLocation: 'sessionStorage' },
    // Do not keep the user waiting long when a silent sign-in gets no answer.
    system: { iframeBridgeTimeout: 6000 },
  });
  await client.initialize();

  const scopes = [tokenExchangeScope];
  const account = () => client.getActiveAccount() ?? client.getAllAccounts()[0] ?? null;

  return {
    async start() {
      const result = await client.handleRedirectPromise();
      if (result?.account) client.setActiveAccount(result.account);
      let current = account();
      if (!current) {
        // The user may already be signed in to Microsoft 365 in this browser.
        try {
          const silent = await client.ssoSilent({ scopes });
          current = silent.account;
        } catch {
          return null;
        }
      }
      client.setActiveAccount(current);
      return toUser(current);
    },

    signIn: () => client.loginRedirect({ scopes }),

    signOut: () => client.logoutRedirect({ account: account() }),

    async getIdToken() {
      const current = account();
      if (!current) return null;
      try {
        const result = await client.acquireTokenSilent({
          scopes: ['openid', 'profile'],
          account: current,
        });
        return result.idToken || null;
      } catch (error) {
        console.error('Could not refresh the ID token', error);
        return null;
      }
    },

    async exchangeToken(card) {
      const current = account();
      if (!current) return null;
      const scope = scopeForExchange(tokenExchangeScope, card.tokenExchangeResource?.uri);
      if (!scope) {
        console.warn(
          'The agent asked for a different scope than ENTRA_TOKEN_EXCHANGE_SCOPE; showing the sign-in prompt instead.',
        );
        return null;
      }
      try {
        const result = await client.acquireTokenSilent({ scopes: [scope], account: current });
        return result.accessToken || null;
      } catch (error) {
        if (!(error instanceof InteractionRequiredAuthError)) {
          console.error('Could not get a token for the agent', error);
        }
        return null;
      }
    },
  };
}

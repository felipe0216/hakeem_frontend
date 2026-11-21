import type { PublicConfig } from '../../shared/config';
import type { Activity } from './activities';
import type { DirectLineConnection, DirectLineToken } from './DirectLineTransport';

const USER_ID_KEY = 'hakeem.userId';
const TRUSTED_DIRECT_LINE_HOSTS = [
  'botframework.com',
  'botframework.azure.us',
  'botframework.azure.cn',
];
const REQUEST_TIMEOUT_MS = 15_000;

/** Direct Line user IDs must start with "dl_". */
function toUserId(raw: string): string {
  return `dl_${raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60)}`;
}

/** A stable ID for this browser, used when the user is not signed in. */
function browserUserId(): string {
  try {
    const stored = window.localStorage.getItem(USER_ID_KEY);
    if (stored?.startsWith('dl_')) return stored;
    const created = toUserId(crypto.randomUUID());
    window.localStorage.setItem(USER_ID_KEY, created);
    return created;
  } catch {
    return toUserId(crypto.randomUUID());
  }
}

/** Tokens are only ever sent to Microsoft's Direct Line hosts over HTTPS. */
export function trustedDirectLineDomain(candidate: string | undefined): string | undefined {
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    // Development builds may point at a local stand-in for Direct Line.
    if (import.meta.env?.DEV && url.hostname === 'localhost') {
      return url.href.replace(/\/+$/, '');
    }
    const trusted =
      url.protocol === 'https:' &&
      TRUSTED_DIRECT_LINE_HOSTS.some(
        (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
      );
    return trusted ? url.href.replace(/\/+$/, '') : undefined;
  } catch {
    return undefined;
  }
}

async function getJson(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object') throw new Error('Unexpected response.');
  return body as Record<string, unknown>;
}

/** Copilot Studio agents can live in a regional Direct Line service; ask which one. */
async function regionalDomain(tokenEndpoint: URL): Promise<string | undefined> {
  const apiVersion = tokenEndpoint.searchParams.get('api-version');
  if (!apiVersion) return undefined;
  const settingsUrl = new URL(
    `/powervirtualagents/regionalchannelsettings?api-version=${encodeURIComponent(apiVersion)}`,
    tokenEndpoint,
  );
  const settings = await getJson(settingsUrl.href);
  const directLine = (settings.channelUrlsById as Record<string, unknown> | undefined)?.directline;
  if (typeof directLine !== 'string') return undefined;
  return trustedDirectLineDomain(new URL('v3/directline', directLine).href);
}

export interface TokenOptions {
  config: PublicConfig;
  /** Stable ID of the signed-in user, when there is one. */
  signedInUserId?: string;
  /** Returns a token proving who the user is to this app's own server. */
  getIdToken?: () => Promise<string | null>;
}

/** Gets a Direct Line token from this app's server or from Copilot Studio's token endpoint. */
export async function getDirectLineToken(options: TokenOptions): Promise<DirectLineToken> {
  const { config } = options;

  if (config.directLineTokenViaServer) {
    const idToken = await options.getIdToken?.();
    const body = await getJson('/api/directline/token', {
      method: 'POST',
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
    });
    if (typeof body.token !== 'string' || typeof body.userId !== 'string') {
      throw new Error('The server returned an unexpected token response.');
    }
    return {
      token: body.token,
      userId: body.userId,
      domain: trustedDirectLineDomain(typeof body.domain === 'string' ? body.domain : undefined),
    };
  }

  if (!config.directLineTokenEndpoint) {
    throw new Error('No Direct Line token endpoint is configured.');
  }
  const endpoint = new URL(config.directLineTokenEndpoint);
  const [body, domain] = await Promise.all([
    getJson(endpoint.href),
    regionalDomain(endpoint).catch((error: unknown) => {
      console.warn('Could not read regional Direct Line settings; using the default.', error);
      return undefined;
    }),
  ]);
  if (typeof body.token !== 'string') {
    throw new Error('The token endpoint returned an unexpected response.');
  }
  return {
    token: body.token,
    userId: options.signedInUserId ? toUserId(options.signedInUserId) : browserUserId(),
    domain,
  };
}

/** Opens the Direct Line connection. The client library is loaded only when needed. */
export async function createDirectLineConnection(
  token: DirectLineToken,
): Promise<DirectLineConnection> {
  const { DirectLine } = await import('botframework-directlinejs');
  const client = new DirectLine({ token: token.token, domain: token.domain, webSocket: true });
  return {
    connectionStatus$: client.connectionStatus$,
    activity$: {
      subscribe: (next, error) =>
        client.activity$.subscribe((activity) => next(activity as unknown as Activity), error),
    },
    postActivity: (activity) => client.postActivity(activity as never),
    end: () => client.end(),
  };
}

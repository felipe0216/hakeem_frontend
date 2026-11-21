import type { PublicConfig } from '../../shared/config';

/** Settings for a preview build that has no server behind it: mock agent, no sign-in. */
const STATIC_DEMO_CONFIG: PublicConfig = {
  agentTransport: 'mock',
  directLineTokenEndpoint: null,
  directLineTokenViaServer: false,
  agentGreeting: false,
  auth: { enabled: false, tenantId: null, canvasClientId: null, tokenExchangeScope: null },
  defaultLanguage: 'en',
  history: { mode: 'browser', retentionDays: 90 },
};

/** Loads settings from the server. Called once at startup. */
export async function loadRuntimeConfig(signal?: AbortSignal): Promise<PublicConfig> {
  // Set VITE_STATIC_DEMO=true at build time to produce a server-less demo of the interface.
  if (import.meta.env.VITE_STATIC_DEMO === 'true') return STATIC_DEMO_CONFIG;
  const response = await fetch('/api/config', { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Settings request failed with status ${response.status}.`);
  }
  return (await response.json()) as PublicConfig;
}

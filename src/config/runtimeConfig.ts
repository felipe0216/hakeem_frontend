import type { PublicConfig } from '../../shared/config';

/** Loads settings from the server. Called once at startup. */
export async function loadRuntimeConfig(signal?: AbortSignal): Promise<PublicConfig> {
  const response = await fetch('/api/config', { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Settings request failed with status ${response.status}.`);
  }
  return (await response.json()) as PublicConfig;
}

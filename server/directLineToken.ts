import { randomUUID } from 'node:crypto';
import type { ServerConfig } from './config.js';

export interface DirectLineTokenResponse {
  token: string;
  conversationId: string;
  expiresIn: number;
  /** The user ID the token is bound to. Direct Line requires the "dl_" prefix. */
  userId: string;
  /** Direct Line base URL the browser must use with this token. */
  domain: string;
}

export class TokenIssueError extends Error {}

const REQUEST_TIMEOUT_MS = 10_000;

/** Direct Line user IDs bound to a token must start with "dl_" and stay reasonably short. */
export function directLineUserId(stableId?: string): string {
  const raw = stableId ?? randomUUID();
  return `dl_${raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60)}`;
}

/**
 * Swaps the Direct Line secret for a short-lived token bound to one user ID.
 * The secret never leaves the server.
 */
export async function issueDirectLineToken(
  config: ServerConfig,
  userId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<DirectLineTokenResponse> {
  if (!config.directLineSecret) throw new TokenIssueError('No Direct Line secret is configured.');

  let response: Response;
  try {
    response = await fetchImpl(`${config.directLineDomain}/tokens/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.directLineSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user: { id: userId } }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new TokenIssueError(
      `Direct Line could not be reached: ${error instanceof Error ? error.name : 'unknown error'}`,
    );
  }
  if (!response.ok) {
    throw new TokenIssueError(`Direct Line refused the request with status ${response.status}.`);
  }

  const body = (await response.json().catch(() => null)) as {
    token?: unknown;
    conversationId?: unknown;
    expires_in?: unknown;
  } | null;
  if (!body || typeof body.token !== 'string' || typeof body.conversationId !== 'string') {
    throw new TokenIssueError('Direct Line returned an unexpected response.');
  }
  return {
    token: body.token,
    conversationId: body.conversationId,
    expiresIn: typeof body.expires_in === 'number' ? body.expires_in : 1800,
    userId,
    domain: config.directLineDomain,
  };
}

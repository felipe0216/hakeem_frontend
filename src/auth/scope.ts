/** Scopes compare without regard to case or a trailing slash. */
function normalise(scope: string): string {
  return scope.trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * Decides which scope to request for the agent's sign-in request.
 *
 * The agent names the scope it wants. A token is only requested when that
 * matches the scope configured for this app, so the app can never be talked
 * into fetching a token for some other resource.
 */
export function scopeForExchange(
  configuredScope: string,
  requestedByAgent: string | undefined,
): string | null {
  if (!requestedByAgent) return configuredScope;
  return normalise(requestedByAgent) === normalise(configuredScope) ? configuredScope : null;
}

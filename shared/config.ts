/** Settings the browser is allowed to see. Never add a secret here. */
export interface PublicConfig {
  agentTransport: 'mock' | 'directline';
  /** Copilot Studio token endpoint, used when no Direct Line secret is configured. */
  directLineTokenEndpoint: string | null;
  /** True when the server holds a Direct Line secret and issues tokens itself. */
  directLineTokenViaServer: boolean;
  /** When true, the agent's greeting topic runs as soon as a conversation opens. */
  agentGreeting: boolean;
  auth: {
    enabled: boolean;
    tenantId: string | null;
    canvasClientId: string | null;
    tokenExchangeScope: string | null;
  };
  defaultLanguage: 'en' | 'ar';
  history: {
    /** "browser" keeps history on this device; "server" keeps it per signed-in user. */
    mode: 'off' | 'browser' | 'server';
    retentionDays: number;
  };
}

import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config.js';

describe('loadConfig', () => {
  it('defaults to the mock agent with sign-in off', () => {
    const config = loadConfig({});
    expect(config.public.agentTransport).toBe('mock');
    expect(config.public.auth.enabled).toBe(false);
    expect(config.public.defaultLanguage).toBe('en');
    expect(config.port).toBe(3001);
  });

  it('treats blank values as not set', () => {
    const config = loadConfig({ AGENT_TRANSPORT: '', DIRECTLINE_SECRET: '  ', PORT: '' });
    expect(config.public.agentTransport).toBe('mock');
    expect(config.directLineSecret).toBeNull();
  });

  it('rejects directline with no token endpoint and no secret', () => {
    expect(() => loadConfig({ AGENT_TRANSPORT: 'directline' })).toThrow(ConfigError);
  });

  it('rejects sign-in with missing Entra values and names each one', () => {
    expect(() => loadConfig({ AUTH_ENABLED: 'true' })).toThrow(
      /ENTRA_TENANT_ID[\s\S]*ENTRA_CANVAS_CLIENT_ID[\s\S]*ENTRA_TOKEN_EXCHANGE_SCOPE/,
    );
  });

  it('rejects unknown values', () => {
    expect(() => loadConfig({ AGENT_TRANSPORT: 'teams' })).toThrow(ConfigError);
    expect(() => loadConfig({ DEFAULT_LANGUAGE: 'fr' })).toThrow(ConfigError);
    expect(() => loadConfig({ DIRECTLINE_TOKEN_ENDPOINT: 'not a url' })).toThrow(ConfigError);
  });

  it('never exposes the Direct Line secret in public config', () => {
    const config = loadConfig({ AGENT_TRANSPORT: 'directline', DIRECTLINE_SECRET: 'top-secret' });
    expect(config.directLineSecret).toBe('top-secret');
    expect(config.public.directLineTokenViaServer).toBe(true);
    expect(JSON.stringify(config.public)).not.toContain('top-secret');
  });
});

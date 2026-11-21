import { describe, expect, it } from 'vitest';
import { scopeForExchange } from './scope';

describe('scopeForExchange', () => {
  const configured = 'api://1111/Hakeem.Access';

  it('uses the configured scope when the agent names none or the same one', () => {
    expect(scopeForExchange(configured, undefined)).toBe(configured);
    expect(scopeForExchange(configured, 'API://1111/hakeem.access/')).toBe(configured);
  });

  it('refuses a scope that differs from the configured one', () => {
    expect(scopeForExchange(configured, 'api://2222/Other')).toBeNull();
    expect(scopeForExchange(configured, 'https://graph.microsoft.com/.default')).toBeNull();
  });
});

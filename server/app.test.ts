import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

describe('server', () => {
  it('reports health', async () => {
    const response = await request(createApp(loadConfig({}))).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('serves public config without the secret', async () => {
    const config = loadConfig({ AGENT_TRANSPORT: 'directline', DIRECTLINE_SECRET: 'top-secret' });
    const response = await request(createApp(config)).get('/api/config');
    expect(response.status).toBe(200);
    expect(response.body.agentTransport).toBe('directline');
    expect(response.text).not.toContain('top-secret');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const response = await request(createApp(loadConfig({}))).get('/api/nope');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Not found' });
  });

  it('sets security headers', async () => {
    const response = await request(createApp(loadConfig({}))).get('/api/health');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});

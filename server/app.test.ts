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

describe('POST /api/directline/token', () => {
  const secretConfig = () =>
    loadConfig({ AGENT_TRANSPORT: 'directline', DIRECTLINE_SECRET: 'top-secret' });

  const fakeFetch = (status: number, body: unknown) => {
    const calls: { url: string; init: RequestInit }[] = [];
    const impl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(body), { status });
    }) as unknown as typeof fetch;
    return { impl, calls };
  };

  it('is not available without a secret', async () => {
    const response = await request(createApp(loadConfig({}))).post('/api/directline/token');
    expect(response.status).toBe(404);
  });

  it('exchanges the secret for a token bound to a dl_ user and hides the secret', async () => {
    const { impl, calls } = fakeFetch(200, {
      token: 'tok',
      conversationId: 'c1',
      expires_in: 3600,
    });
    const response = await request(createApp(secretConfig(), { fetchImpl: impl })).post(
      '/api/directline/token',
    );
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ token: 'tok', conversationId: 'c1', expiresIn: 3600 });
    expect(response.body.userId).toMatch(/^dl_/);
    expect(response.text).not.toContain('top-secret');
    expect(calls[0]!.url).toBe('https://directline.botframework.com/v3/directline/tokens/generate');
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe(
      'Bearer top-secret',
    );
    expect(JSON.parse(calls[0]!.init.body as string).user.id).toBe(response.body.userId);
  });

  it('returns 502 without details when Direct Line refuses', async () => {
    const { impl } = fakeFetch(403, { error: 'bad secret top-secret' });
    const response = await request(createApp(secretConfig(), { fetchImpl: impl })).post(
      '/api/directline/token',
    );
    expect(response.status).toBe(502);
    expect(response.text).not.toContain('top-secret');
  });

  it('returns 502 when the response has no token', async () => {
    const { impl } = fakeFetch(200, { nope: true });
    const response = await request(createApp(secretConfig(), { fetchImpl: impl })).post(
      '/api/directline/token',
    );
    expect(response.status).toBe(502);
  });

  it('rejects requests from other sites', async () => {
    const { impl } = fakeFetch(200, { token: 'tok', conversationId: 'c1' });
    const response = await request(createApp(secretConfig(), { fetchImpl: impl }))
      .post('/api/directline/token')
      .set('Sec-Fetch-Site', 'cross-site');
    expect(response.status).toBe(403);
  });

  it('limits how often tokens can be requested', async () => {
    const { impl } = fakeFetch(200, { token: 'tok', conversationId: 'c1' });
    const app = createApp(secretConfig(), { fetchImpl: impl });
    let last = 200;
    for (let index = 0; index < 22; index += 1) {
      last = (await request(app).post('/api/directline/token')).status;
    }
    expect(last).toBe(429);
  });
});

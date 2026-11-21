import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { TokenVerifier } from '../auth.js';
import { loadConfig } from '../config.js';
import { MemoryHistoryStore } from './memoryStore.js';
import { isExpired } from './store.js';

const config = (extra: Record<string, string> = {}) =>
  loadConfig({
    AUTH_ENABLED: 'true',
    ENTRA_TENANT_ID: 't',
    ENTRA_CANVAS_CLIENT_ID: 'c',
    ENTRA_TOKEN_EXCHANGE_SCOPE: 'api://x/s',
    HISTORY_STORE: 'azure-table',
    HISTORY_TABLE_ENDPOINT: 'https://acct.table.core.windows.net',
    ...extra,
  });

// Test tokens are just the user's ID.
const verifyToken: TokenVerifier = async (token) => {
  if (!token.startsWith('user-')) throw new Error('bad token');
  return { id: token };
};

function setup(extra?: Record<string, string>) {
  const store = new MemoryHistoryStore();
  const app = createApp(config(extra), { verifyToken, historyStore: store });
  const as = (user: string) => ({
    get: (path: string) => request(app).get(path).set('Authorization', `Bearer ${user}`),
    put: (path: string, body: unknown) =>
      request(app)
        .put(path)
        .set('Authorization', `Bearer ${user}`)
        .send(body as object),
    delete: (path: string) => request(app).delete(path).set('Authorization', `Bearer ${user}`),
  });
  return { app, store, as };
}

const body = {
  title: 'Sales by region',
  messages: [
    { id: 'u1', role: 'user', text: 'Show sales', citations: [] },
    { id: 'a1', role: 'agent', text: 'Here you go', citations: [{ id: '1', title: 'Doc' }] },
  ],
};
const ID = 'conv-0001';

describe('history API', () => {
  it('requires sign-in', async () => {
    const { app } = setup();
    expect((await request(app).get('/api/history')).status).toBe(401);
    expect((await request(app).put(`/api/history/${ID}`).send(body)).status).toBe(401);
  });

  it('saves, lists, reads and deletes a conversation', async () => {
    const { as } = setup();
    const alice = as('user-alice');
    expect((await alice.put(`/api/history/${ID}`, body)).status).toBe(204);

    const list = await alice.get('/api/history');
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ id: ID, title: 'Sales by region' });
    expect(list.headers['cache-control']).toBe('no-store');

    const read = await alice.get(`/api/history/${ID}`);
    expect(read.body.messages).toEqual(body.messages);

    expect((await alice.delete(`/api/history/${ID}`)).status).toBe(204);
    expect((await alice.get(`/api/history/${ID}`)).status).toBe(404);
  });

  it("never shows one user another user's conversations", async () => {
    const { as } = setup();
    await as('user-alice').put(`/api/history/${ID}`, body);
    const bob = as('user-bob');
    expect((await bob.get('/api/history')).body).toEqual([]);
    expect((await bob.get(`/api/history/${ID}`)).status).toBe(404);
    await bob.delete(`/api/history/${ID}`);
    expect((await as('user-alice').get(`/api/history/${ID}`)).status).toBe(200);
  });

  it('rejects malformed input', async () => {
    const alice = setup().as('user-alice');
    const cases: [string, unknown][] = [
      ['/api/history/short', body],
      ['/api/history/bad%2Fid%2F..%2Fx', body],
      [`/api/history/${ID}`, { title: '', messages: body.messages }],
      [`/api/history/${ID}`, { title: 'x', messages: [] }],
      [
        `/api/history/${ID}`,
        { title: 'x', messages: [{ id: 'm', role: 'system', text: 'x', citations: [] }] },
      ],
      [
        `/api/history/${ID}`,
        {
          title: 'x',
          messages: [{ id: 'm', role: 'user', text: 'x'.repeat(60_001), citations: [] }],
        },
      ],
      [`/api/history/${ID}`, { title: 'x'.repeat(121), messages: body.messages }],
      [`/api/history/${ID}`, 'not json'],
    ];
    for (const [path, payload] of cases) {
      expect((await alice.put(path, payload)).status, path).toBe(400);
    }
  });

  it('ignores a client-supplied time and stamps its own', async () => {
    const { as, store } = setup();
    await as('user-alice').put(`/api/history/${ID}`, {
      ...body,
      updatedAt: '1999-01-01T00:00:00Z',
    });
    const saved = await store.get('user-alice', ID);
    expect(new Date(saved!.updatedAt).getFullYear()).toBeGreaterThan(2020);
  });

  it('deletes conversations past the retention period', async () => {
    const { as, store } = setup({ HISTORY_RETENTION_DAYS: '30' });
    const old = new Date(Date.now() - 31 * 86_400_000).toISOString();
    await store.save('user-alice', { id: 'conv-old1', title: 'Old', updatedAt: old, messages: [] });
    expect((await as('user-alice').get('/api/history/conv-old1')).status).toBe(404);
    expect((await as('user-alice').get('/api/history')).body).toEqual([]);
    expect(await store.get('user-alice', 'conv-old1')).toBeNull();
  });

  it('keeps only the newest 100 conversations per user', async () => {
    const { as, store } = setup();
    for (let index = 0; index < 100; index += 1) {
      await store.save('user-alice', {
        id: `conv-${String(index).padStart(4, '0')}`,
        title: 't',
        updatedAt: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
        messages: [],
      });
    }
    await as('user-alice').put('/api/history/conv-newest', body);
    const list = (await as('user-alice').get('/api/history')).body as { id: string }[];
    expect(list).toHaveLength(100);
    expect(list[0]!.id).toBe('conv-newest');
    expect(list.some((entry) => entry.id === 'conv-0099')).toBe(false);
  });

  it('is not mounted when history is not kept on the server', async () => {
    const app = createApp(loadConfig({}), { historyStore: new MemoryHistoryStore() });
    expect((await request(app).get('/api/history')).status).toBe(404);
  });
});

describe('isExpired', () => {
  it('treats unreadable dates as expired', () => {
    expect(isExpired('nonsense', 30)).toBe(true);
    expect(isExpired(new Date().toISOString(), 30)).toBe(false);
  });
});

describe('history settings', () => {
  it('requires sign-in and an endpoint for azure-table', () => {
    expect(() => loadConfig({ HISTORY_STORE: 'azure-table' })).toThrow(
      /AUTH_ENABLED[\s\S]*HISTORY_TABLE_ENDPOINT/,
    );
  });

  it('defaults to browser history kept for 90 days', () => {
    expect(loadConfig({}).public.history).toEqual({ mode: 'browser', retentionDays: 90 });
  });
});

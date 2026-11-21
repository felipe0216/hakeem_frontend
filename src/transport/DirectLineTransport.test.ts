import { describe, expect, it, vi } from 'vitest';
import type { Activity } from './activities';
import {
  DirectLineTransport,
  type DirectLineConnection,
  type DirectLineDependencies,
} from './DirectLineTransport';
import type { AgentEvent } from './types';

function fakeConnection() {
  let onStatus: (status: number) => void = () => {};
  let onActivity: (activity: Activity) => void = () => {};
  const posted: Record<string, unknown>[] = [];
  let nextId: string | Error = 'ok';
  const connection: DirectLineConnection = {
    connectionStatus$: {
      subscribe(next) {
        onStatus = next;
        return { unsubscribe: () => (onStatus = () => {}) };
      },
    },
    activity$: {
      subscribe(next) {
        onActivity = next;
        return { unsubscribe: () => (onActivity = () => {}) };
      },
    },
    postActivity(activity) {
      posted.push(activity);
      return {
        subscribe(next, error) {
          if (nextId instanceof Error) error(nextId);
          else next(nextId);
          return { unsubscribe() {} };
        },
      };
    },
    end: vi.fn(),
  };
  return {
    connection,
    posted,
    status: (value: number) => onStatus(value),
    activity: (value: Activity) => onActivity(value),
    failNextWith: (value: string | Error) => (nextId = value),
  };
}

async function setup(overrides: Partial<DirectLineDependencies> = {}) {
  const fake = fakeConnection();
  const transport = new DirectLineTransport({
    getToken: async () => ({ token: 't', userId: 'dl_user' }),
    createConnection: async () => fake.connection,
    language: 'en',
    greeting: false,
    ...overrides,
  });
  const events: AgentEvent[] = [];
  transport.subscribe((event) => events.push(event));
  const connecting = transport.connect();
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { fake, transport, events, connecting };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('DirectLineTransport', () => {
  it('connects when the connection comes online', async () => {
    const { fake, events, connecting } = await setup();
    fake.status(1);
    fake.status(2);
    await connecting;
    expect(events.map((event) => event.type === 'status' && event.status)).toEqual([
      'connecting',
      'connecting',
      'connected',
    ]);
  });

  it('rejects and reports an error when the connection fails', async () => {
    const { fake, events, connecting } = await setup();
    fake.status(4);
    await expect(connecting).rejects.toThrow();
    expect(events.at(-1)).toEqual({ type: 'status', status: 'error' });
  });

  it('rejects when the connection never comes online', async () => {
    const { connecting } = await setup({ connectTimeoutMs: 5 });
    await expect(connecting).rejects.toThrow(/Timed out/);
  });

  it('reports reconnecting after a drop', async () => {
    const { fake, events, connecting } = await setup();
    fake.status(2);
    await connecting;
    fake.status(1);
    fake.status(2);
    expect(events.slice(-2)).toEqual([
      { type: 'status', status: 'reconnecting' },
      { type: 'status', status: 'connected' },
    ]);
  });

  it('sends messages as the user with the current language', async () => {
    const { fake, transport, connecting } = await setup();
    fake.status(2);
    await connecting;
    transport.setLanguage('ar');
    await transport.send('مرحبا');
    expect(fake.posted[0]).toMatchObject({
      type: 'message',
      text: 'مرحبا',
      locale: 'ar-SA',
      from: { id: 'dl_user', role: 'user' },
    });
  });

  it('rejects sends that were not delivered or made before connecting', async () => {
    const { fake, transport, connecting } = await setup();
    await expect(transport.send('early')).rejects.toThrow();
    fake.status(2);
    await connecting;
    fake.failNextWith('retry');
    await expect(transport.send('x')).rejects.toThrow();
    fake.failNextWith(new Error('boom'));
    await expect(transport.send('x')).rejects.toThrow('boom');
  });

  it('only asks for the greeting when configured', async () => {
    const quiet = await setup();
    quiet.fake.status(2);
    await quiet.connecting;
    expect(quiet.fake.posted).toEqual([]);

    const greeting = await setup({ greeting: true });
    greeting.fake.status(2);
    await greeting.connecting;
    expect(greeting.fake.posted[0]).toMatchObject({ type: 'event', name: 'startConversation' });
  });

  it('passes agent replies through and ignores echoes', async () => {
    const { fake, events, connecting } = await setup();
    fake.status(2);
    await connecting;
    fake.activity({ type: 'message', id: 'u', text: 'hi', from: { id: 'dl_user' } });
    fake.activity({ type: 'message', id: 'a', text: 'Hello', from: { id: 'bot', role: 'bot' } });
    expect(events.at(-1)).toMatchObject({ type: 'message', message: { id: 'a', text: 'Hello' } });
    expect(events.filter((event) => event.type === 'message')).toHaveLength(1);
  });

  const signInActivity: Activity = {
    type: 'message',
    id: 's',
    from: { id: 'bot', role: 'bot' },
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.oauth',
        content: {
          connectionName: 'conn',
          tokenExchangeResource: { id: 'res' },
          buttons: [{ type: 'signin', value: 'https://login.example/x' }],
        },
      },
    ],
  };

  it('answers a sign-in request silently when a token is available', async () => {
    const exchangeToken = vi.fn(async () => 'user-token');
    const { fake, events, connecting } = await setup({ exchangeToken });
    fake.status(2);
    await connecting;
    fake.activity(signInActivity);
    await flush();
    expect(fake.posted[0]).toMatchObject({
      type: 'invoke',
      name: 'signin/tokenExchange',
      value: { id: 'res', connectionName: 'conn', token: 'user-token' },
    });
    expect(events.some((event) => event.type === 'signin')).toBe(false);
  });

  it('falls back to a visible sign-in prompt when silent sign-in is not possible', async () => {
    for (const exchangeToken of [
      undefined,
      async () => null,
      async () => Promise.reject(new Error('x')),
    ]) {
      const { fake, events, connecting } = await setup({ exchangeToken });
      fake.status(2);
      await connecting;
      fake.activity(signInActivity);
      await flush();
      expect(events.at(-1)).toEqual({ type: 'signin', url: 'https://login.example/x' });
    }
  });

  it('falls back when the agent rejects the exchanged token', async () => {
    const { fake, events, connecting } = await setup({ exchangeToken: async () => 'user-token' });
    fake.status(2);
    await connecting;
    fake.failNextWith('retry');
    fake.activity(signInActivity);
    await flush();
    expect(events.at(-1)).toEqual({ type: 'signin', url: 'https://login.example/x' });
  });

  it('closes the connection once and goes quiet after end()', async () => {
    const { fake, transport, events, connecting } = await setup();
    fake.status(2);
    await connecting;
    transport.end();
    transport.end();
    expect(fake.connection.end).toHaveBeenCalledTimes(1);
    const count = events.length;
    fake.activity({ type: 'message', id: 'late', text: 'late', from: { id: 'bot' } });
    expect(events).toHaveLength(count);
    await expect(transport.send('x')).rejects.toThrow();
  });
});

import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../chat/chatState';
import { BrowserHistoryClient, titleFor, toSavedMessages } from './historyClient';

class FakeStorage implements Storage {
  private data = new Map<string, string>();
  quota = Infinity;
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    if (value.length > this.quota) throw new DOMException('full', 'QuotaExceededError');
    this.data.set(key, value);
  }
}

const message = (id: string, role: 'user' | 'agent', text: string) => ({
  id,
  role,
  text,
  citations: [],
});
const chat = (overrides: Partial<ChatMessage>): ChatMessage => ({
  id: 'x',
  role: 'agent',
  text: 'text',
  streaming: false,
  citations: [],
  suggestedActions: [],
  cards: [],
  ...overrides,
});

describe('toSavedMessages', () => {
  it('keeps finished user and agent messages only', () => {
    const saved = toSavedMessages([
      chat({ id: 'u', role: 'user', text: 'Hi' }),
      chat({ id: 'a', text: 'Hello', suggestedActions: ['More'] }),
      chat({ id: 's', text: 'partial', streaming: true }),
      chat({ id: 'n', role: 'notice', text: '', notice: 'error' }),
      chat({ id: 'e', text: '   ' }),
    ]);
    expect(saved).toEqual([message('u', 'user', 'Hi'), message('a', 'agent', 'Hello')]);
  });
});

describe('titleFor', () => {
  it('uses the first user message, flattened and shortened', () => {
    expect(
      titleFor([message('a', 'agent', 'Welcome'), message('u', 'user', '  Show\nsales  ')]),
    ).toBe('Show sales');
    expect(titleFor([message('u', 'user', 'x'.repeat(500))])).toHaveLength(120);
  });
});

describe('BrowserHistoryClient', () => {
  it('saves, lists newest first, reads and removes', async () => {
    const client = new BrowserHistoryClient('u1', 90, new FakeStorage());
    await client.save('c1', [message('u', 'user', 'First')]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await client.save('c2', [message('u', 'user', 'Second')]);
    expect((await client.list()).map((entry) => entry.title)).toEqual(['Second', 'First']);
    expect((await client.get('c1'))?.messages).toHaveLength(1);
    await client.remove('c1');
    expect(await client.get('c1')).toBeNull();
  });

  it('updates a conversation in place instead of duplicating it', async () => {
    const client = new BrowserHistoryClient('u1', 90, new FakeStorage());
    await client.save('c1', [message('u', 'user', 'Hi')]);
    await client.save('c1', [message('u', 'user', 'Hi'), message('a', 'agent', 'Hello')]);
    expect(await client.list()).toHaveLength(1);
    expect((await client.get('c1'))?.messages).toHaveLength(2);
  });

  it('keeps users apart', async () => {
    const storage = new FakeStorage();
    await new BrowserHistoryClient('alice', 90, storage).save('c1', [message('u', 'user', 'Hi')]);
    expect(await new BrowserHistoryClient('bob', 90, storage).list()).toEqual([]);
  });

  it('drops conversations past retention and survives corrupt data', async () => {
    const storage = new FakeStorage();
    const old = new Date(Date.now() - 100 * 86_400_000).toISOString();
    storage.setItem(
      'hakeem.history.u1',
      JSON.stringify([
        { id: 'old', title: 'Old', updatedAt: old, messages: [] },
        { junk: true },
        null,
      ]),
    );
    expect(await new BrowserHistoryClient('u1', 90, storage).list()).toEqual([]);
    storage.setItem('hakeem.history.u1', '{not json');
    expect(await new BrowserHistoryClient('u1', 90, storage).list()).toEqual([]);
  });

  it('drops the oldest conversations when storage is full', async () => {
    const storage = new FakeStorage();
    const client = new BrowserHistoryClient('u1', 90, storage);
    for (let index = 0; index < 6; index += 1) {
      await client.save(`c${index}`, [message('u', 'user', `Message ${index} ${'x'.repeat(200)}`)]);
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    storage.quota = 900;
    await client.save('newest', [message('u', 'user', 'Newest')]);
    const list = await client.list();
    expect(list[0]!.id).toBe('newest');
    expect(list.length).toBeLessThan(7);
  });
});

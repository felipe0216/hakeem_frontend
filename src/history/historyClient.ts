import type { PublicConfig } from '../../shared/config';
import {
  HISTORY_LIMITS,
  type ConversationSummary,
  type SavedConversation,
  type SavedMessage,
} from '../../shared/history';
import type { ChatMessage } from '../chat/chatState';

export interface HistoryClient {
  list(): Promise<ConversationSummary[]>;
  get(id: string): Promise<SavedConversation | null>;
  save(id: string, messages: SavedMessage[]): Promise<void>;
  remove(id: string): Promise<void>;
}

/** Keeps only finished user and agent messages, trimmed to the shared limits. */
export function toSavedMessages(messages: ChatMessage[]): SavedMessage[] {
  return messages
    .filter(
      (message) =>
        (message.role === 'user' || message.role === 'agent') &&
        !message.streaming &&
        message.text.trim() !== '',
    )
    .slice(-HISTORY_LIMITS.maxMessages)
    .map((message) => ({
      id: message.id.slice(0, 500),
      role: message.role as 'user' | 'agent',
      text: message.text.slice(0, HISTORY_LIMITS.maxTextLength),
      citations: message.citations.slice(0, HISTORY_LIMITS.maxCitations).map((citation) => ({
        id: citation.id.slice(0, 500),
        title: citation.title.slice(0, 500),
        url: citation.url?.slice(0, 2000),
        snippet: citation.snippet?.slice(0, 2000),
      })),
    }));
}

export function fromSavedMessages(messages: SavedMessage[]): ChatMessage[] {
  return messages.map((message) => ({
    ...message,
    streaming: false,
    suggestedActions: [],
    cards: [],
  }));
}

export function titleFor(messages: SavedMessage[]): string {
  const first = messages.find((message) => message.role === 'user') ?? messages[0];
  const text = (first?.text ?? '').replace(/\s+/g, ' ').trim();
  return text.slice(0, HISTORY_LIMITS.maxTitleLength) || '…';
}

export function newConversationId(): string {
  return crypto.randomUUID();
}

function isFresh(updatedAt: string, retentionDays: number): boolean {
  const time = Date.parse(updatedAt);
  return !Number.isNaN(time) && Date.now() - time <= retentionDays * 86_400_000;
}

/** Keeps history in this browser only. Nothing leaves the device. */
export class BrowserHistoryClient implements HistoryClient {
  private readonly key: string;

  constructor(
    userKey: string,
    private readonly retentionDays: number,
    private readonly storage: Storage = window.localStorage,
  ) {
    this.key = `hakeem.history.${userKey}`;
  }

  private read(): SavedConversation[] {
    try {
      const parsed: unknown = JSON.parse(this.storage.getItem(this.key) ?? '[]');
      if (!Array.isArray(parsed)) return [];
      return (parsed as SavedConversation[])
        .filter(
          (entry) =>
            entry &&
            typeof entry.id === 'string' &&
            typeof entry.title === 'string' &&
            typeof entry.updatedAt === 'string' &&
            Array.isArray(entry.messages) &&
            isFresh(entry.updatedAt, this.retentionDays),
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, HISTORY_LIMITS.maxConversations);
    } catch {
      return [];
    }
  }

  /** Writes the list, dropping the oldest conversations if the browser's storage is full. */
  private write(conversations: SavedConversation[]): void {
    let remaining = conversations;
    while (true) {
      try {
        this.storage.setItem(this.key, JSON.stringify(remaining));
        return;
      } catch (error) {
        if (remaining.length <= 1) throw error;
        remaining = remaining.slice(0, Math.ceil(remaining.length / 2));
      }
    }
  }

  async list() {
    return this.read().map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
  }

  async get(id: string) {
    return this.read().find((entry) => entry.id === id) ?? null;
  }

  async save(id: string, messages: SavedMessage[]) {
    if (messages.length === 0) return;
    const others = this.read().filter((entry) => entry.id !== id);
    this.write([
      { id, title: titleFor(messages), updatedAt: new Date().toISOString(), messages },
      ...others,
    ]);
  }

  async remove(id: string) {
    this.write(this.read().filter((entry) => entry.id !== id));
  }
}

/** Keeps history on the server, per signed-in user. */
export class ServerHistoryClient implements HistoryClient {
  constructor(private readonly getIdToken: () => Promise<string | null>) {}

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await this.getIdToken();
    if (!token) throw new Error('Not signed in.');
    return fetch(`/api/history${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
  }

  async list() {
    const response = await this.request('');
    if (!response.ok) throw new Error(`History request failed with status ${response.status}.`);
    return (await response.json()) as ConversationSummary[];
  }

  async get(id: string) {
    const response = await this.request(`/${encodeURIComponent(id)}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`History request failed with status ${response.status}.`);
    return (await response.json()) as SavedConversation;
  }

  async save(id: string, messages: SavedMessage[]) {
    if (messages.length === 0) return;
    const response = await this.request(`/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: titleFor(messages), messages }),
    });
    if (!response.ok) throw new Error(`History save failed with status ${response.status}.`);
  }

  async remove(id: string) {
    const response = await this.request(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!response.ok) throw new Error(`History delete failed with status ${response.status}.`);
  }
}

export function createHistoryClient(
  config: PublicConfig,
  user: { id: string; getIdToken: () => Promise<string | null> } | null,
): HistoryClient | null {
  switch (config.history.mode) {
    case 'off':
      return null;
    case 'browser':
      return new BrowserHistoryClient(user?.id ?? 'anonymous', config.history.retentionDays);
    case 'server':
      return user ? new ServerHistoryClient(user.getIdToken) : null;
  }
}

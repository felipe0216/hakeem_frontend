import type { SavedConversation } from '../../shared/history.js';
import type { HistoryStore } from './store.js';

/** Keeps history in memory. For tests and local development only: it is lost on restart. */
export class MemoryHistoryStore implements HistoryStore {
  private users = new Map<string, Map<string, SavedConversation>>();

  async list(userId: string) {
    return [...(this.users.get(userId)?.values() ?? [])].map(({ id, title, updatedAt }) => ({
      id,
      title,
      updatedAt,
    }));
  }

  async get(userId: string, id: string) {
    return this.users.get(userId)?.get(id) ?? null;
  }

  async save(userId: string, conversation: SavedConversation) {
    const conversations = this.users.get(userId) ?? new Map<string, SavedConversation>();
    conversations.set(conversation.id, structuredClone(conversation));
    this.users.set(userId, conversations);
  }

  async delete(userId: string, id: string) {
    this.users.get(userId)?.delete(id);
  }
}

import { z } from 'zod';
import {
  HISTORY_LIMITS,
  type ConversationSummary,
  type SavedConversation,
} from '../../shared/history.js';

/** Where conversations are kept. Every method is scoped to one user. */
export interface HistoryStore {
  list(userId: string): Promise<ConversationSummary[]>;
  get(userId: string, id: string): Promise<SavedConversation | null>;
  save(userId: string, conversation: SavedConversation): Promise<void>;
  delete(userId: string, id: string): Promise<void>;
}

/** IDs become storage keys, so only a safe, short alphabet is allowed. */
export const conversationId = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

const shortText = z.string().max(500);

export const conversationBody = z.object({
  title: z.string().trim().min(1).max(HISTORY_LIMITS.maxTitleLength),
  messages: z
    .array(
      z.object({
        id: shortText,
        role: z.enum(['user', 'agent']),
        text: z.string().max(HISTORY_LIMITS.maxTextLength),
        citations: z
          .array(
            z.object({
              id: shortText,
              title: shortText,
              url: z.string().max(2000).optional(),
              snippet: z.string().max(2000).optional(),
            }),
          )
          .max(HISTORY_LIMITS.maxCitations),
      }),
    )
    .min(1)
    .max(HISTORY_LIMITS.maxMessages),
});

export function isExpired(updatedAt: string, retentionDays: number, now = Date.now()): boolean {
  const time = Date.parse(updatedAt);
  return Number.isNaN(time) || now - time > retentionDays * 86_400_000;
}

/** A saved message. Only finished user and agent messages are kept. */
export interface SavedMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  citations: { id: string; title: string; url?: string; snippet?: string }[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  /** ISO 8601 time of the last change. */
  updatedAt: string;
}

export interface SavedConversation extends ConversationSummary {
  messages: SavedMessage[];
}

/** Limits enforced by both the browser and the server. */
export const HISTORY_LIMITS = {
  maxConversations: 100,
  maxMessages: 400,
  maxTextLength: 60_000,
  maxTitleLength: 120,
  maxCitations: 50,
} as const;

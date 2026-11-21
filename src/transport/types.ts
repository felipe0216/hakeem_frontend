import type { Language } from '../i18n/I18nProvider';

export interface Citation {
  id: string;
  title: string;
  url?: string;
  snippet?: string;
}

/** A finished reply from the agent. */
export interface AgentMessage {
  id: string;
  text: string;
  citations: Citation[];
  suggestedActions: string[];
  /** Adaptive Card payloads, rendered as-is. */
  cards: unknown[];
}

export type ConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'ended'
  | 'error';

export type AgentEvent =
  | { type: 'status'; status: ConnectionStatus }
  /** The agent is working on a reply. `label` is an optional progress note from the agent. */
  | { type: 'typing'; label?: string }
  /** Partial reply. `text` is everything received so far for message `id`. */
  | { type: 'stream'; id: string; text: string }
  | { type: 'message'; message: AgentMessage }
  /** The agent wants the user to sign in and silent sign-in was not possible. */
  | { type: 'signin'; url?: string }
  | { type: 'error'; detail?: string };

export type AgentListener = (event: AgentEvent) => void;

/**
 * The only contract the chat UI knows about. MockTransport and
 * DirectLineTransport both implement it.
 */
export interface AgentTransport {
  /** Opens a conversation. Resolves once messages can be sent. */
  connect(): Promise<void>;
  /** Sends a user message. Rejects if it could not be delivered. */
  send(text: string): Promise<void>;
  /** Sends the data from a submitted Adaptive Card. */
  submitCard(data: unknown): Promise<void>;
  /** Language to tag outgoing messages with. */
  setLanguage(language: Language): void;
  subscribe(listener: AgentListener): () => void;
  /** Closes the conversation and releases resources. Safe to call twice. */
  end(): void;
}

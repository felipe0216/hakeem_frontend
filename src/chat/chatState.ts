import type { AgentEvent, Citation, ConnectionStatus } from '../transport/types';

export interface ChatMessage {
  id: string;
  role: 'user' | 'agent' | 'notice';
  text: string;
  /** Agent reply still arriving. */
  streaming: boolean;
  citations: Citation[];
  suggestedActions: string[];
  cards: unknown[];
  /** Notice kinds are translated when shown, so the text follows the language toggle. */
  notice?: 'error' | 'send-failed' | 'signin' | 'resumed';
  signInUrl?: string;
}

export interface ChatState {
  messages: ChatMessage[];
  status: ConnectionStatus;
  /** Waiting for the agent and nothing has streamed yet. */
  thinking: boolean;
  /** Progress note from the agent, shown while thinking. */
  thinkingLabel?: string;
}

export const initialChatState: ChatState = { messages: [], status: 'idle', thinking: false };

export type ChatAction =
  | { type: 'agent-event'; event: AgentEvent }
  | { type: 'user-message'; id: string; text: string }
  | { type: 'send-failed'; id: string }
  | { type: 'card-submitted' }
  | { type: 'timeout' }
  | { type: 'load'; messages: ChatMessage[] }
  | { type: 'reset' };

function blank(id: string, role: ChatMessage['role']): ChatMessage {
  return { id, role, text: '', streaming: false, citations: [], suggestedActions: [], cards: [] };
}

function upsert(messages: ChatMessage[], next: ChatMessage): ChatMessage[] {
  const index = messages.findIndex((message) => message.id === next.id);
  if (index === -1) return [...messages, next];
  const copy = [...messages];
  copy[index] = next;
  return copy;
}

/** Old suggestions disappear once the conversation moves on. */
function clearSuggestions(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((message) =>
    message.suggestedActions.length > 0 ? { ...message, suggestedActions: [] } : message,
  );
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'reset':
      return initialChatState;

    case 'load':
      return {
        ...state,
        thinking: false,
        messages: [...action.messages, { ...blank('resumed', 'notice'), notice: 'resumed' }],
      };

    case 'card-submitted':
      return { ...state, thinking: true, thinkingLabel: undefined };

    case 'user-message':
      return {
        ...state,
        thinking: true,
        thinkingLabel: undefined,
        messages: [
          ...clearSuggestions(state.messages),
          { ...blank(action.id, 'user'), text: action.text },
        ],
      };

    case 'send-failed':
      return {
        ...state,
        thinking: false,
        messages: [
          ...state.messages,
          { ...blank(`${action.id}-failed`, 'notice'), notice: 'send-failed' },
        ],
      };

    case 'timeout':
      if (!state.thinking) return state;
      return {
        ...state,
        thinking: false,
        messages: [
          ...state.messages,
          { ...blank(`timeout-${Date.now()}`, 'notice'), notice: 'error' },
        ],
      };

    case 'agent-event': {
      const { event } = action;
      switch (event.type) {
        case 'status':
          return {
            ...state,
            status: event.status,
            thinking: event.status === 'ended' || event.status === 'error' ? false : state.thinking,
          };
        case 'typing':
          // Ignore typing that arrives while a reply is already streaming.
          if (state.messages.some((message) => message.streaming)) return state;
          return { ...state, thinking: true, thinkingLabel: event.label ?? state.thinkingLabel };
        case 'stream':
          return {
            ...state,
            thinking: false,
            messages: upsert(state.messages, {
              ...blank(event.id, 'agent'),
              text: event.text,
              streaming: true,
            }),
          };
        case 'message':
          return {
            ...state,
            thinking: false,
            messages: upsert(state.messages, {
              ...blank(event.message.id, 'agent'),
              text: event.message.text,
              citations: event.message.citations,
              suggestedActions: event.message.suggestedActions,
              cards: event.message.cards,
            }),
          };
        case 'signin':
          return {
            ...state,
            thinking: false,
            messages: [
              ...state.messages,
              {
                ...blank(`signin-${Date.now()}`, 'notice'),
                notice: 'signin',
                signInUrl: event.url,
              },
            ],
          };
        case 'error':
          return {
            ...state,
            thinking: false,
            messages: [
              ...state.messages.map((message) =>
                message.streaming ? { ...message, streaming: false } : message,
              ),
              { ...blank(`error-${Date.now()}`, 'notice'), notice: 'error' },
            ],
          };
      }
    }
  }
}

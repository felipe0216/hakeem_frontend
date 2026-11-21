import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { Language } from '../i18n/I18nProvider';
import type { AgentTransport } from '../transport/types';
import { chatReducer, initialChatState, type ChatMessage } from './chatState';

export const MAX_MESSAGE_LENGTH = 4000;
/** How long to wait for a reply before telling the user something went wrong. */
const REPLY_TIMEOUT_MS = 120_000;

interface UseChatOptions {
  createTransport: () => AgentTransport;
  language: Language;
}

/** Owns the conversation: one transport at a time, its events, and the message list. */
export function useChat({ createTransport, language }: UseChatOptions) {
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const [session, setSession] = useState(0);
  const transportRef = useRef<AgentTransport | null>(null);
  const languageRef = useRef(language);
  const createRef = useRef(createTransport);
  useEffect(() => {
    createRef.current = createTransport;
  });

  useEffect(() => {
    let transport: AgentTransport;
    try {
      transport = createRef.current();
    } catch (error) {
      console.error('Could not create the agent transport', error);
      dispatch({ type: 'agent-event', event: { type: 'status', status: 'error' } });
      return;
    }
    transportRef.current = transport;
    transport.setLanguage(languageRef.current);
    const unsubscribe = transport.subscribe((event) => dispatch({ type: 'agent-event', event }));
    transport.connect().catch((error: unknown) => {
      console.error('Could not connect to the agent', error);
      dispatch({ type: 'agent-event', event: { type: 'status', status: 'error' } });
    });
    return () => {
      unsubscribe();
      transport.end();
      if (transportRef.current === transport) transportRef.current = null;
    };
  }, [session]);

  useEffect(() => {
    languageRef.current = language;
    transportRef.current?.setLanguage(language);
  }, [language]);

  useEffect(() => {
    if (!state.thinking) return;
    const timer = setTimeout(() => dispatch({ type: 'timeout' }), REPLY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [state.thinking, state.messages.length]);

  const send = useCallback((raw: string) => {
    const text = raw.trim().slice(0, MAX_MESSAGE_LENGTH);
    const transport = transportRef.current;
    if (!text || !transport) return;
    const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    dispatch({ type: 'user-message', id, text });
    transport.send(text).catch((error: unknown) => {
      console.error('Could not send the message', error);
      dispatch({ type: 'send-failed', id });
    });
  }, []);

  const submitCard = useCallback((data: unknown) => {
    const transport = transportRef.current;
    if (!transport) return;
    dispatch({ type: 'card-submitted' });
    transport.submitCard(data).catch((error: unknown) => {
      console.error('Could not submit the card', error);
      dispatch({ type: 'send-failed', id: `card-${Date.now()}` });
    });
  }, []);

  /** Ends the current conversation and opens a fresh one. */
  const restart = useCallback(() => {
    dispatch({ type: 'reset' });
    setSession((value) => value + 1);
  }, []);

  /** Shows a saved conversation and opens a fresh agent conversation to continue it. */
  const resume = useCallback((messages: ChatMessage[]) => {
    dispatch({ type: 'reset' });
    dispatch({ type: 'load', messages });
    setSession((value) => value + 1);
  }, []);

  return { ...state, send, submitCard, restart, resume };
}

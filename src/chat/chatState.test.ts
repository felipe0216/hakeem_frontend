import { describe, expect, it } from 'vitest';
import { chatReducer, initialChatState, type ChatState } from './chatState';

const message = (id: string, text: string) => ({
  id,
  text,
  citations: [],
  suggestedActions: [],
  cards: [],
});

describe('chatReducer', () => {
  it('shows thinking after a user message and stops when text streams', () => {
    let state = chatReducer(initialChatState, { type: 'user-message', id: 'u1', text: 'Hi' });
    expect(state.thinking).toBe(true);
    state = chatReducer(state, {
      type: 'agent-event',
      event: { type: 'stream', id: 'a1', text: 'Hel' },
    });
    expect(state.thinking).toBe(false);
    expect(state.messages.at(-1)).toMatchObject({ id: 'a1', text: 'Hel', streaming: true });
  });

  it('replaces the streamed text with the final message instead of duplicating it', () => {
    let state: ChatState = initialChatState;
    state = chatReducer(state, {
      type: 'agent-event',
      event: { type: 'stream', id: 'a1', text: 'Hel' },
    });
    state = chatReducer(state, {
      type: 'agent-event',
      event: { type: 'message', message: message('a1', 'Hello') },
    });
    expect(state.messages).toHaveLength(1);
    expect(state.messages[0]).toMatchObject({ text: 'Hello', streaming: false });
  });

  it('ignores typing while a reply is streaming', () => {
    let state = chatReducer(initialChatState, {
      type: 'agent-event',
      event: { type: 'stream', id: 'a1', text: 'Hel' },
    });
    state = chatReducer(state, { type: 'agent-event', event: { type: 'typing' } });
    expect(state.thinking).toBe(false);
  });

  it('adds a notice and stops thinking on error', () => {
    let state = chatReducer(initialChatState, { type: 'user-message', id: 'u1', text: 'Hi' });
    state = chatReducer(state, { type: 'agent-event', event: { type: 'error' } });
    expect(state.thinking).toBe(false);
    expect(state.messages.at(-1)).toMatchObject({ role: 'notice', notice: 'error' });
  });

  it('clears old suggestions when the user sends again', () => {
    let state = chatReducer(initialChatState, {
      type: 'agent-event',
      event: {
        type: 'message',
        message: { ...message('a1', 'Hello'), suggestedActions: ['More'] },
      },
    });
    state = chatReducer(state, { type: 'user-message', id: 'u2', text: 'More' });
    expect(state.messages[0]!.suggestedActions).toEqual([]);
  });

  it('only times out while thinking', () => {
    expect(chatReducer(initialChatState, { type: 'timeout' })).toBe(initialChatState);
    const thinking = chatReducer(initialChatState, { type: 'user-message', id: 'u1', text: 'Hi' });
    expect(chatReducer(thinking, { type: 'timeout' }).messages.at(-1)!.notice).toBe('error');
  });

  it('stops thinking when the conversation ends', () => {
    const thinking = chatReducer(initialChatState, { type: 'user-message', id: 'u1', text: 'Hi' });
    const ended = chatReducer(thinking, {
      type: 'agent-event',
      event: { type: 'status', status: 'ended' },
    });
    expect(ended.thinking).toBe(false);
  });
});

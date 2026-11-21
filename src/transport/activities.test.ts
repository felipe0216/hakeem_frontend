import { describe, expect, it } from 'vitest';
import { findOAuthCard, parseActivity, type Activity, type StreamTracker } from './activities';

const bot = { id: 'bot', role: 'bot' };
const parse = (activity: Activity, streams: StreamTracker = new Map()) =>
  parseActivity(activity, 'dl_user', streams);

describe('parseActivity', () => {
  it("ignores the user's own messages echoed back", () => {
    expect(parse({ type: 'message', id: '1', text: 'hi', from: { id: 'dl_user' } })).toEqual([]);
    expect(parse({ type: 'message', id: '1', text: 'hi', from: { role: 'user' } })).toEqual([]);
  });

  it('turns a plain message into a message event', () => {
    const [event] = parse({ type: 'message', id: 'm1', text: 'Hello', from: bot });
    expect(event).toMatchObject({ type: 'message', message: { id: 'm1', text: 'Hello' } });
  });

  it("reports typing, with the agent's progress note when present", () => {
    expect(parse({ type: 'typing', from: bot })).toEqual([{ type: 'typing' }]);
    expect(
      parse({
        type: 'typing',
        text: 'Searching documents',
        from: bot,
        channelData: { streamType: 'informative' },
      }),
    ).toEqual([{ type: 'typing', label: 'Searching documents' }]);
  });

  it('streams chunks under one id and finishes with the final message', () => {
    const streams: StreamTracker = new Map();
    const first = parse(
      {
        type: 'typing',
        id: 's1',
        text: 'Hel',
        from: bot,
        channelData: { streamType: 'streaming', streamSequence: 1 },
      },
      streams,
    );
    const second = parse(
      {
        type: 'typing',
        id: 's2',
        text: 'Hello',
        from: bot,
        channelData: { streamType: 'streaming', streamId: 's1', streamSequence: 2 },
      },
      streams,
    );
    const final = parse(
      {
        type: 'message',
        id: 's3',
        text: 'Hello there',
        from: bot,
        channelData: { streamType: 'final', streamId: 's1' },
      },
      streams,
    );
    expect(first).toEqual([{ type: 'stream', id: 's1', text: 'Hel' }]);
    expect(second).toEqual([{ type: 'stream', id: 's1', text: 'Hello' }]);
    expect(final[0]).toMatchObject({ type: 'message', message: { id: 's1', text: 'Hello there' } });
  });

  it('drops stream chunks that arrive out of order', () => {
    const streams: StreamTracker = new Map();
    const chunk = (sequence: number, text: string): Activity => ({
      type: 'typing',
      text,
      from: bot,
      channelData: { streamType: 'streaming', streamId: 's1', streamSequence: sequence },
    });
    parse(chunk(3, 'Hello wor'), streams);
    expect(parse(chunk(2, 'Hello'), streams)).toEqual([]);
  });

  it('reads streaming details from a streaminfo entity', () => {
    const [event] = parse({
      type: 'typing',
      text: 'Hi',
      from: bot,
      entities: [
        { type: 'streaminfo', streamType: 'streaming', streamId: 'e1', streamSequence: 1 },
      ],
    });
    expect(event).toEqual({ type: 'stream', id: 'e1', text: 'Hi' });
  });

  it('reads citations from entities', () => {
    const [event] = parse({
      type: 'message',
      id: 'm1',
      text: 'See [1].',
      from: bot,
      entities: [
        {
          type: 'https://schema.org/Message',
          citation: [
            {
              position: 1,
              appearance: { name: 'Policy', url: 'https://x.test/p', abstract: 'Abc' },
            },
          ],
        },
      ],
    });
    expect(event?.type === 'message' && event.message.citations).toEqual([
      { id: '1', title: 'Policy', url: 'https://x.test/p', snippet: 'Abc' },
    ]);
  });

  it('moves markdown reference lines into citations', () => {
    const [event] = parse({
      type: 'message',
      id: 'm1',
      text: 'Answer [1][2].\n\n[1]: https://x.test/a "Doc A"\n[2]: cite:2 "Doc B"',
      from: bot,
    });
    expect(event?.type === 'message' && event.message).toMatchObject({
      text: 'Answer [1][2].',
      citations: [
        { id: '1', title: 'Doc A', url: 'https://x.test/a' },
        { id: '2', title: 'Doc B', url: undefined },
      ],
    });
  });

  it('collects suggested actions, hero card buttons and adaptive cards', () => {
    const card = { type: 'AdaptiveCard', body: [] };
    const [event] = parse({
      type: 'message',
      id: 'm1',
      text: 'Pick one',
      from: bot,
      suggestedActions: { actions: [{ title: 'Yes' }, { value: 'No' }, { value: 42 }] },
      attachments: [
        { contentType: 'application/vnd.microsoft.card.adaptive', content: card },
        {
          contentType: 'application/vnd.microsoft.card.hero',
          content: { title: 'T', buttons: [{ title: 'Maybe' }] },
        },
      ],
    });
    expect(event?.type === 'message' && event.message).toMatchObject({
      text: 'Pick one\n\n**T**',
      suggestedActions: ['Maybe', 'Yes', 'No'],
      cards: [card],
    });
  });

  it('shows nothing for empty messages, events and unknown types', () => {
    expect(parse({ type: 'message', id: 'm1', from: bot })).toEqual([]);
    expect(parse({ type: 'event', name: 'x', from: bot })).toEqual([]);
    expect(parse({ from: bot })).toEqual([]);
    expect(parse({ type: 'message', text: 'no id', from: bot })).toEqual([]);
  });

  it('ends the conversation on endOfConversation', () => {
    expect(parse({ type: 'endOfConversation', from: bot })).toEqual([
      { type: 'status', status: 'ended' },
    ]);
  });
});

describe('findOAuthCard', () => {
  it('returns the card content when a sign-in card is attached', () => {
    const content = { connectionName: 'c', tokenExchangeResource: { id: 'r' } };
    expect(
      findOAuthCard({
        attachments: [{ contentType: 'application/vnd.microsoft.card.oauth', content }],
      }),
    ).toBe(content);
    expect(findOAuthCard({ attachments: [] })).toBeNull();
    expect(findOAuthCard({})).toBeNull();
  });
});

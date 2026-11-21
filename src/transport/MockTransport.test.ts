import { describe, expect, it } from 'vitest';
import { MockTransport } from './MockTransport';
import type { AgentEvent } from './types';

async function run(text: string, language: 'en' | 'ar' = 'en') {
  const transport = new MockTransport({ language, speed: 0 });
  const events: AgentEvent[] = [];
  transport.subscribe((event) => events.push(event));
  await transport.connect();
  await transport.send(text);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { transport, events };
}

describe('MockTransport', () => {
  it('connects, thinks, streams and finishes', async () => {
    const { events } = await run('show sales by region');
    const types = events.map((event) => event.type);
    expect(types.slice(0, 3)).toEqual(['status', 'status', 'typing']);
    expect(types).toContain('stream');
    expect(types.at(-1)).toBe('message');
    const last = events.at(-1);
    expect(last?.type === 'message' && last.message.text).toContain('| Region |');
  });

  it('returns sources for knowledge questions', async () => {
    const { events } = await run('what does the policy say?');
    const last = events.at(-1);
    expect(last?.type === 'message' && last.message.citations).toHaveLength(2);
  });

  it('answers in Arabic when the language is Arabic', async () => {
    const { events } = await run('المبيعات', 'ar');
    const last = events.at(-1);
    expect(last?.type === 'message' && last.message.text).toContain('المنطقة');
  });

  it('emits an error for the error scenario', async () => {
    const { events } = await run('error');
    expect(events.at(-1)).toEqual({ type: 'error' });
  });

  it('rejects sends before connecting and after ending', async () => {
    const transport = new MockTransport({ language: 'en', speed: 0 });
    await expect(transport.send('hi')).rejects.toThrow();
    await transport.connect();
    transport.end();
    await expect(transport.send('hi')).rejects.toThrow();
    transport.end();
  });
});

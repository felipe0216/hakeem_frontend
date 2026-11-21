import type { Language } from '../i18n/I18nProvider';
import { Emitter } from './Emitter';
import { pickScenario } from './mockScenarios';
import type { AgentListener, AgentTransport } from './types';

interface MockOptions {
  language: Language;
  /** Multiplies every delay. Tests pass 0 to run instantly. */
  speed?: number;
}

/** Scripted stand-in for the real agent. Mimics its timing: connect, think, stream, finish. */
export class MockTransport implements AgentTransport {
  private emitter = new Emitter();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private language: Language;
  private speed: number;
  private connected = false;
  private ended = false;
  private counter = 0;

  constructor(options: MockOptions) {
    this.language = options.language;
    this.speed = options.speed ?? 1;
  }

  subscribe(listener: AgentListener): () => void {
    return this.emitter.subscribe(listener);
  }

  setLanguage(language: Language): void {
    this.language = language;
  }

  async connect(): Promise<void> {
    this.emitter.emit({ type: 'status', status: 'connecting' });
    await this.wait(350);
    if (this.ended) return;
    this.connected = true;
    this.emitter.emit({ type: 'status', status: 'connected' });
  }

  async send(text: string): Promise<void> {
    if (!this.connected || this.ended) throw new Error('Not connected.');
    const scenario = pickScenario(text, this.language);
    this.counter += 1;
    const id = `mock-${this.counter}`;
    void this.reply(id, scenario);
  }

  async submitCard(): Promise<void> {
    await this.send('');
  }

  end(): void {
    if (this.ended) return;
    this.ended = true;
    this.connected = false;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.emitter.emit({ type: 'status', status: 'ended' });
    this.emitter.clear();
  }

  private async reply(id: string, scenario: ReturnType<typeof pickScenario>): Promise<void> {
    this.emitter.emit({ type: 'typing' });
    await this.wait(1400);
    if (this.ended) return;

    if ('error' in scenario) {
      this.emitter.emit({ type: 'error' });
      return;
    }

    // Stream a few words at a time, the way the real agent delivers partial text.
    const words = scenario.text.split(/(\s+)/);
    let soFar = '';
    for (let index = 0; index < words.length; index += 1) {
      soFar += words[index];
      if (index % 6 === 5) {
        this.emitter.emit({ type: 'stream', id, text: soFar });
        await this.wait(45);
        if (this.ended) return;
      }
    }
    this.emitter.emit({ type: 'message', message: { id, ...scenario } });
  }

  private wait(milliseconds: number): Promise<void> {
    const delay = milliseconds * this.speed;
    if (delay <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        resolve();
      }, delay);
      this.timers.add(timer);
    });
  }
}

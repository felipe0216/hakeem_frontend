import type { AgentEvent, AgentListener } from './types';

/** Small fan-out helper shared by the transports. */
export class Emitter {
  private listeners = new Set<AgentListener>();

  subscribe(listener: AgentListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: AgentEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (error) {
        console.error('Agent listener failed', error);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

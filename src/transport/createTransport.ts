import type { PublicConfig } from '../../shared/config';
import type { Language } from '../i18n/I18nProvider';
import { MockTransport } from './MockTransport';
import type { AgentTransport } from './types';

export interface TransportContext {
  config: PublicConfig;
  language: Language;
}

/** Picks the transport named by the AGENT_TRANSPORT setting. */
export function createTransport(context: TransportContext): AgentTransport {
  switch (context.config.agentTransport) {
    case 'mock':
      return new MockTransport({ language: context.language });
    case 'directline':
      throw new Error('The Direct Line transport is not built yet.');
  }
}

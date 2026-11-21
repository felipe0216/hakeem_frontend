import type { PublicConfig } from '../../shared/config';
import type { Language } from '../i18n/I18nProvider';
import type { OAuthCardContent } from './activities';
import { createDirectLineConnection, getDirectLineToken } from './directLineClient';
import { DirectLineTransport } from './DirectLineTransport';
import { MockTransport } from './MockTransport';
import type { AgentTransport } from './types';

/** What sign-in provides to the transport. Absent when sign-in is off. */
export interface TransportIdentity {
  userId: string;
  getIdToken: () => Promise<string | null>;
  exchangeToken: (card: OAuthCardContent) => Promise<string | null>;
}

export interface TransportContext {
  config: PublicConfig;
  language: Language;
  identity?: TransportIdentity;
}

/** Picks the transport named by the AGENT_TRANSPORT setting. */
export function createTransport({ config, language, identity }: TransportContext): AgentTransport {
  switch (config.agentTransport) {
    case 'mock':
      return new MockTransport({ language });
    case 'directline':
      return new DirectLineTransport({
        getToken: () =>
          getDirectLineToken({
            config,
            signedInUserId: identity?.userId,
            getIdToken: identity?.getIdToken,
          }),
        createConnection: createDirectLineConnection,
        exchangeToken: identity?.exchangeToken,
        language,
        greeting: config.agentGreeting,
      });
  }
}

import type { AgentEvent, AgentMessage, Citation } from './types';

/**
 * The parts of a Bot Framework activity this app reads. Everything is optional
 * because the agent's payload is outside our control.
 */
export interface Activity {
  type?: string;
  id?: string;
  text?: string;
  from?: { id?: string; role?: string; name?: string };
  channelData?: {
    streamType?: string;
    streamId?: string;
    streamSequence?: number;
  };
  entities?: Record<string, unknown>[];
  attachments?: { contentType?: string; content?: unknown }[];
  suggestedActions?: { actions?: { title?: string; value?: unknown; text?: string }[] };
  name?: string;
  value?: unknown;
  locale?: string;
}

export const OAUTH_CARD = 'application/vnd.microsoft.card.oauth';
const ADAPTIVE_CARD = 'application/vnd.microsoft.card.adaptive';
const HERO_CARD = 'application/vnd.microsoft.card.hero';

export interface OAuthCardContent {
  connectionName?: string;
  tokenExchangeResource?: { id?: string; uri?: string };
  buttons?: { type?: string; value?: string }[];
}

/** Finds a sign-in request in an activity, if there is one. */
export function findOAuthCard(activity: Activity): OAuthCardContent | null {
  const attachment = activity.attachments?.find((item) => item.contentType === OAUTH_CARD);
  return attachment && typeof attachment.content === 'object' && attachment.content
    ? (attachment.content as OAuthCardContent)
    : null;
}

interface StreamInfo {
  streamType?: string;
  streamId?: string;
  streamSequence?: number;
}

/** Streaming details arrive in channelData (Direct Line) or in a "streaminfo" entity. */
function streamInfo(activity: Activity): StreamInfo {
  const entity = activity.entities?.find((item) => item.type === 'streaminfo') as
    | StreamInfo
    | undefined;
  return {
    streamType: activity.channelData?.streamType ?? entity?.streamType,
    streamId: activity.channelData?.streamId ?? entity?.streamId,
    streamSequence: activity.channelData?.streamSequence ?? entity?.streamSequence,
  };
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/** Citations sent as schema.org entities (Copilot Studio generative answers). */
function entityCitations(activity: Activity): Citation[] {
  const citations: Citation[] = [];
  for (const entity of activity.entities ?? []) {
    const list = entity.citation;
    if (!Array.isArray(list)) continue;
    for (const item of list as Record<string, unknown>[]) {
      const appearance = (item.appearance ?? {}) as Record<string, unknown>;
      const title = asString(appearance.name) ?? asString(appearance.url);
      if (!title) continue;
      citations.push({
        id: String(item.position ?? citations.length + 1),
        title,
        url: asString(appearance.url),
        snippet: asString(appearance.abstract) ?? asString(appearance.text),
      });
    }
  }
  return citations;
}

const REFERENCE_LINE = /^\[(\d+)\]:\s*(\S+)(?:\s+"([^"]*)")?\s*$/;

/**
 * Citations sent as markdown reference lines at the end of the text, such as
 * `[1]: https://example.com "Title"`. They are moved out of the text into the sources list.
 */
function referenceCitations(text: string): { text: string; citations: Citation[] } {
  const citations: Citation[] = [];
  const kept: string[] = [];
  for (const line of text.split('\n')) {
    const match = REFERENCE_LINE.exec(line.trim());
    if (match) {
      const target = match[2]!;
      const isLink = /^https?:\/\//i.test(target);
      citations.push({
        id: match[1]!,
        title: match[3] || (isLink ? target : `Source ${match[1]}`),
        url: isLink ? target : undefined,
      });
    } else {
      kept.push(line);
    }
  }
  return { text: kept.join('\n').trimEnd(), citations };
}

function toMessage(activity: Activity, id: string): AgentMessage {
  let text = activity.text ?? '';
  const suggestedActions: string[] = [];
  const cards: unknown[] = [];

  for (const attachment of activity.attachments ?? []) {
    if (attachment.contentType === ADAPTIVE_CARD && attachment.content) {
      cards.push(attachment.content);
    } else if (attachment.contentType === HERO_CARD && attachment.content) {
      // Hero cards are simple enough to fold into the text and the suggestion chips.
      const hero = attachment.content as {
        title?: string;
        subtitle?: string;
        text?: string;
        buttons?: { title?: string; value?: unknown }[];
      };
      const parts = [hero.title && `**${hero.title}**`, hero.subtitle, hero.text].filter(Boolean);
      if (parts.length > 0) text = [text, parts.join('\n\n')].filter(Boolean).join('\n\n');
      for (const button of hero.buttons ?? []) {
        const label = asString(button.title) ?? asString(button.value);
        if (label) suggestedActions.push(label);
      }
    }
  }

  for (const action of activity.suggestedActions?.actions ?? []) {
    const label = asString(action.title) ?? asString(action.text) ?? asString(action.value);
    if (label && !suggestedActions.includes(label)) suggestedActions.push(label);
  }

  let citations = entityCitations(activity);
  const references = referenceCitations(text);
  if (references.citations.length > 0) {
    text = references.text;
    if (citations.length === 0) citations = references.citations;
  }

  return { id, text, citations, suggestedActions, cards };
}

/** Remembers the newest chunk seen per stream so late, out-of-order chunks are dropped. */
export type StreamTracker = Map<string, number>;

/**
 * Turns one incoming activity into the events the chat understands.
 * Returns an empty list for anything that should not be shown.
 */
export function parseActivity(
  activity: Activity,
  userId: string,
  streams: StreamTracker,
): AgentEvent[] {
  if (activity.from?.role === 'user' || (activity.from?.id && activity.from.id === userId)) {
    return [];
  }

  const stream = streamInfo(activity);

  if (activity.type === 'typing') {
    const text = asString(activity.text);
    if (stream.streamType === 'informative') return [{ type: 'typing', label: text }];
    if (stream.streamType === 'streaming' && text) {
      const id = stream.streamId ?? activity.id;
      if (!id) return [{ type: 'typing' }];
      const sequence = stream.streamSequence ?? 0;
      const newest = streams.get(id);
      if (newest !== undefined && sequence !== 0 && sequence <= newest) return [];
      streams.set(id, sequence);
      return [{ type: 'stream', id, text }];
    }
    return [{ type: 'typing' }];
  }

  if (activity.type === 'endOfConversation') {
    return [{ type: 'status', status: 'ended' }];
  }

  if (activity.type !== 'message') return [];

  const id = (stream.streamType === 'final' ? stream.streamId : undefined) ?? activity.id;
  if (!id) return [];
  streams.delete(id);

  const message = toMessage(activity, id);
  const empty =
    message.text.trim() === '' &&
    message.cards.length === 0 &&
    message.suggestedActions.length === 0;
  if (empty) return [];
  return [{ type: 'message', message }];
}

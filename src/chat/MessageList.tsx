import { useEffect, useRef } from 'react';
import type { ChatMessage } from './chatState';
import { MessageBubble } from './MessageBubble';
import { ThinkingIndicator } from './ThinkingIndicator';

interface MessageListProps {
  messages: ChatMessage[];
  thinking: boolean;
  thinkingLabel?: string;
  /** True while the agent is replying; suggestion chips and cards are inactive. */
  busy: boolean;
  onSuggestion: (text: string) => void;
  onCardSubmit: (data: unknown) => void;
}

/** How close to the bottom counts as "following the conversation". */
const FOLLOW_THRESHOLD_PX = 120;

export function MessageList({
  messages,
  thinking,
  thinkingLabel,
  busy,
  onSuggestion,
  onCardSubmit,
}: MessageListProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const last = messages.at(-1);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    // Always follow the user's own message; otherwise only if they have not scrolled up.
    if (following.current || last?.role === 'user') {
      node.scrollTo({ top: node.scrollHeight });
    }
  }, [messages.length, last?.text, last?.role, thinking]);

  return (
    <div
      className="message-list"
      ref={scroller}
      onScroll={(event) => {
        const node = event.currentTarget;
        following.current =
          node.scrollHeight - node.scrollTop - node.clientHeight < FOLLOW_THRESHOLD_PX;
      }}
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      tabIndex={0}
    >
      <div className="message-column">
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            busy={busy}
            onSuggestion={onSuggestion}
            onCardSubmit={onCardSubmit}
          />
        ))}
        {thinking && <ThinkingIndicator label={thinkingLabel} />}
      </div>
    </div>
  );
}

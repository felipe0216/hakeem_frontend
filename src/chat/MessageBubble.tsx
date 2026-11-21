import { motion } from 'motion/react';
import { useState } from 'react';
import { Logo } from '../components/Logo';
import { useI18n } from '../i18n/I18nProvider';
import { AdaptiveCardView } from './AdaptiveCardView';
import type { ChatMessage } from './chatState';
import { Markdown } from './Markdown';

interface MessageBubbleProps {
  message: ChatMessage;
  busy: boolean;
  onSuggestion: (text: string) => void;
  onCardSubmit: (data: unknown) => void;
}

function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard access can be denied; nothing useful to show.
    }
  };
  return (
    <button type="button" className="ghost-button" onClick={copy}>
      {copied ? t('copied') : t('copy')}
    </button>
  );
}

/** Only http(s) links are shown as links; anything else is shown as plain text. */
function safeHttpUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

export function MessageBubble({ message, busy, onSuggestion, onCardSubmit }: MessageBubbleProps) {
  const { t } = useI18n();

  if (message.role === 'notice' && message.notice === 'resumed') {
    return (
      <div className="notice" data-kind="resumed" role="note">
        <span>{t('historyResumed')}</span>
      </div>
    );
  }

  if (message.role === 'notice') {
    const signInUrl = safeHttpUrl(message.signInUrl);
    return (
      <motion.div
        className="notice"
        data-kind={message.notice}
        role="alert"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {message.notice === 'signin' ? (
          <>
            <strong>{t('signInCardTitle')}</strong>
            <span>{t('signInCardBody')}</span>
            {signInUrl && (
              <a className="pill-button" href={signInUrl} target="_blank" rel="noopener noreferrer">
                {t('signInButton')}
              </a>
            )}
          </>
        ) : (
          <span>{message.notice === 'send-failed' ? t('errorSend') : t('errorGeneric')}</span>
        )}
      </motion.div>
    );
  }

  if (message.role === 'user') {
    return (
      <motion.div
        className="message message-user"
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className="visually-hidden">{t('you')}: </span>
        <p dir="auto">{message.text}</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="message message-agent"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <span className="agent-avatar">
        <Logo variant="mark" height={22} decorative />
      </span>
      <div className="agent-body">
        <span className="visually-hidden">{t('appName')}: </span>
        {message.text && (
          <div className="agent-text" dir="auto" data-streaming={message.streaming || undefined}>
            <Markdown text={message.text} />
          </div>
        )}

        {message.cards.map((card, index) => (
          <AdaptiveCardView key={index} card={card} onSubmit={onCardSubmit} disabled={busy} />
        ))}

        {message.citations.length > 0 && (
          <div className="citations">
            <span className="citations-title">{t('sources')}</span>
            <ol>
              {message.citations.map((citation, index) => {
                const url = safeHttpUrl(citation.url);
                const content = (
                  <>
                    <span className="citation-index">{citation.id || index + 1}</span>
                    <span className="citation-text">
                      <span className="citation-title">{citation.title}</span>
                      {citation.snippet && (
                        <span className="citation-snippet">{citation.snippet}</span>
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={`${citation.id}-${index}`}>
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        {content}
                      </a>
                    ) : (
                      <span className="citation-static">{content}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {!message.streaming && message.text && (
          <div className="message-actions">
            <CopyButton text={message.text} />
          </div>
        )}

        {message.suggestedActions.length > 0 && (
          <div className="suggested-actions">
            {message.suggestedActions.map((action) => (
              <button
                key={action}
                type="button"
                className="chip"
                disabled={busy}
                onClick={() => onSuggestion(action)}
              >
                {action}
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

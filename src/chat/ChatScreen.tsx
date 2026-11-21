import { AnimatePresence, motion } from 'motion/react';
import { useCallback } from 'react';
import type { PublicConfig } from '../../shared/config';
import type { Session } from '../auth/AuthGate';
import { Header } from '../components/Header';
import { Logo } from '../components/Logo';
import { useI18n } from '../i18n/I18nProvider';
import { SceneLayer } from '../scene/SceneLayer';
import { createTransport } from '../transport/createTransport';
import './chat.css';
import { Composer } from './Composer';
import { MessageList } from './MessageList';
import { Suggestions } from './Suggestions';
import { useChat } from './useChat';

const EASE = [0.16, 1, 0.3, 1] as const;

interface ChatScreenProps {
  config: PublicConfig;
  /** The signed-in user, or null when sign-in is switched off. */
  session: Session | null;
}

export function ChatScreen({ config, session }: ChatScreenProps) {
  const { t, language, direction } = useI18n();
  const chat = useChat({
    createTransport: () => createTransport({ config, language, identity: session?.identity }),
    language,
  });
  const mode = chat.messages.length > 0 ? 'chat' : 'hero';
  const canSend = chat.status === 'connected';
  const busy = chat.thinking || chat.messages.some((message) => message.streaming);

  const { send, restart } = chat;
  const onSend = useCallback((text: string) => send(text), [send]);

  const banner =
    chat.status === 'connecting'
      ? t('statusConnecting')
      : chat.status === 'reconnecting'
        ? t('statusReconnecting')
        : chat.status === 'ended'
          ? t('statusEnded')
          : chat.status === 'error'
            ? t('statusError')
            : null;
  const canRetry = chat.status === 'error' || chat.status === 'ended';

  return (
    <div className="app" data-mode={mode}>
      <SceneLayer mode={mode} thinking={busy} rtl={direction === 'rtl'} />
      <Header
        mode={mode}
        demo={config.agentTransport === 'mock'}
        onNewChat={restart}
        extras={
          session && (
            <button
              type="button"
              className="pill-button"
              onClick={session.signOut}
              title={session.user.email}
              aria-label={t('signOut')}
            >
              <span>{t('signOut')}</span>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
                <path
                  d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )
        }
      />

      <main className="app-main">
        <AnimatePresence mode="wait" initial={false}>
          {mode === 'hero' ? (
            <motion.section
              key="hero"
              className="hero"
              exit={{ opacity: 0, y: -24, filter: 'blur(6px)' }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <div className="hero-logo">
                <Logo variant="lockup" height={150} />
              </div>
              <h1 className="hero-title">
                <span>{t('heroTitleLine1')}</span>
                <span>{t('heroTitleLine2')}</span>
              </h1>
              <span className="hero-rule" aria-hidden />
              <p className="hero-body">{t('heroBody')}</p>
              <div className="hero-composer">
                <Composer onSend={onSend} disabled={!canSend} tone="light" autoFocus />
              </div>
              <Suggestions onPick={onSend} disabled={!canSend} />
            </motion.section>
          ) : (
            <motion.section
              key="chat"
              className="chat"
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <MessageList
                messages={chat.messages}
                thinking={chat.thinking}
                thinkingLabel={chat.thinkingLabel}
                busy={busy || !canSend}
                onSuggestion={onSend}
                onCardSubmit={chat.submitCard}
              />
              <div className="chat-dock">
                <Composer onSend={onSend} disabled={!canSend || busy} tone="dark" autoFocus />
                <p className="disclaimer">{t('disclaimer')}</p>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {banner && chat.status !== 'connecting' && (
        <div className="status-banner" role="status" data-status={chat.status}>
          <span>{banner}</span>
          {canRetry && (
            <button type="button" className="pill-button" onClick={restart}>
              {chat.status === 'ended' ? t('newChat') : t('retry')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PublicConfig } from '../../shared/config';
import type { Session } from '../auth/AuthGate';
import { Header } from '../components/Header';
import { Logo } from '../components/Logo';
import {
  createHistoryClient,
  fromSavedMessages,
  newConversationId,
  toSavedMessages,
} from '../history/historyClient';
import { HistoryDrawer } from '../history/HistoryDrawer';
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

  const { send, restart, resume } = chat;
  const onSend = useCallback((text: string) => send(text), [send]);

  // ----- Saved conversations -----
  const history = useMemo(
    () =>
      createHistoryClient(
        config,
        session ? { id: session.user.id, getIdToken: session.identity.getIdToken } : null,
      ),
    [config, session],
  );
  const [conversationId, setConversationId] = useState(newConversationId);
  const [historyOpen, setHistoryOpen] = useState(false);
  /** How many messages are already saved, so merely opening a conversation does not re-save it. */
  const savedCount = useRef(0);

  const { messages } = chat;
  useEffect(() => {
    // Save once a reply has finished, not on every streamed word.
    if (!history || busy || !messages.some((message) => message.role === 'agent')) return;
    const toSave = toSavedMessages(messages);
    if (toSave.length === savedCount.current) return;
    const timer = setTimeout(() => {
      history
        .save(conversationId, toSave)
        .then(() => {
          savedCount.current = toSave.length;
        })
        .catch((error: unknown) => console.error('Could not save the conversation', error));
    }, 500);
    return () => clearTimeout(timer);
  }, [history, busy, messages, conversationId]);

  const startNewChat = useCallback(() => {
    savedCount.current = 0;
    setConversationId(newConversationId());
    restart();
  }, [restart]);

  const openSaved = useCallback(
    (id: string) => {
      setHistoryOpen(false);
      history
        ?.get(id)
        .then((saved) => {
          if (!saved) return;
          savedCount.current = saved.messages.length;
          setConversationId(saved.id);
          resume(fromSavedMessages(saved.messages));
        })
        .catch((error: unknown) => console.error('Could not open the conversation', error));
    },
    [history, resume],
  );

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
        onNewChat={startNewChat}
        extras={
          <>
            {history && (
              <button
                type="button"
                className="pill-button"
                onClick={() => setHistoryOpen(true)}
                aria-label={t('history')}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
                  <path
                    d="M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8M4 5v4h4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{t('history')}</span>
              </button>
            )}
            {session && (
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
            )}
          </>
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

      {history && (
        <HistoryDrawer
          client={history}
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          currentId={conversationId}
          onPick={openSaved}
          onDeleted={(id) => {
            if (id === conversationId) startNewChat();
          }}
          note={config.history.mode === 'browser' ? t('historyBrowserNote') : undefined}
        />
      )}

      {banner && chat.status !== 'connecting' && (
        <div className="status-banner" role="status" data-status={chat.status}>
          <span>{banner}</span>
          {canRetry && (
            <button type="button" className="pill-button" onClick={startNewChat}>
              {chat.status === 'ended' ? t('newChat') : t('retry')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

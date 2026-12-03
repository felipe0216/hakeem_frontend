import { AnimatePresence, motion } from 'motion/react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useView } from '../nav/useView';
import { SceneLayer } from '../scene/SceneLayer';
import { createTransport } from '../transport/createTransport';
import './chat.css';
import { Composer } from './Composer';
import { Hero } from './Hero';
import { MessageList } from './MessageList';
import { useChat } from './useChat';

const EASE = [0.16, 1, 0.3, 1] as const;

// Every page other than the chat loads on demand, so the chat opens as fast as before.
const ScenarioPage = lazy(() =>
  import('../scenario/ScenarioPage').then((module) => ({ default: module.ScenarioPage })),
);
const PopulationPage = lazy(() =>
  import('../dashboards/PopulationPage').then((module) => ({ default: module.PopulationPage })),
);
const ClaimsPage = lazy(() =>
  import('../dashboards/ClaimsPage').then((module) => ({ default: module.ClaimsPage })),
);
const PremiumPage = lazy(() =>
  import('../dashboards/PremiumPage').then((module) => ({ default: module.PremiumPage })),
);
const MethodologyPage = lazy(() =>
  import('../methodology/MethodologyPage').then((module) => ({
    default: module.MethodologyPage,
  })),
);

const STARTERS = [
  'suggestion1Body',
  'suggestion2Body',
  'suggestion3Body',
  'suggestion4Body',
] as const;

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
  const [view, setView] = useView();
  // The opening screen has its own look; every other page uses the darker one.
  const mode = view === 'home' ? 'hero' : 'chat';
  const onChatPages = view === 'home' || view === 'ask';
  const canSend = chat.status === 'connected';
  const busy = chat.thinking || chat.messages.some((message) => message.streaming);

  const { send, restart, resume } = chat;
  /** Asking from anywhere lands on the Ask Hakeem page, where the conversation lives. */
  const onSend = useCallback(
    (text: string) => {
      setView('ask');
      send(text);
    },
    [send, setView],
  );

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
          setView('ask');
          setConversationId(saved.id);
          resume(fromSavedMessages(saved.messages));
        })
        .catch((error: unknown) => console.error('Could not open the conversation', error));
    },
    [history, resume, setView],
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
        nav={{ view, onNavigate: setView }}
        demo={config.agentTransport === 'mock'}
        onNewChat={view === 'ask' && chat.messages.length > 0 ? startNewChat : undefined}
        extras={
          <>
            {history && onChatPages && (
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
          {view === 'home' && <Hero key="home" onSend={onSend} disabled={!canSend} />}

          {view === 'ask' && (
            <motion.section
              key="ask"
              className="chat"
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              {chat.messages.length === 0 ? (
                <div className="ask-empty">
                  <span className="ask-empty-mark">
                    <Logo variant="mark" height={34} decorative />
                  </span>
                  <h1>{t('askEmptyTitle')}</h1>
                  <p>{t('askEmptyBody')}</p>
                  <div className="ask-empty-starters">
                    {STARTERS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        className="chip"
                        disabled={!canSend}
                        onClick={() => onSend(t(key))}
                      >
                        {t(key)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <MessageList
                  messages={chat.messages}
                  thinking={chat.thinking}
                  thinkingLabel={chat.thinkingLabel}
                  busy={busy || !canSend}
                  onSuggestion={onSend}
                  onCardSubmit={chat.submitCard}
                />
              )}
              <div className="chat-dock">
                <Composer onSend={onSend} disabled={!canSend || busy} tone="dark" autoFocus />
                <p className="disclaimer">{t('disclaimer')}</p>
              </div>
            </motion.section>
          )}

          {view !== 'home' && view !== 'ask' && (
            <motion.div
              key={view}
              className="page-wrap"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <Suspense fallback={null}>
                {view === 'scenario-enowa' && (
                  <ScenarioPage
                    key="enowa"
                    modelId="enowa"
                    onChangeModel={(id) => setView(`scenario-${id}`)}
                  />
                )}
                {view === 'scenario-oxagon' && (
                  <ScenarioPage
                    key="oxagon"
                    modelId="oxagon"
                    onChangeModel={(id) => setView(`scenario-${id}`)}
                  />
                )}
                {view === 'dash-population' && <PopulationPage />}
                {view === 'dash-claims' && <ClaimsPage />}
                {view === 'dash-premium' && <PremiumPage />}
                {view === 'methodology' && (
                  <MethodologyPage onAsk={onSend} onNavigate={setView} canAsk={canSend && !busy} />
                )}
              </Suspense>
            </motion.div>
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

      {banner && onChatPages && chat.status !== 'connecting' && (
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

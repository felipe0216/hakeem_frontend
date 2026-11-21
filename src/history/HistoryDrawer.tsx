import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConversationSummary } from '../../shared/history';
import { useI18n } from '../i18n/I18nProvider';
import './history.css';
import type { HistoryClient } from './historyClient';

interface HistoryDrawerProps {
  client: HistoryClient;
  open: boolean;
  onClose: () => void;
  /** ID of the conversation on screen, highlighted in the list. */
  currentId: string;
  onPick: (id: string) => void;
  /** Called after a conversation is deleted. */
  onDeleted: (id: string) => void;
  /** Shown under the title, for example to say history stays on this device. */
  note?: string;
}

type Load =
  | { status: 'loading' }
  | { status: 'ready'; items: ConversationSummary[] }
  | { status: 'error' };

/** Side panel listing saved conversations. */
export function HistoryDrawer({
  client,
  open,
  onClose,
  currentId,
  onPick,
  onDeleted,
  note,
}: HistoryDrawerProps) {
  const { t, language } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [load, setLoad] = useState<Load>({ status: 'loading' });

  const refresh = useCallback(() => {
    client
      .list()
      .then((items) =>
        setLoad({
          status: 'ready',
          items: [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        }),
      )
      .catch((error: unknown) => {
        console.error('Could not load history', error);
        setLoad({ status: 'error' });
      });
  }, [client]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      node.showModal();
      refresh();
    } else if (!open && node.open) {
      node.close();
    }
  }, [open, refresh]);

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  const remove = (id: string) => {
    client
      .remove(id)
      .then(() => {
        onDeleted(id);
        refresh();
      })
      .catch((error: unknown) => {
        console.error('Could not delete the conversation', error);
        setLoad({ status: 'error' });
      });
  };

  return (
    <dialog
      ref={dialog}
      className="history-drawer"
      aria-label={t('history')}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dimmed area outside the panel closes it.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="history-panel">
        <header>
          <div>
            <h2>{t('history')}</h2>
            {note && <p className="history-note">{note}</p>}
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label={t('historyClose')}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path
                d="M6 6l12 12M18 6 6 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        {load.status === 'loading' && <p className="history-state">{t('historyLoading')}</p>}
        {load.status === 'error' && (
          <p className="history-state" role="alert">
            {t('historyError')}{' '}
            <button type="button" className="link-button" onClick={refresh}>
              {t('retry')}
            </button>
          </p>
        )}
        {load.status === 'ready' && load.items.length === 0 && (
          <p className="history-state">{t('historyEmpty')}</p>
        )}
        {load.status === 'ready' && load.items.length > 0 && (
          <ul>
            {load.items.map((item) => (
              <li key={item.id} data-current={item.id === currentId || undefined}>
                <button type="button" className="history-item" onClick={() => onPick(item.id)}>
                  <span className="history-title" dir="auto">
                    {item.title}
                  </span>
                  <span className="history-date">{formatDate(item.updatedAt)}</span>
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => remove(item.id)}
                  aria-label={`${t('historyDelete')}: ${item.title}`}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
                    <path
                      d="M5 7h14M10 7V5h4v2m-7 0 1 12h8l1-12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

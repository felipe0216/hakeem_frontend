import { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { NAVIGATION, hrefFor, type NavEntry, type View } from './useView';

interface NavProps {
  view: View;
  onNavigate: (view: View) => void;
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden className="nav-chevron">
      <path
        d="m6 9 6 6 6-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A tab that opens a short menu of pages. */
function NavGroup({
  entry,
  view,
  onNavigate,
}: NavProps & { entry: Extract<NavEntry, { kind: 'group' }> }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const active = entry.items.some((item) => item.view === view);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        root.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      className="nav-group"
      ref={root}
      onBlur={(event) => {
        // Close when keyboard focus leaves the menu.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        type="button"
        className="nav-tab"
        data-active={active || undefined}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            requestAnimationFrame(() =>
              root.current?.querySelector<HTMLElement>('.nav-menu a')?.focus(),
            );
          }
        }}
      >
        {t(entry.label)}
        <Chevron />
      </button>
      <ul className="nav-menu" id={menuId} hidden={!open}>
        {entry.items.map((item) => (
          <li key={item.view}>
            <a
              href={hrefFor(item.view)}
              aria-current={item.view === view ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                setOpen(false);
                onNavigate(item.view);
              }}
              onKeyDown={(event) => {
                const links = [
                  ...(root.current?.querySelectorAll<HTMLElement>('.nav-menu a') ?? []),
                ];
                const index = links.indexOf(event.currentTarget);
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  links[(index + 1) % links.length]?.focus();
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  links[(index - 1 + links.length) % links.length]?.focus();
                }
              }}
            >
              {t(item.label)}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Main navigation between the app's pages (wide screens). */
export function NavTabs({ view, onNavigate }: NavProps) {
  const { t } = useI18n();
  return (
    <nav className="nav-tabs" aria-label={t('navLabel')}>
      {NAVIGATION.map((entry) =>
        entry.kind === 'link' ? (
          <a
            key={entry.view}
            href={hrefFor(entry.view)}
            className="nav-tab"
            aria-current={entry.view === view ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault();
              onNavigate(entry.view);
            }}
          >
            {t(entry.label)}
          </a>
        ) : (
          <NavGroup key={entry.id} entry={entry} view={view} onNavigate={onNavigate} />
        ),
      )}
    </nav>
  );
}

/** The same navigation as a full list behind a Menu button (narrow screens). */
export function NavMenuButton({ view, onNavigate }: NavProps) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    else if (!open && node.open) node.close();
  }, [open]);

  const go = (next: View) => {
    setOpen(false);
    onNavigate(next);
  };
  const link = (target: View, label: string) => (
    <a
      href={hrefFor(target)}
      aria-current={target === view ? 'page' : undefined}
      onClick={(event) => {
        event.preventDefault();
        go(target);
      }}
    >
      {label}
    </a>
  );

  return (
    <>
      <button
        type="button"
        className="pill-button nav-menu-button"
        aria-label={t('navMenu')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path
            d="M4 7h16M4 12h16M4 17h16"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <dialog
        ref={dialog}
        className="nav-sheet"
        aria-label={t('navLabel')}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <nav className="nav-sheet-panel" aria-label={t('navLabel')}>
          <div className="nav-sheet-head">
            <span>{t('navMenu')}</span>
            <button
              type="button"
              className="icon-button"
              aria-label={t('navCloseMenu')}
              onClick={() => setOpen(false)}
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
          </div>
          <ul>
            {NAVIGATION.map((entry) =>
              entry.kind === 'link' ? (
                <li key={entry.view}>{link(entry.view, t(entry.label))}</li>
              ) : (
                <li key={entry.id}>
                  <span className="nav-sheet-group">{t(entry.label)}</span>
                  <ul>
                    {entry.items.map((item) => (
                      <li key={item.view}>{link(item.view, t(item.label))}</li>
                    ))}
                  </ul>
                </li>
              ),
            )}
          </ul>
        </nav>
      </dialog>
    </>
  );
}

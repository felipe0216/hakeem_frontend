import { useI18n } from '../i18n/I18nProvider';
import { NavMenuButton, NavTabs } from '../nav/NavTabs';
import type { View } from '../nav/useView';
import { Logo } from './Logo';

interface HeaderProps {
  /** "hero" is the opening screen; "chat" is every other page. */
  mode: 'hero' | 'chat';
  /** Omitted on screens with no navigation, such as sign-in. */
  nav?: { view: View; onNavigate: (view: View) => void };
  demo: boolean;
  /** Shown as a button when provided. */
  onNewChat?: () => void;
  /** Extra controls placed before the language toggle (history, sign-out). */
  extras?: React.ReactNode;
}

export function Header({ mode, nav, demo, onNewChat, extras }: HeaderProps) {
  const { t, language, setLanguage } = useI18n();
  return (
    <header className="app-header" data-mode={mode}>
      <a
        className="brand"
        href="#"
        aria-label={t('navHome')}
        aria-hidden={mode === 'hero' || undefined}
        tabIndex={mode === 'hero' ? -1 : undefined}
        onClick={(event) => {
          event.preventDefault();
          nav?.onNavigate('home');
        }}
      >
        <Logo variant="mark" height={34} decorative />
        <span className="brand-name">{t('appName')}</span>
      </a>
      {nav && <NavTabs view={nav.view} onNavigate={nav.onNavigate} />}
      <div className="header-actions">
        {demo && (
          <span className="demo-badge" title={t('mockBadgeHint')}>
            {t('mockBadge')}
          </span>
        )}
        {onNewChat && (
          <button
            type="button"
            className="pill-button"
            onClick={onNewChat}
            aria-label={t('newChat')}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            <span>{t('newChat')}</span>
          </button>
        )}
        {extras}
        <button
          type="button"
          className="pill-button language-toggle"
          lang={language === 'en' ? 'ar' : 'en'}
          aria-label={t('switchLanguageLabel')}
          onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
        >
          {t('switchLanguage')}
        </button>
        {nav && <NavMenuButton view={nav.view} onNavigate={nav.onNavigate} />}
      </div>
    </header>
  );
}

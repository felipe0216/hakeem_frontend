import { useI18n } from '../i18n/I18nProvider';
import { Logo } from './Logo';

interface HeaderProps {
  mode: 'hero' | 'chat';
  demo: boolean;
  onNewChat: () => void;
  /** Extra controls placed before the language toggle (history, sign-out). */
  extras?: React.ReactNode;
}

export function Header({ mode, demo, onNewChat, extras }: HeaderProps) {
  const { t, language, setLanguage } = useI18n();
  return (
    <header className="app-header" data-mode={mode}>
      <div className="brand" aria-hidden={mode === 'hero' || undefined}>
        <Logo variant="mark" height={34} decorative />
        <span className="brand-name">{t('appName')}</span>
      </div>
      <div className="header-actions">
        {demo && (
          <span className="demo-badge" title={t('mockBadgeHint')}>
            {t('mockBadge')}
          </span>
        )}
        {mode === 'chat' && (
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
      </div>
    </header>
  );
}

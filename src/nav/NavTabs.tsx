import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/en';
import { VIEWS, type View } from './useView';

const LABELS: Record<View, StringKey> = {
  home: 'navHome',
  ask: 'navAsk',
  scenario: 'navScenario',
  population: 'navPopulation',
};

interface NavTabsProps {
  view: View;
  onNavigate: (view: View) => void;
}

/** Main navigation between the app's pages. */
export function NavTabs({ view, onNavigate }: NavTabsProps) {
  const { t } = useI18n();
  return (
    <nav className="nav-tabs" aria-label={t('navLabel')}>
      {VIEWS.map((item) => (
        <a
          key={item}
          href={item === 'home' ? '#' : `#${item}`}
          className="nav-tab"
          aria-current={item === view ? 'page' : undefined}
          onClick={(event) => {
            event.preventDefault();
            onNavigate(item);
          }}
        >
          {t(LABELS[item])}
        </a>
      ))}
    </nav>
  );
}

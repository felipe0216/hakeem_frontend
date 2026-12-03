import { useCallback, useEffect, useState } from 'react';
import type { StringKey } from '../i18n/en';

/** The pages of the app. Each has a plain "#name" address so it can be bookmarked or shared. */
export const VIEWS = [
  'home',
  'ask',
  'scenario-enowa',
  'scenario-oxagon',
  'dash-population',
  'dash-claims',
  'dash-premium',
  'methodology',
] as const;
export type View = (typeof VIEWS)[number];

/** Addresses used before the menus were split, kept so old links still work. */
const ALIASES: Record<string, View> = {
  scenario: 'scenario-enowa',
  population: 'dash-population',
  dashboards: 'dash-population',
};

export type NavEntry =
  | { kind: 'link'; view: View; label: StringKey }
  | { kind: 'group'; id: string; label: StringKey; items: { view: View; label: StringKey }[] };

/** The navigation bar, in order. Groups open as drop-down menus. */
export const NAVIGATION: NavEntry[] = [
  { kind: 'link', view: 'home', label: 'navHome' },
  { kind: 'link', view: 'ask', label: 'navAsk' },
  {
    kind: 'group',
    id: 'scenario',
    label: 'navScenario',
    items: [
      { view: 'scenario-enowa', label: 'scModelEnowa' },
      { view: 'scenario-oxagon', label: 'scModelOxagon' },
    ],
  },
  {
    kind: 'group',
    id: 'dashboards',
    label: 'navDashboards',
    items: [
      { view: 'dash-population', label: 'dashPopulation' },
      { view: 'dash-claims', label: 'dashClaims' },
      { view: 'dash-premium', label: 'dashPremium' },
    ],
  },
  { kind: 'link', view: 'methodology', label: 'navMethodology' },
];

export function viewFromHash(hash: string): View {
  const name = hash.replace(/^#/, '');
  if ((VIEWS as readonly string[]).includes(name)) return name as View;
  return ALIASES[name] ?? 'home';
}

export function hrefFor(view: View): string {
  return view === 'home' ? '#' : `#${view}`;
}

/** Current page, kept in step with the address bar's "#name". */
export function useView(): [View, (view: View) => void] {
  const [view, setViewState] = useState<View>(() => viewFromHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setViewState(viewFromHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, []);

  const setView = useCallback((next: View) => {
    setViewState(next);
    const hash = next === 'home' ? '' : `#${next}`;
    if (window.location.hash !== hash) {
      try {
        // Keeps the back button working without reloading the page.
        window.history.pushState(
          null,
          '',
          hash || window.location.pathname + window.location.search,
        );
      } catch {
        window.location.hash = hash;
      }
    }
  }, []);

  return [view, setView];
}

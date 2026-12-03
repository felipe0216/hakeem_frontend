import { useCallback, useEffect, useState } from 'react';

/** The pages of the app. Each has a plain "#name" address so it can be bookmarked or shared. */
export const VIEWS = ['home', 'ask', 'scenario', 'population'] as const;
export type View = (typeof VIEWS)[number];

function readView(): View {
  const name = window.location.hash.replace(/^#/, '');
  return (VIEWS as readonly string[]).includes(name) ? (name as View) : 'home';
}

/** Current page, kept in step with the address bar's "#name". */
export function useView(): [View, (view: View) => void] {
  const [view, setViewState] = useState<View>(readView);

  useEffect(() => {
    const onHashChange = () => setViewState(readView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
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

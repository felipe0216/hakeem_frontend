import { describe, expect, it } from 'vitest';
import { NAVIGATION, VIEWS, hrefFor, viewFromHash } from './useView';

describe('page addresses', () => {
  it('reads a page from its address', () => {
    expect(viewFromHash('#ask')).toBe('ask');
    expect(viewFromHash('#dash-claims')).toBe('dash-claims');
    expect(viewFromHash('')).toBe('home');
  });

  it('keeps older addresses working', () => {
    expect(viewFromHash('#scenario')).toBe('scenario-enowa');
    expect(viewFromHash('#population')).toBe('dash-population');
  });

  it('falls back to Home for anything unknown', () => {
    expect(viewFromHash('#nonsense')).toBe('home');
    expect(viewFromHash('#/path')).toBe('home');
  });

  it('round-trips every page', () => {
    for (const view of VIEWS) expect(viewFromHash(hrefFor(view))).toBe(view);
  });

  it('lists every page in the navigation exactly once', () => {
    const listed = NAVIGATION.flatMap((entry) =>
      entry.kind === 'link' ? [entry.view] : entry.items.map((item) => item.view),
    );
    expect([...listed].sort()).toEqual([...VIEWS].sort());
  });
});

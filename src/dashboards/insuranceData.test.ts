import { describe, expect, it } from 'vitest';
import {
  CLAIM_YEARS,
  LAST_ACTUAL_YEAR,
  LINES,
  PREMIUM_YEARS,
  buildClaimRows,
  buildPremiumRows,
  claimTotals,
  claimsByLine,
  claimsByStatus,
  claimsByYear,
  premiumByLine,
  premiumByYear,
  premiumTotals,
  recoveryRate,
  variance,
} from './insuranceData';

const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01);

describe('claims data', () => {
  const rows = buildClaimRows();
  const all = { year: 2025, line: 'all' as const };

  it('is the same on every load and has no negative figures', () => {
    expect(buildClaimRows()).toEqual(rows);
    expect(rows).toHaveLength(CLAIM_YEARS.length * LINES.length * 3);
    expect(rows.every((r) => r.count >= 0 && r.incurred >= 0 && r.recovered >= 0)).toBe(true);
  });

  it('never recovers more than was claimed', () => {
    expect(rows.every((r) => r.recovered <= r.incurred + 1e-9)).toBe(true);
    expect(rows.filter((r) => r.status === 'rejected').every((r) => r.recovered === 0)).toBe(true);
  });

  it('breakdowns add up to the total', () => {
    const total = claimTotals(rows, all);
    close(
      claimsByLine(rows, 2025).reduce((s, l) => s + l.incurred, 0),
      total.incurred,
    );
    close(
      claimsByStatus(rows, all).reduce((s, l) => s + l.incurred, 0),
      total.incurred,
    );
    expect(claimsByStatus(rows, all).reduce((s, l) => s + l.count, 0)).toBe(total.count);
    close(claimsByYear(rows, 'all').at(-1)!.incurred, total.incurred);
  });

  it('filters by line of business', () => {
    const motor = claimTotals(rows, { year: 2025, line: 'motor' });
    expect(motor.incurred).toBeLessThan(claimTotals(rows, all).incurred);
    expect(claimsByLine(rows, 2025)).toHaveLength(LINES.length);
  });

  it('gives a recovery rate between 0 and 1, or null with nothing claimed', () => {
    const rate = recoveryRate(claimTotals(rows, all))!;
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThan(1);
    expect(recoveryRate({ count: 0, incurred: 0, recovered: 0 })).toBeNull();
  });
});

describe('premium data', () => {
  const rows = buildPremiumRows();

  it('has actuals only for years that have happened', () => {
    expect(rows).toHaveLength(PREMIUM_YEARS.length * LINES.length);
    expect(rows.every((r) => (r.actual !== null) === r.year <= LAST_ACTUAL_YEAR)).toBe(true);
    expect(premiumTotals(rows, { year: 2027, line: 'all' }).actual).toBeNull();
    expect(premiumTotals(rows, { year: 2024, line: 'all' }).actual).toBeGreaterThan(0);
  });

  it('breakdowns add up to the total', () => {
    const total = premiumTotals(rows, { year: 2026, line: 'all' });
    close(
      premiumByLine(rows, 2026).reduce((s, l) => s + l.budget, 0),
      total.budget,
    );
    close(premiumByYear(rows, 'all').find((y) => y.year === 2026)!.forecast, total.forecast);
  });

  it('grows the budget year on year', () => {
    const years = premiumByYear(rows, 'all');
    expect(years.every((y, i) => i === 0 || y.budget > years[i - 1]!.budget)).toBe(true);
  });

  it('reports variance against budget, or null with no budget', () => {
    const value = variance(premiumTotals(rows, { year: 2028, line: 'all' }))!;
    expect(Math.abs(value)).toBeLessThan(0.3);
    expect(variance({ budget: 0, forecast: 0, actual: null })).toBeNull();
  });
});

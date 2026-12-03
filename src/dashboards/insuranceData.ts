/**
 * Illustrative data for the two insurance dashboards.
 *
 * The real dashboards live in Tableau Server. These generators produce made-up
 * but internally consistent figures so the pages can be designed and reviewed;
 * `ClaimsSource` and `PremiumSource` are the contracts a real data feed would meet.
 */

export const LINES = [
  'property',
  'construction',
  'liability',
  'marine',
  'motor',
  'medical',
] as const;
export type Line = (typeof LINES)[number];

/** A repeatable number between -1 and 1, so the sample data is the same on every load. */
function wobble(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

// ---------- Claims and recovery ----------

export const CLAIM_STATUSES = ['open', 'settled', 'rejected'] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export interface ClaimRow {
  year: number;
  line: Line;
  status: ClaimStatus;
  /** Number of claims. */
  count: number;
  /** Amount claimed, SAR m. */
  incurred: number;
  /** Amount recovered from insurers, SAR m. */
  recovered: number;
}

export const CLAIM_YEARS = [2021, 2022, 2023, 2024, 2025] as const;

const CLAIM_PROFILE: Record<Line, { count: number; average: number; recovery: number }> = {
  property: { count: 46, average: 2.4, recovery: 0.78 },
  construction: { count: 88, average: 3.1, recovery: 0.66 },
  liability: { count: 34, average: 1.2, recovery: 0.58 },
  marine: { count: 22, average: 1.8, recovery: 0.72 },
  motor: { count: 310, average: 0.06, recovery: 0.84 },
  medical: { count: 520, average: 0.03, recovery: 0.9 },
};

export function buildClaimRows(): ClaimRow[] {
  const rows: ClaimRow[] = [];
  CLAIM_YEARS.forEach((year, yearIndex) => {
    LINES.forEach((line, lineIndex) => {
      const profile = CLAIM_PROFILE[line];
      const seed = yearIndex * 31 + lineIndex * 7;
      const total = Math.round(profile.count * (1 + 0.09 * yearIndex) * (1 + 0.12 * wobble(seed)));
      // Recent years still have many open claims; older years are mostly closed.
      const yearsAgo = CLAIM_YEARS.length - 1 - yearIndex;
      const open = Math.round(total * Math.max(0.03, 0.4 - 0.11 * yearsAgo));
      const rejected = Math.round(total * (0.08 + 0.02 * wobble(seed + 3)));
      const settled = Math.max(0, total - open - rejected);
      const average = profile.average * (1 + 0.05 * yearIndex) * (1 + 0.1 * wobble(seed + 5));
      const part = (status: ClaimStatus, count: number): ClaimRow => {
        const incurred = count * average;
        const rate =
          status === 'settled'
            ? profile.recovery * (1 + 0.05 * wobble(seed + 11))
            : status === 'open'
              ? profile.recovery * 0.25
              : 0;
        return {
          year,
          line,
          status,
          count,
          incurred: Number(incurred.toFixed(3)),
          recovered: Number((incurred * Math.min(1, rate)).toFixed(3)),
        };
      };
      rows.push(part('open', open), part('settled', settled), part('rejected', rejected));
    });
  });
  return rows;
}

export interface ClaimFilters {
  year: number;
  line: Line | 'all';
}

export interface ClaimTotals {
  count: number;
  incurred: number;
  recovered: number;
}

function totals(rows: ClaimRow[]): ClaimTotals {
  return rows.reduce(
    (sum, row) => ({
      count: sum.count + row.count,
      incurred: sum.incurred + row.incurred,
      recovered: sum.recovered + row.recovered,
    }),
    { count: 0, incurred: 0, recovered: 0 },
  );
}

const forLine = (rows: ClaimRow[], line: Line | 'all') =>
  line === 'all' ? rows : rows.filter((row) => row.line === line);

export function claimTotals(rows: ClaimRow[], filters: ClaimFilters): ClaimTotals {
  return totals(forLine(rows, filters.line).filter((row) => row.year === filters.year));
}

export function claimsByYear(rows: ClaimRow[], line: Line | 'all') {
  return CLAIM_YEARS.map((year) => ({
    year,
    ...totals(forLine(rows, line).filter((row) => row.year === year)),
  }));
}

/** Every line for the selected year. The line filter is ignored so lines can be compared. */
export function claimsByLine(rows: ClaimRow[], year: number) {
  return LINES.map((line) => ({
    line,
    ...totals(rows.filter((row) => row.year === year && row.line === line)),
  })).sort((a, b) => b.incurred - a.incurred);
}

export function claimsByStatus(rows: ClaimRow[], filters: ClaimFilters) {
  const selected = forLine(rows, filters.line).filter((row) => row.year === filters.year);
  return CLAIM_STATUSES.map((status) => ({
    status,
    ...totals(selected.filter((row) => row.status === status)),
  }));
}

export function recoveryRate(value: ClaimTotals): number | null {
  return value.incurred > 0 ? value.recovered / value.incurred : null;
}

// ---------- Premium budget forecast ----------

export interface PremiumRow {
  year: number;
  line: Line;
  /** Approved budget, SAR m. */
  budget: number;
  /** Latest forecast, SAR m. */
  forecast: number;
  /** Premium booked so far, SAR m; null for years that have not started. */
  actual: number | null;
}

export const PREMIUM_YEARS = [2024, 2025, 2026, 2027, 2028] as const;
/** The last year with complete actuals. Later years are forecast only. */
export const LAST_ACTUAL_YEAR = 2025;

const PREMIUM_PROFILE: Record<Line, { base: number; growth: number }> = {
  property: { base: 182, growth: 0.11 },
  construction: { base: 264, growth: 0.16 },
  liability: { base: 74, growth: 0.08 },
  marine: { base: 48, growth: 0.07 },
  motor: { base: 36, growth: 0.05 },
  medical: { base: 212, growth: 0.09 },
};

export function buildPremiumRows(): PremiumRow[] {
  const rows: PremiumRow[] = [];
  PREMIUM_YEARS.forEach((year, yearIndex) => {
    LINES.forEach((line, lineIndex) => {
      const profile = PREMIUM_PROFILE[line];
      const seed = yearIndex * 17 + lineIndex * 5 + 100;
      const budget = profile.base * Math.pow(1 + profile.growth, yearIndex);
      // Forecasts drift further from budget the further out they look.
      const drift = (0.03 + 0.015 * yearIndex) * wobble(seed) + 0.012 * yearIndex + 0.01;
      const forecast = budget * (1 + drift);
      const actual = year <= LAST_ACTUAL_YEAR ? forecast * (1 + 0.01 * wobble(seed + 9)) : null;
      rows.push({
        year,
        line,
        budget: Number(budget.toFixed(2)),
        forecast: Number(forecast.toFixed(2)),
        actual: actual === null ? null : Number(actual.toFixed(2)),
      });
    });
  });
  return rows;
}

export interface PremiumFilters {
  year: number;
  line: Line | 'all';
}

export interface PremiumTotals {
  budget: number;
  forecast: number;
  actual: number | null;
}

function premiumSum(rows: PremiumRow[]): PremiumTotals {
  const actuals = rows.filter((row) => row.actual !== null);
  return {
    budget: rows.reduce((sum, row) => sum + row.budget, 0),
    forecast: rows.reduce((sum, row) => sum + row.forecast, 0),
    actual:
      actuals.length === rows.length && rows.length > 0
        ? actuals.reduce((sum, row) => sum + row.actual!, 0)
        : null,
  };
}

const premiumForLine = (rows: PremiumRow[], line: Line | 'all') =>
  line === 'all' ? rows : rows.filter((row) => row.line === line);

export function premiumTotals(rows: PremiumRow[], filters: PremiumFilters): PremiumTotals {
  return premiumSum(premiumForLine(rows, filters.line).filter((row) => row.year === filters.year));
}

export function premiumByYear(rows: PremiumRow[], line: Line | 'all') {
  return PREMIUM_YEARS.map((year) => ({
    year,
    ...premiumSum(premiumForLine(rows, line).filter((row) => row.year === year)),
  }));
}

/** Every line for the selected year. The line filter is ignored so lines can be compared. */
export function premiumByLine(rows: PremiumRow[], year: number) {
  return LINES.map((line) => ({
    line,
    ...premiumSum(rows.filter((row) => row.year === year && row.line === line)),
  })).sort((a, b) => b.forecast - a.forecast);
}

/** Forecast against budget as a fraction: 0.05 means 5% over budget. */
export function variance(value: PremiumTotals): number | null {
  return value.budget > 0 ? value.forecast / value.budget - 1 : null;
}

/**
 * Illustrative model behind the Insurance Claims/Recovery dashboard.
 *
 * The real dashboard lives in Tableau Server. This stand-in reproduces its
 * logic with made-up figures: a set of open claims, each with a reserve, and
 * a forecast of when the insurers will pay.
 */

export interface OpenClaim {
  id: string;
  /** Amount reserved against the claim, SAR m. */
  reserve: number;
  /** Months since the claim was reported. */
  ageMonths: number;
}

/** "target" assumes the team's settlement standard; "estimated" uses the fitted settlement model. */
export type TimingBasis = 'target' | 'estimated';

export const RECOVERY_RATES = [1, 0.9, 0.75, 0.5] as const;
export type RecoveryRate = (typeof RECOVERY_RATES)[number];

/** First month of the forecast (month 1 to 12) and how far it runs. */
export const FORECAST_START = { year: 2026, month: 7 };
export const FORECAST_MONTHS = 36;

/** The team's standard: a claim should settle within this many months of being reported. */
export const TARGET_MONTHS = 12;
/** Median time from report to close in the fitted model, months. */
export const MEDIAN_CLOSE_MONTHS = 10;

const RESERVES = [
  15.0, 21.4, 18.2, 14.6, 12.9, 11.3, 10.8, 9.6, 8.9, 7.7, 6.8, 5.9, 5.2, 4.3, 3.1, 2.2, 1.4,
];
const AGES = [27, 3, 5, 2, 8, 6, 1, 11, 4, 14, 7, 9, 2, 19, 12, 5, 16];

export function buildOpenClaims(): OpenClaim[] {
  return RESERVES.map((reserve, index) => ({
    id: `CLM-${String(index + 1).padStart(3, '0')}`,
    reserve,
    ageMonths: AGES[index]!,
  }));
}

/**
 * Chance that a claim's recovery arrives in each future month (index 0 = next month).
 * The shares add up to 1; anything after the forecast window is in the last entry.
 */
export function paymentProfile(claim: OpenClaim, basis: TimingBasis): number[] {
  const months = FORECAST_MONTHS + 1;
  const weights = new Array<number>(months).fill(0);

  if (basis === 'target') {
    // Settle by the standard; claims already past it are expected within the quarter.
    const centre = Math.max(2, TARGET_MONTHS - claim.ageMonths);
    for (let month = 0; month < FORECAST_MONTHS; month += 1) {
      weights[month] = Math.exp(-Math.pow(month + 1 - centre, 2) / (2 * 1.6 * 1.6));
    }
  } else {
    // Larger and older claims take longer; payment timing is widely spread.
    const centre = 8.5 + claim.reserve * 0.6 + Math.min(claim.ageMonths, 12) * 0.35;
    const spread = 9;
    for (let month = 0; month < months + 24; month += 1) {
      const weight = Math.exp(-Math.pow(month + 1 - centre, 2) / (2 * spread * spread));
      weights[Math.min(month, FORECAST_MONTHS)]! += weight;
    }
  }

  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((weight) => weight / total);
}

export interface RecoveryMonth {
  /** Calendar position of the month. */
  year: number;
  month: number;
  /** Expected cash-in during the month, SAR m. */
  recovered: number;
  /** Expected cash-in in all earlier months, SAR m. */
  earlier: number;
}

export interface RecoveryForecast {
  months: RecoveryMonth[];
  expected: number;
  next12: number;
  beyond12: number;
  /** Part of `beyond12` still open after the forecast window. */
  beyondWindow: number;
  oldest: OpenClaim;
  openClaims: number;
}

export function forecastRecovery(
  claims: OpenClaim[],
  basis: TimingBasis,
  rate: RecoveryRate,
): RecoveryForecast {
  const monthly = new Array<number>(FORECAST_MONTHS + 1).fill(0);
  for (const claim of claims) {
    paymentProfile(claim, basis).forEach((share, index) => {
      monthly[index]! += claim.reserve * rate * share;
    });
  }

  let running = 0;
  const months: RecoveryMonth[] = monthly.slice(0, FORECAST_MONTHS).map((recovered, index) => {
    const position = FORECAST_START.month - 1 + index;
    const entry = {
      year: FORECAST_START.year + Math.floor(position / 12),
      month: (position % 12) + 1,
      recovered,
      earlier: running,
    };
    running += recovered;
    return entry;
  });

  const expected = claims.reduce((total, claim) => total + claim.reserve * rate, 0);
  const next12 = monthly.slice(0, 12).reduce((a, b) => a + b, 0);
  return {
    months,
    expected,
    next12,
    beyond12: expected - next12,
    beyondWindow: monthly[FORECAST_MONTHS]!,
    oldest: claims.reduce((oldest, claim) => (claim.ageMonths > oldest.ageMonths ? claim : oldest)),
    openClaims: claims.length,
  };
}

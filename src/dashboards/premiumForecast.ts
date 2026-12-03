/**
 * Illustrative model behind the Insurance Premium Budget Forecast dashboard.
 *
 * The real dashboard lives in Tableau Server. This stand-in reproduces its
 * logic with made-up figures: an in-force book of policies that runs off, plus
 * premium on new work awarded in the forecast years.
 */

export const FORECAST_YEARS = [2027, 2028, 2029, 2030] as const;
export type ForecastYear = (typeof FORECAST_YEARS)[number];

export interface Policy {
  id: string;
  /** CAPEX policies cover construction and end at expiry; OPEX policies renew every year. */
  type: 'capex' | 'opex';
  asset: string;
  /** Annual premium, SAR m. */
  premium: number;
  /** Expiry as year and month (1 to 12). */
  expiry: { year: number; month: number };
}

export interface PremiumAssumptions {
  /** Value of new work awarded in each forecast year, SAR m. */
  awards: Record<ForecastYear, number>;
  /** Yearly reduction in premium rates, percent. */
  rateDiscount: number;
}

export const DEFAULT_ASSUMPTIONS: PremiumAssumptions = {
  awards: { 2027: 100_000, 2028: 100_000, 2029: 100_000, 2030: 100_000 },
  rateDiscount: 5,
};

export const AWARD_LIMITS = { min: 0, max: 1_000_000, step: 5_000 };
export const DISCOUNT_LIMITS = { min: 0, max: 30, step: 0.5 };

/** Facts read from the policy register, not entered by the user. */
export const REGISTER_FACTS = {
  /** Premium as a share of contract value per year of construction. */
  weightedPremiumRate: 0.004,
  /** Median length of a CAPEX policy, months. */
  constructionMonths: 30,
};

const ASSETS = [
  'Port expansion',
  'Desalination plant',
  'Solar field',
  'Wind farm',
  'Hydrogen facility',
  'Logistics hub',
  'Residential district',
  'Transmission line',
  'Water network',
  'Industrial zone',
];

/** A repeatable number between 0 and 1, so the sample register is the same on every load. */
function sample(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

/** Builds the illustrative register: 40 CAPEX policies and 8 OPEX policies, about SAR 420 m in force. */
export function buildPolicyRegister(): Policy[] {
  const capexWeights = Array.from({ length: 40 }, (_, index) => 0.4 + 1.6 * sample(index + 1));
  const capexTotal = capexWeights.reduce((a, b) => a + b, 0);
  const opexWeights = Array.from({ length: 8 }, (_, index) => 0.5 + sample(index + 101));
  const opexTotal = opexWeights.reduce((a, b) => a + b, 0);

  const capex: Policy[] = capexWeights.map((weight, index) => ({
    id: `CAR-${String(index + 1).padStart(3, '0')}`,
    type: 'capex',
    asset: ASSETS[index % ASSETS.length]!,
    premium: Number(((weight / capexTotal) * 400.6).toFixed(2)),
    // Existing construction cover ends between January and December 2027.
    expiry: { year: 2027, month: 1 + Math.floor(sample(index + 51) * 10.8) },
  }));
  const opex: Policy[] = opexWeights.map((weight, index) => ({
    id: `OPS-${String(index + 1).padStart(3, '0')}`,
    type: 'opex',
    asset: ASSETS[(index * 3) % ASSETS.length]!,
    premium: Number(((weight / opexTotal) * 19.5).toFixed(2)),
    expiry: { year: 2026, month: 1 + Math.floor(sample(index + 151) * 12) },
  }));
  return [...capex, ...opex];
}

export interface YearForecast {
  year: ForecastYear;
  /** CAPEX premium on cover already in force, SAR m. */
  existing: number;
  /** CAPEX premium on work awarded in the forecast years, SAR m. */
  newAwards: number;
  /** OPEX renewals, SAR m. */
  opex: number;
  total: number;
}

export interface PremiumForecast {
  years: YearForecast[];
  inForce: { total: number; capex: number; opex: number; policies: number };
}

/**
 * Share of one year's awards that is under construction in each following year,
 * assuming awards land evenly through the year and cover lasts `months`.
 */
export function exposureByYear(months: number): number[] {
  const length = months / 12;
  const shares: number[] = [];
  for (let offset = 0; offset < Math.ceil(length) + 1; offset += 1) {
    // Average overlap of [u, u + length] with [offset, offset + 1] for u from 0 to 1.
    const steps = 200;
    let overlap = 0;
    for (let step = 0; step < steps; step += 1) {
      const start = (step + 0.5) / steps;
      overlap += Math.max(0, Math.min(offset + 1, start + length) - Math.max(offset, start));
    }
    shares.push(overlap / steps);
  }
  return shares;
}

export function forecastPremium(
  register: Policy[],
  assumptions: PremiumAssumptions,
): PremiumForecast {
  const capex = register.filter((policy) => policy.type === 'capex');
  const opex = register.filter((policy) => policy.type === 'opex');
  const sum = (policies: Policy[]) => policies.reduce((total, policy) => total + policy.premium, 0);
  const opexToday = sum(opex);
  const discount = Math.min(Math.max(assumptions.rateDiscount, 0), 100) / 100;
  const exposure = exposureByYear(REGISTER_FACTS.constructionMonths);

  const years = FORECAST_YEARS.map((year) => {
    // Existing cover earns premium only for the months before it expires.
    const existing = capex.reduce((total, policy) => {
      if (policy.expiry.year < year) return total;
      const months = policy.expiry.year > year ? 12 : policy.expiry.month;
      return total + (policy.premium * months) / 12;
    }, 0);

    // Each year's awards are insured while under construction, at that year's rate.
    const rate = REGISTER_FACTS.weightedPremiumRate * Math.pow(1 - discount, year - 2027);
    const newAwards = FORECAST_YEARS.reduce((total, awardYear) => {
      const share = exposure[year - awardYear];
      if (share === undefined || year < awardYear) return total;
      return total + Math.max(0, assumptions.awards[awardYear]) * rate * share;
    }, 0);

    const renewals = opexToday * Math.pow(1 - discount, year - 2026);
    return { year, existing, newAwards, opex: renewals, total: existing + newAwards + renewals };
  });

  return {
    years,
    inForce: {
      total: sum(register),
      capex: sum(capex),
      opex: opexToday,
      policies: register.length,
    },
  };
}

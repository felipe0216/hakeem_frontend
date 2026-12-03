import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ASSUMPTIONS,
  FORECAST_YEARS,
  buildPolicyRegister,
  exposureByYear,
  forecastPremium,
} from './premiumForecast';
import {
  FORECAST_MONTHS,
  buildOpenClaims,
  forecastRecovery,
  paymentProfile,
} from './recoveryTiming';

describe('premium forecast', () => {
  const register = buildPolicyRegister();
  const base = forecastPremium(register, DEFAULT_ASSUMPTIONS);
  const year = (forecast: typeof base, y: number) => forecast.years.find((e) => e.year === y)!;

  it('has a stable register of 48 policies worth about SAR 420 m', () => {
    expect(buildPolicyRegister()).toEqual(register);
    expect(register).toHaveLength(48);
    expect(base.inForce.capex).toBeCloseTo(401, 0);
    expect(base.inForce.total).toBeCloseTo(420.6, 0);
    expect(new Set(register.map((p) => p.id)).size).toBe(48);
  });

  it('spreads a year of awards across the construction period', () => {
    const shares = exposureByYear(30);
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(2.5, 2);
    expect(shares[0]).toBeCloseTo(0.5, 2);
    expect(shares[1]).toBeCloseTo(1, 2);
  });

  it('adds up each year from its three parts', () => {
    for (const entry of base.years) {
      expect(entry.total).toBeCloseTo(entry.existing + entry.newAwards + entry.opex, 6);
      expect(entry.total).toBeGreaterThan(0);
    }
    expect(base.years.map((e) => e.year)).toEqual([...FORECAST_YEARS]);
  });

  it('runs existing cover off after 2027', () => {
    expect(year(base, 2027).existing).toBeGreaterThan(100);
    expect(year(base, 2028).existing).toBe(0);
  });

  it('grows with new awards and is unaffected by awards in later years', () => {
    const more = forecastPremium(register, {
      ...DEFAULT_ASSUMPTIONS,
      awards: { ...DEFAULT_ASSUMPTIONS.awards, 2029: 200_000 },
    });
    expect(year(more, 2029).newAwards).toBeGreaterThan(year(base, 2029).newAwards);
    expect(year(more, 2030).newAwards).toBeGreaterThan(year(base, 2030).newAwards);
    expect(year(more, 2028).total).toBeCloseTo(year(base, 2028).total, 6);
  });

  it('leaves only renewals and run-off when nothing new is awarded', () => {
    const none = forecastPremium(register, {
      awards: { 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
      rateDiscount: 5,
    });
    expect(none.years.every((e) => e.newAwards === 0)).toBe(true);
    expect(year(none, 2030).total).toBeCloseTo(year(none, 2030).opex, 6);
  });

  it('lowers premium with a bigger rate discount, and holds renewals flat with none', () => {
    const steep = forecastPremium(register, { ...DEFAULT_ASSUMPTIONS, rateDiscount: 10 });
    expect(year(steep, 2030).total).toBeLessThan(year(base, 2030).total);
    const flat = forecastPremium(register, { ...DEFAULT_ASSUMPTIONS, rateDiscount: 0 });
    expect(year(flat, 2030).opex).toBeCloseTo(base.inForce.opex, 6);
  });

  it('copes with out-of-range input', () => {
    const odd = forecastPremium(register, {
      awards: { 2027: -50, 2028: 0, 2029: 0, 2030: 0 },
      rateDiscount: 500,
    });
    expect(odd.years.every((e) => Number.isFinite(e.total) && e.total >= 0)).toBe(true);
  });
});

describe('recovery timing', () => {
  const claims = buildOpenClaims();
  const estimated = forecastRecovery(claims, 'estimated', 1);
  const target = forecastRecovery(claims, 'target', 1);

  it('has 17 open claims and finds the oldest', () => {
    expect(claims).toHaveLength(17);
    expect(estimated.openClaims).toBe(17);
    expect(estimated.oldest).toMatchObject({ ageMonths: 27, reserve: 15 });
  });

  it('gives every claim a payment profile that adds up to 1', () => {
    for (const claim of claims) {
      for (const basis of ['target', 'estimated'] as const) {
        const profile = paymentProfile(claim, basis);
        expect(profile).toHaveLength(FORECAST_MONTHS + 1);
        expect(profile.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
        expect(profile.every((share) => share >= 0)).toBe(true);
      }
    }
  });

  it('splits the expected recovery into the next 12 months and later', () => {
    expect(estimated.expected).toBeCloseTo(159.3, 2);
    expect(estimated.next12 + estimated.beyond12).toBeCloseTo(estimated.expected, 6);
    expect(estimated.next12 / estimated.expected).toBeGreaterThan(0.2);
    expect(estimated.next12 / estimated.expected).toBeLessThan(0.3);
    expect(estimated.beyondWindow).toBeGreaterThan(0);
    expect(estimated.beyondWindow).toBeLessThan(estimated.beyond12);
  });

  it('builds a cumulative series over 36 months', () => {
    expect(estimated.months).toHaveLength(36);
    expect(estimated.months[0]).toMatchObject({ year: 2026, month: 7, earlier: 0 });
    expect(estimated.months[35]).toMatchObject({ year: 2029, month: 6 });
    const last = estimated.months[35]!;
    expect(last.earlier + last.recovered).toBeCloseTo(
      estimated.expected - estimated.beyondWindow,
      6,
    );
    expect(
      estimated.months.every((m, i) => i === 0 || m.earlier >= estimated.months[i - 1]!.earlier),
    ).toBe(true);
  });

  it('recovers sooner on the target basis', () => {
    expect(target.next12).toBeGreaterThan(estimated.next12);
    expect(target.expected).toBeCloseTo(estimated.expected, 6);
  });

  it('scales with the recovery rate', () => {
    const half = forecastRecovery(claims, 'estimated', 0.5);
    expect(half.expected).toBeCloseTo(estimated.expected / 2, 6);
    expect(half.next12).toBeCloseTo(estimated.next12 / 2, 6);
  });
});

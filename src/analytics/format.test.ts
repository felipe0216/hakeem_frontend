import { describe, expect, it } from 'vitest';
import { compactParts, formatPercent, formatSigned, niceRange, niceScale } from './format';

describe('number formatting', () => {
  it('formats percentages and signed values', () => {
    expect(formatPercent(0.1068, 'en')).toBe('10.7%');
    expect(formatSigned(1.24, 'en')).toBe('+1.2');
    expect(formatSigned(-0.44, 'en')).toBe('−0.4');
    expect(formatSigned(0.01, 'en')).toBe('0.0');
  });

  it('keeps Latin digits in Arabic and keeps signs in front', () => {
    expect(formatPercent(0.5, 'ar')).toMatch(/50/);
    expect(formatSigned(2.1, 'ar')).toBe('\u200e+2.1');
  });

  it('splits a compact number into number and unit word', () => {
    expect(compactParts(33_571_917, 'en')).toEqual({ number: '33.6M', unit: '' });
    const arabic = compactParts(33_571_917, 'ar');
    expect(arabic.number).toBe('33.6');
    expect(arabic.unit.length).toBeGreaterThan(1);
  });
});

describe('axis scales', () => {
  it('rounds a zero-based axis up to a clean number', () => {
    expect(niceScale(20.6)).toEqual({ max: 30, ticks: [0, 10, 20, 30] });
    expect(niceScale(17)).toEqual({ max: 20, ticks: [0, 5, 10, 15, 20] });
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
    const scale = niceScale(8_900_000);
    expect(scale.max).toBeGreaterThanOrEqual(8_900_000);
    expect(scale.ticks.length).toBeLessThanOrEqual(7);
  });

  it('brackets a range without forcing zero', () => {
    const range = niceRange(29_100_000, 34_300_000);
    expect(range.min).toBeLessThanOrEqual(29_100_000);
    expect(range.max).toBeGreaterThanOrEqual(34_300_000);
    expect(range.min).toBeGreaterThan(0);
    expect(niceRange(5, 5).ticks).toEqual([5]);
  });
});

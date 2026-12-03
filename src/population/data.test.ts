import { describe, expect, it } from 'vitest';
import { answerPopulationQuestion } from './ask';
import {
  AGE_GROUPS,
  REGIONS,
  buildIllustrativeRows,
  medianAge,
  totalFor,
  totalsByAgeAndGender,
  totalsByNationality,
  totalsByRegion,
  totalsByYear,
  workingAgeShare,
  type PopulationFilters,
} from './data';

const rows = buildIllustrativeRows();
const all: PopulationFilters = { year: 2025, region: 'all', nationality: 'all' };

describe('illustrative dataset', () => {
  it('has one row per combination and no negative counts', () => {
    expect(rows).toHaveLength(8 * REGIONS.length * AGE_GROUPS.length * 2 * 2);
    expect(rows.every((row) => row.count >= 0 && Number.isInteger(row.count))).toBe(true);
  });
});

describe('aggregations agree with each other', () => {
  const total = totalFor(rows, all);

  it('regions add up to the total', () => {
    expect(totalsByRegion(rows, all).reduce((sum, r) => sum + r.value, 0)).toBe(total);
  });

  it('age and gender bands add up to the total', () => {
    expect(totalsByAgeAndGender(rows, all).reduce((s, b) => s + b.male + b.female, 0)).toBe(total);
  });

  it('nationalities add up to the total', () => {
    const split = totalsByNationality(rows, all);
    expect(split.national + split.nonNational).toBe(total);
  });

  it('the yearly series matches the selected year', () => {
    const series = totalsByYear(rows, all);
    expect(series).toHaveLength(8);
    expect(series.at(-1)).toEqual({ year: 2025, value: total });
    expect(series.every((point, i) => i === 0 || point.value > series[i - 1]!.value)).toBe(true);
  });

  it('filters narrow the totals', () => {
    const eastern = totalFor(rows, { ...all, region: 'eastern' });
    const easternNationals = totalFor(rows, { ...all, region: 'eastern', nationality: 'national' });
    expect(eastern).toBeLessThan(total);
    expect(easternNationals).toBeLessThan(eastern);
  });

  it('region comparison ignores the region filter and is sorted largest first', () => {
    const regions = totalsByRegion(rows, { ...all, region: 'northern' });
    expect(regions).toHaveLength(5);
    expect(regions[0]!.value).toBeGreaterThan(regions[4]!.value);
  });

  it('has no previous-year value for the first year', () => {
    expect(totalsByRegion(rows, { ...all, year: 2018 })[0]!.previous).toBeNull();
    expect(totalsByRegion(rows, all)[0]!.previous).toBeGreaterThan(0);
  });
});

describe('derived figures', () => {
  it('estimates a sensible median age and working-age share', () => {
    const bands = totalsByAgeAndGender(rows, all);
    expect(medianAge(bands)).toBeGreaterThan(20);
    expect(medianAge(bands)).toBeLessThan(45);
    expect(workingAgeShare(bands)).toBeGreaterThan(0.5);
    expect(workingAgeShare(bands)).toBeLessThan(0.9);
  });

  it('returns null when there is nobody', () => {
    expect(medianAge([{ male: 0, female: 0 }])).toBeNull();
    expect(workingAgeShare([])).toBeNull();
  });

  it('puts the median in the middle of a single band', () => {
    const bands = AGE_GROUPS.map((_, index) => ({
      male: index === 2 ? 50 : 0,
      female: index === 2 ? 50 : 0,
    }));
    expect(medianAge(bands)).toBe(30);
  });
});

describe('answerPopulationQuestion', () => {
  const ask = (text: string, from = all) => answerPopulationQuestion(text, from, all);

  it('reads a region and a year', () => {
    expect(ask('Show the Eastern region in 2022')).toEqual({
      year: 2022,
      region: 'eastern',
      nationality: 'all',
    });
  });

  it('tells non-nationals from nationals', () => {
    expect(ask('Non-nationals only')?.nationality).toBe('nonNational');
    expect(ask('nationals in the south')).toMatchObject({
      nationality: 'national',
      region: 'southern',
    });
  });

  it('keeps the year inside the data', () => {
    expect(ask('what about 2040?')?.year).toBe(2025);
    expect(ask('and 2001')?.year).toBe(2018);
  });

  it('resets', () => {
    expect(
      ask('Reset the filters', { year: 2020, region: 'central', nationality: 'national' }),
    ).toEqual(all);
  });

  it('understands Arabic', () => {
    expect(ask('اعرض المنطقة الشرقية في ٢٠٢٢')).toMatchObject({ year: 2022, region: 'eastern' });
    expect(ask('غير المواطنين فقط')?.nationality).toBe('nonNational');
    expect(ask('أعد ضبط عوامل التصفية', { ...all, year: 2019 })).toEqual(all);
  });

  it('returns null when nothing matches', () => {
    expect(ask('hello there')).toBeNull();
    expect(ask('')).toBeNull();
  });
});

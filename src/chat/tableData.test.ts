import { describe, expect, it } from 'vitest';
import { chartSeries, parseNumber } from './tableData';

describe('parseNumber', () => {
  it('reads common number formats', () => {
    expect(parseNumber('48.2')).toBe(48.2);
    expect(parseNumber('1,234')).toBe(1234);
    expect(parseNumber('+6.1%')).toBe(6.1);
    expect(parseNumber('-1.8%')).toBe(-1.8);
    expect(parseNumber('−1.8')).toBe(-1.8);
    expect(parseNumber('$12')).toBe(12);
  });

  it('rejects text, blanks and mixed content', () => {
    expect(parseNumber('Central')).toBeNull();
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('Q3 2025')).toBeNull();
    expect(parseNumber('1.2.3')).toBeNull();
  });
});

describe('chartSeries', () => {
  const headers = ['Region', 'Sales', 'Note', 'Change'];
  const rows = [
    ['Central', '48.2', 'ok', '+6.1%'],
    ['Eastern', '36.7', 'ok', '-2.4%'],
  ];

  it('charts only fully numeric columns', () => {
    const series = chartSeries({ headers, rows });
    expect(series.map((entry) => entry.header)).toEqual(['Sales', 'Change']);
    expect(series[1]!.points[1]).toEqual({ label: 'Eastern', value: -2.4, display: '-2.4%' });
  });

  it('returns nothing for tables that are too small, too large or have no numbers', () => {
    expect(chartSeries({ headers, rows: rows.slice(0, 1) })).toEqual([]);
    expect(
      chartSeries({
        headers: ['A', 'B'],
        rows: [
          ['x', 'y'],
          ['z', 'w'],
        ],
      }),
    ).toEqual([]);
    const many = Array.from({ length: 30 }, (_, index) => [`r${index}`, '1']);
    expect(chartSeries({ headers: ['A', 'B'], rows: many })).toEqual([]);
  });
});

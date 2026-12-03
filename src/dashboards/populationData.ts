/**
 * The data behind the Population Dashboard.
 *
 * `PopulationSource` is the contract the page depends on. The illustrative source
 * generates a made-up but internally consistent dataset so the page works on its
 * own; replace it with a client for the real aggregated data and nothing else changes.
 */

export const REGIONS = ['central', 'eastern', 'western', 'northern', 'southern'] as const;
export type Region = (typeof REGIONS)[number];
export const AGE_GROUPS = ['0-14', '15-24', '25-34', '35-44', '45-54', '55-64', '65+'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];
export type Gender = 'male' | 'female';
export type Nationality = 'national' | 'nonNational';

export interface PopulationRow {
  year: number;
  region: Region;
  age: AgeGroup;
  gender: Gender;
  nationality: Nationality;
  count: number;
}

export interface PopulationFilters {
  year: number;
  region: Region | 'all';
  nationality: Nationality | 'all';
}

export interface PopulationDataset {
  rows: PopulationRow[];
  years: number[];
  refreshedAt: Date;
}

export interface PopulationSource {
  load(): Promise<PopulationDataset>;
}

export const FIRST_YEAR = 2018;
export const LAST_YEAR = 2025;

const REGION_PROFILE: Record<Region, { start: number; growth: number; nonNational: number }> = {
  central: { start: 8_400_000, growth: 0.027, nonNational: 0.41 },
  western: { start: 8_800_000, growth: 0.019, nonNational: 0.39 },
  eastern: { start: 5_000_000, growth: 0.023, nonNational: 0.35 },
  southern: { start: 4_300_000, growth: 0.011, nonNational: 0.17 },
  northern: { start: 2_600_000, growth: 0.016, nonNational: 0.15 },
};

const AGE_SHARE: Record<Nationality, number[]> = {
  national: [0.3, 0.17, 0.16, 0.13, 0.1, 0.08, 0.06],
  nonNational: [0.1, 0.08, 0.3, 0.28, 0.16, 0.06, 0.02],
};

const MALE_SHARE: Record<Nationality, number[]> = {
  national: [0.51, 0.51, 0.505, 0.5, 0.5, 0.495, 0.48],
  nonNational: [0.52, 0.56, 0.74, 0.76, 0.75, 0.7, 0.6],
};

/** Builds the illustrative dataset: every year, region, age group, gender and nationality. */
export function buildIllustrativeRows(): PopulationRow[] {
  const rows: PopulationRow[] = [];
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
    const elapsed = year - FIRST_YEAR;
    for (const region of REGIONS) {
      const profile = REGION_PROFILE[region];
      const total = profile.start * Math.pow(1 + profile.growth, elapsed);
      const nonNationalShare = profile.nonNational + 0.003 * elapsed;
      for (const nationality of ['national', 'nonNational'] as const) {
        const group =
          total * (nationality === 'national' ? 1 - nonNationalShare : nonNationalShare);
        // The population ages slightly each year: the youngest band shrinks, the oldest grows.
        const shares = AGE_SHARE[nationality].map((share, index) => {
          const drift = nationality === 'national' ? 0.002 * elapsed : 0.0005 * elapsed;
          if (index === 0) return share - drift;
          if (index === AGE_GROUPS.length - 1) return share + drift / 2;
          if (index === 3) return share + drift / 2;
          return share;
        });
        AGE_GROUPS.forEach((age, index) => {
          const people = group * shares[index]!;
          const male = people * MALE_SHARE[nationality][index]!;
          rows.push({ year, region, age, gender: 'male', nationality, count: Math.round(male) });
          rows.push({
            year,
            region,
            age,
            gender: 'female',
            nationality,
            count: Math.round(people - male),
          });
        });
      }
    }
  }
  return rows;
}

export class IllustrativePopulationSource implements PopulationSource {
  async load(): Promise<PopulationDataset> {
    const rows = buildIllustrativeRows();
    return {
      rows,
      years: Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, index) => FIRST_YEAR + index),
      refreshedAt: new Date(),
    };
  }
}

// ----- Aggregation -----

type Scope = Pick<PopulationFilters, 'region' | 'nationality'>;

function inScope(row: PopulationRow, scope: Scope): boolean {
  return (
    (scope.region === 'all' || row.region === scope.region) &&
    (scope.nationality === 'all' || row.nationality === scope.nationality)
  );
}

function sum(rows: PopulationRow[]): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

export function totalFor(rows: PopulationRow[], filters: PopulationFilters): number {
  return sum(rows.filter((row) => row.year === filters.year && inScope(row, filters)));
}

/** Total for every year, for the scope's region and nationality. */
export function totalsByYear(
  rows: PopulationRow[],
  scope: Scope,
): { year: number; value: number }[] {
  const totals = new Map<number, number>();
  for (const row of rows) {
    if (inScope(row, scope)) totals.set(row.year, (totals.get(row.year) ?? 0) + row.count);
  }
  return [...totals.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, value]) => ({ year, value }));
}

/** Total for every region in the selected year. The region filter is ignored so regions can be compared. */
export function totalsByRegion(
  rows: PopulationRow[],
  filters: PopulationFilters,
): { region: Region; value: number; previous: number | null }[] {
  const scope: Scope = { region: 'all', nationality: filters.nationality };
  return REGIONS.map((region) => {
    const pick = (year: number) =>
      sum(rows.filter((row) => row.year === year && row.region === region && inScope(row, scope)));
    const hasPrevious = rows.some((row) => row.year === filters.year - 1);
    return {
      region,
      value: pick(filters.year),
      previous: hasPrevious ? pick(filters.year - 1) : null,
    };
  }).sort((a, b) => b.value - a.value);
}

export function totalsByAgeAndGender(
  rows: PopulationRow[],
  filters: PopulationFilters,
): { age: AgeGroup; male: number; female: number }[] {
  const selected = rows.filter((row) => row.year === filters.year && inScope(row, filters));
  return AGE_GROUPS.map((age) => ({
    age,
    male: sum(selected.filter((row) => row.age === age && row.gender === 'male')),
    female: sum(selected.filter((row) => row.age === age && row.gender === 'female')),
  }));
}

/** Nationals and non-nationals in the selected year and region. The nationality filter is ignored. */
export function totalsByNationality(
  rows: PopulationRow[],
  filters: PopulationFilters,
): Record<Nationality, number> {
  const selected = rows.filter(
    (row) =>
      row.year === filters.year && inScope(row, { region: filters.region, nationality: 'all' }),
  );
  return {
    national: sum(selected.filter((row) => row.nationality === 'national')),
    nonNational: sum(selected.filter((row) => row.nationality === 'nonNational')),
  };
}

const AGE_BOUNDS = [0, 15, 25, 35, 45, 55, 65, 90];

/** Median age, estimated by assuming ages are spread evenly within each age group. */
export function medianAge(byAge: { male: number; female: number }[]): number | null {
  const counts = byAge.map((band) => band.male + band.female);
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  let running = 0;
  for (let index = 0; index < counts.length; index += 1) {
    const count = counts[index]!;
    if (running + count >= total / 2) {
      const within = count === 0 ? 0 : (total / 2 - running) / count;
      return AGE_BOUNDS[index]! + within * (AGE_BOUNDS[index + 1]! - AGE_BOUNDS[index]!);
    }
    running += count;
  }
  return null;
}

/** Share of people aged 15 to 64. */
export function workingAgeShare(byAge: { male: number; female: number }[]): number | null {
  const counts = byAge.map((band) => band.male + band.female);
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  return counts.slice(1, 6).reduce((a, b) => a + b, 0) / total;
}

/**
 * The scenario model behind the Scenario Analyst page.
 *
 * `ScenarioModel` is the contract the page depends on. `IllustrativeScenarioModel`
 * is a small stand-in with made-up economics so the page works on its own; replace
 * it with a client for the governed model and the page needs no other change.
 */

export type DriverKey = 'revenueGrowth' | 'capexPhasing' | 'opexInflation' | 'tariff';
export type ScenarioInputs = Record<DriverKey, number>;
export type PresetKey = 'base' | 'upside' | 'stress';

export interface Driver {
  key: DriverKey;
  min: number;
  max: number;
  step: number;
  unit: 'percent' | 'years' | 'tariff';
}

export const DRIVERS: Driver[] = [
  { key: 'revenueGrowth', min: 0, max: 12, step: 0.5, unit: 'percent' },
  { key: 'capexPhasing', min: 3, max: 8, step: 1, unit: 'years' },
  { key: 'opexInflation', min: 0, max: 8, step: 0.5, unit: 'percent' },
  { key: 'tariff', min: 120, max: 260, step: 2, unit: 'tariff' },
];

export const PRESETS: Record<PresetKey, ScenarioInputs> = {
  base: { revenueGrowth: 5, capexPhasing: 5, opexInflation: 3, tariff: 180 },
  upside: { revenueGrowth: 7, capexPhasing: 4, opexInflation: 2.5, tariff: 200 },
  stress: { revenueGrowth: 3, capexPhasing: 7, opexInflation: 5, tariff: 160 },
};

export interface ScenarioResult {
  /** Internal rate of return as a fraction (0.1 = 10%), or null if it cannot be found. */
  irr: number | null;
  /** Largest single-year funding need, SAR bn, and the year it falls in. */
  peakFunding: number;
  peakFundingYear: number;
  /** First year in which cumulative cash flow turns positive, or null if never within the horizon. */
  breakEvenYear: number | null;
  /** Net funding need for each charted year, SAR bn. */
  fundingByYear: { year: number; value: number }[];
}

export interface ScenarioRun {
  id: number;
  at: Date;
  modelName: string;
  inputs: ScenarioInputs;
  base: ScenarioResult;
  scenario: ScenarioResult;
}

export interface ScenarioModel {
  run(inputs: ScenarioInputs): Promise<ScenarioRun>;
}

export const START_YEAR = 2026;
export const HORIZON_YEARS = 25;
const CHART_YEARS = 6;
const TOTAL_CAPEX = 60;
const FULL_REVENUE = 6.4;
const BASE_TARIFF = 180;

export function clampToDriver(driver: Driver, value: number): number {
  const stepped = Math.round((value - driver.min) / driver.step) * driver.step + driver.min;
  return Math.min(driver.max, Math.max(driver.min, Number(stepped.toFixed(4))));
}

export function sameInputs(a: ScenarioInputs, b: ScenarioInputs): boolean {
  return DRIVERS.every((driver) => Math.abs(a[driver.key] - b[driver.key]) < 1e-9);
}

/** Which preset these inputs match, if any. */
export function matchingPreset(inputs: ScenarioInputs): PresetKey | null {
  return (
    (Object.keys(PRESETS) as PresetKey[]).find((key) => sameInputs(PRESETS[key], inputs)) ?? null
  );
}

/** Yearly cash flows, SAR bn. Spending is front-loaded; revenue ramps up as capacity is built. */
function cashFlows(inputs: ScenarioInputs): number[] {
  const years = Math.max(1, Math.round(inputs.capexPhasing));
  const weightTotal = (years * (years + 1)) / 2;
  const flows: number[] = [];
  let built = 0;
  for (let index = 0; index < HORIZON_YEARS; index += 1) {
    const capex = index < years ? (TOTAL_CAPEX * (years - index)) / weightTotal : 0;
    const revenue =
      FULL_REVENUE *
      built *
      (inputs.tariff / BASE_TARIFF) *
      Math.pow(1 + inputs.revenueGrowth / 100, index);
    const opex = (0.6 + 1.7 * built) * Math.pow(1 + inputs.opexInflation / 100, index);
    flows.push(revenue - opex - capex);
    built = Math.min(1, built + capex / TOTAL_CAPEX);
  }
  return flows;
}

function npv(flows: number[], rate: number): number {
  return flows.reduce((total, flow, index) => total + flow / Math.pow(1 + rate, index), 0);
}

/** Internal rate of return by bisection. */
function irr(flows: number[]): number | null {
  let low = -0.9;
  let high = 1;
  if (npv(flows, low) * npv(flows, high) > 0) return null;
  for (let step = 0; step < 80; step += 1) {
    const middle = (low + high) / 2;
    if (npv(flows, low) * npv(flows, middle) <= 0) high = middle;
    else low = middle;
  }
  return (low + high) / 2;
}

export function computeScenario(inputs: ScenarioInputs): ScenarioResult {
  const flows = cashFlows(inputs);
  const needs = flows.map((flow) => Math.max(0, -flow));
  const peakFunding = Math.max(...needs);
  let cumulative = 0;
  let breakEvenYear: number | null = null;
  flows.forEach((flow, index) => {
    cumulative += flow;
    if (breakEvenYear === null && index > 0 && cumulative >= 0) breakEvenYear = START_YEAR + index;
  });
  return {
    irr: irr(flows),
    peakFunding,
    peakFundingYear: START_YEAR + needs.indexOf(peakFunding),
    breakEvenYear,
    fundingByYear: needs
      .slice(0, CHART_YEARS)
      .map((value, index) => ({ year: START_YEAR + index, value })),
  };
}

/** The driver that, changed on its own from the base case, moves IRR the most. */
export function mainDriver(inputs: ScenarioInputs): { key: DriverKey; irrDelta: number } | null {
  const baseIrr = computeScenario(PRESETS.base).irr;
  if (baseIrr === null) return null;
  let best: { key: DriverKey; irrDelta: number } | null = null;
  for (const driver of DRIVERS) {
    if (Math.abs(inputs[driver.key] - PRESETS.base[driver.key]) < 1e-9) continue;
    const alone = computeScenario({ ...PRESETS.base, [driver.key]: inputs[driver.key] }).irr;
    if (alone === null) continue;
    const irrDelta = alone - baseIrr;
    if (!best || Math.abs(irrDelta) > Math.abs(best.irrDelta)) best = { key: driver.key, irrDelta };
  }
  return best;
}

export class IllustrativeScenarioModel implements ScenarioModel {
  private runs = 0;

  constructor(private readonly delayMs = 650) {}

  async run(inputs: ScenarioInputs): Promise<ScenarioRun> {
    if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    this.runs += 1;
    return {
      id: 1000 + this.runs,
      at: new Date(),
      modelName: 'illustrative',
      inputs: { ...inputs },
      base: computeScenario(PRESETS.base),
      scenario: computeScenario(inputs),
    };
  }
}

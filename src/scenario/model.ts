/**
 * The scenario models behind the Scenario Analyst page.
 *
 * `ScenarioModel` is the contract the page depends on. `IllustrativeScenarioModel`
 * is a small stand-in with made-up economics so the page works on its own; replace
 * it with a client for the governed model and the page needs no other change.
 *
 * Each entry in `MODELS` describes one model: its drivers, presets and scale.
 */

export type ModelId = 'enowa' | 'oxagon';
export type PresetKey = 'base' | 'upside' | 'stress';
export type ScenarioInputs = Record<string, number>;

export interface Driver {
  key: string;
  min: number;
  max: number;
  step: number;
  unit: 'percent' | 'years' | 'tariff' | 'lease';
  /** What the driver does in the illustrative economics. */
  role: 'growth' | 'phasing' | 'inflation' | 'price';
}

export interface ModelSpec {
  id: ModelId;
  drivers: Driver[];
  presets: Record<PresetKey, ScenarioInputs>;
  /** Scale of the illustrative economics, SAR bn. */
  economics: { totalCapex: number; fullRevenue: number; fixedOpex: number; variableOpex: number };
}

export const MODELS: Record<ModelId, ModelSpec> = {
  enowa: {
    id: 'enowa',
    drivers: [
      { key: 'revenueGrowth', min: 0, max: 12, step: 0.5, unit: 'percent', role: 'growth' },
      { key: 'capexPhasing', min: 3, max: 8, step: 1, unit: 'years', role: 'phasing' },
      { key: 'opexInflation', min: 0, max: 8, step: 0.5, unit: 'percent', role: 'inflation' },
      { key: 'tariff', min: 120, max: 260, step: 2, unit: 'tariff', role: 'price' },
    ],
    presets: {
      base: { revenueGrowth: 5, capexPhasing: 5, opexInflation: 3, tariff: 180 },
      upside: { revenueGrowth: 7, capexPhasing: 4, opexInflation: 2.5, tariff: 200 },
      stress: { revenueGrowth: 3, capexPhasing: 7, opexInflation: 5, tariff: 160 },
    },
    economics: { totalCapex: 60, fullRevenue: 6.4, fixedOpex: 0.6, variableOpex: 1.7 },
  },
  oxagon: {
    id: 'oxagon',
    drivers: [
      { key: 'throughputGrowth', min: 0, max: 14, step: 0.5, unit: 'percent', role: 'growth' },
      { key: 'capexPhasing', min: 3, max: 8, step: 1, unit: 'years', role: 'phasing' },
      { key: 'opexInflation', min: 0, max: 8, step: 0.5, unit: 'percent', role: 'inflation' },
      { key: 'leaseRate', min: 60, max: 160, step: 2, unit: 'lease', role: 'price' },
    ],
    presets: {
      base: { throughputGrowth: 6, capexPhasing: 6, opexInflation: 3, leaseRate: 100 },
      upside: { throughputGrowth: 9, capexPhasing: 5, opexInflation: 2.5, leaseRate: 112 },
      stress: { throughputGrowth: 3, capexPhasing: 8, opexInflation: 5, leaseRate: 88 },
    },
    economics: { totalCapex: 42, fullRevenue: 4.3, fixedOpex: 0.5, variableOpex: 1.1 },
  },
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
  modelId: ModelId;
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

export function clampToDriver(driver: Driver, value: number): number {
  const stepped = Math.round((value - driver.min) / driver.step) * driver.step + driver.min;
  return Math.min(driver.max, Math.max(driver.min, Number(stepped.toFixed(4))));
}

export function sameInputs(spec: ModelSpec, a: ScenarioInputs, b: ScenarioInputs): boolean {
  return spec.drivers.every((driver) => Math.abs(a[driver.key]! - b[driver.key]!) < 1e-9);
}

/** Which preset these inputs match, if any. */
export function matchingPreset(spec: ModelSpec, inputs: ScenarioInputs): PresetKey | null {
  return (
    (Object.keys(spec.presets) as PresetKey[]).find((key) =>
      sameInputs(spec, spec.presets[key], inputs),
    ) ?? null
  );
}

function valueOf(spec: ModelSpec, inputs: ScenarioInputs, role: Driver['role']): number {
  const driver = spec.drivers.find((item) => item.role === role)!;
  return inputs[driver.key]!;
}

/** Yearly cash flows, SAR bn. Spending is front-loaded; revenue ramps up as capacity is built. */
function cashFlows(spec: ModelSpec, inputs: ScenarioInputs): number[] {
  const { totalCapex, fullRevenue, fixedOpex, variableOpex } = spec.economics;
  const years = Math.max(1, Math.round(valueOf(spec, inputs, 'phasing')));
  const priceRatio = valueOf(spec, inputs, 'price') / valueOf(spec, spec.presets.base, 'price');
  const growth = valueOf(spec, inputs, 'growth') / 100;
  const inflation = valueOf(spec, inputs, 'inflation') / 100;
  const weightTotal = (years * (years + 1)) / 2;
  const flows: number[] = [];
  let built = 0;
  for (let index = 0; index < HORIZON_YEARS; index += 1) {
    const capex = index < years ? (totalCapex * (years - index)) / weightTotal : 0;
    const revenue = fullRevenue * built * priceRatio * Math.pow(1 + growth, index);
    const opex = (fixedOpex + variableOpex * built) * Math.pow(1 + inflation, index);
    flows.push(revenue - opex - capex);
    built = Math.min(1, built + capex / totalCapex);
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

export function computeScenario(spec: ModelSpec, inputs: ScenarioInputs): ScenarioResult {
  const flows = cashFlows(spec, inputs);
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
export function mainDriver(
  spec: ModelSpec,
  inputs: ScenarioInputs,
): { key: string; irrDelta: number } | null {
  const base = spec.presets.base;
  const baseIrr = computeScenario(spec, base).irr;
  if (baseIrr === null) return null;
  let best: { key: string; irrDelta: number } | null = null;
  for (const driver of spec.drivers) {
    if (Math.abs(inputs[driver.key]! - base[driver.key]!) < 1e-9) continue;
    const alone = computeScenario(spec, { ...base, [driver.key]: inputs[driver.key]! }).irr;
    if (alone === null) continue;
    const irrDelta = alone - baseIrr;
    if (!best || Math.abs(irrDelta) > Math.abs(best.irrDelta)) best = { key: driver.key, irrDelta };
  }
  return best;
}

export class IllustrativeScenarioModel implements ScenarioModel {
  private runs = 0;

  constructor(
    private readonly spec: ModelSpec,
    private readonly delayMs = 650,
  ) {}

  async run(inputs: ScenarioInputs): Promise<ScenarioRun> {
    if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    this.runs += 1;
    return {
      id: 1000 + this.runs,
      at: new Date(),
      modelId: this.spec.id,
      inputs: { ...inputs },
      base: computeScenario(this.spec, this.spec.presets.base),
      scenario: computeScenario(this.spec, inputs),
    };
  }
}

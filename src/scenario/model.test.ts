import { describe, expect, it } from 'vitest';
import { answerScenarioQuestion } from './ask';
import {
  IllustrativeScenarioModel,
  MODELS,
  clampToDriver,
  computeScenario,
  mainDriver,
  matchingPreset,
  type ModelId,
} from './model';

describe.each(Object.keys(MODELS) as ModelId[])('computeScenario for the %s model', (id) => {
  const spec = MODELS[id];
  const base = computeScenario(spec, spec.presets.base);
  const upside = computeScenario(spec, spec.presets.upside);
  const stress = computeScenario(spec, spec.presets.stress);
  const key = (role: string) => spec.drivers.find((driver) => driver.role === role)!.key;

  it('gives a plausible base case', () => {
    expect(base.irr).toBeGreaterThan(0.04);
    expect(base.irr).toBeLessThan(0.2);
    expect(base.breakEvenYear).toBeGreaterThan(2030);
    expect(base.fundingByYear).toHaveLength(6);
    expect(base.fundingByYear[0]!.year).toBe(2026);
  });

  it('orders the presets: stress below base below upside', () => {
    expect(stress.irr!).toBeLessThan(base.irr!);
    expect(base.irr!).toBeLessThan(upside.irr!);
    expect(upside.breakEvenYear!).toBeLessThanOrEqual(base.breakEvenYear!);
  });

  it('moves in the expected direction for each driver', () => {
    const change = (role: string, by: number) =>
      computeScenario(spec, {
        ...spec.presets.base,
        [key(role)]: spec.presets.base[key(role)]! + by,
      }).irr!;
    expect(change('price', 10)).toBeGreaterThan(base.irr!);
    expect(change('growth', 2)).toBeGreaterThan(base.irr!);
    expect(change('inflation', 3)).toBeLessThan(base.irr!);
  });

  it('spreads spending thinner with longer phasing', () => {
    const slow = computeScenario(spec, { ...spec.presets.base, [key('phasing')]: 8 });
    const fast = computeScenario(spec, { ...spec.presets.base, [key('phasing')]: 3 });
    expect(slow.peakFunding).toBeLessThan(fast.peakFunding);
  });

  it('never reports a negative funding need and stays finite at the extremes', () => {
    for (const pick of ['min', 'max'] as const) {
      const inputs = Object.fromEntries(spec.drivers.map((d) => [d.key, d[pick]]));
      const result = computeScenario(spec, inputs);
      expect(result.fundingByYear.every((p) => p.value >= 0 && Number.isFinite(p.value))).toBe(
        true,
      );
      expect(Number.isFinite(result.peakFunding)).toBe(true);
    }
  });

  it('has presets inside every driver range', () => {
    for (const preset of Object.values(spec.presets)) {
      for (const driver of spec.drivers) {
        expect(preset[driver.key]).toBeGreaterThanOrEqual(driver.min);
        expect(preset[driver.key]).toBeLessThanOrEqual(driver.max);
        expect(clampToDriver(driver, preset[driver.key]!)).toBe(preset[driver.key]);
      }
    }
  });
});

describe('the two models differ', () => {
  it('gives different base results', () => {
    const enowa = computeScenario(MODELS.enowa, MODELS.enowa.presets.base);
    const oxagon = computeScenario(MODELS.oxagon, MODELS.oxagon.presets.base);
    expect(enowa.peakFunding).not.toBe(oxagon.peakFunding);
  });
});

describe('helpers', () => {
  const spec = MODELS.enowa;
  const base = spec.presets.base;

  it('clamps and snaps values to a driver', () => {
    const tariff = spec.drivers.find((d) => d.key === 'tariff')!;
    expect(clampToDriver(tariff, 999)).toBe(260);
    expect(clampToDriver(tariff, 1)).toBe(120);
    expect(clampToDriver(tariff, 197.3)).toBe(198);
  });

  it('recognises presets', () => {
    expect(matchingPreset(spec, spec.presets.stress)).toBe('stress');
    expect(matchingPreset(spec, { ...base, tariff: 182 })).toBeNull();
  });

  it('names the driver with the biggest effect', () => {
    expect(mainDriver(spec, base)).toBeNull();
    expect(mainDriver(spec, { ...base, tariff: 220, opexInflation: 3.5 })?.key).toBe('tariff');
  });

  it('runs with increasing run numbers', async () => {
    const model = new IllustrativeScenarioModel(spec, 0);
    const first = await model.run(base);
    const second = await model.run(spec.presets.stress);
    expect(second.id).toBe(first.id + 1);
    expect(second.modelId).toBe('enowa');
    expect(second.scenario.irr).not.toBe(second.base.irr);
  });
});

describe('answerScenarioQuestion', () => {
  const spec = MODELS.enowa;
  const base = spec.presets.base;
  const ask = (text: string, from = base) => answerScenarioQuestion(text, from, spec);

  it('moves the tariff by a percentage or an amount', () => {
    expect(ask('What if the tariff rises 10%?')?.inputs.tariff).toBe(198);
    expect(ask('tariff falls by 20')?.inputs.tariff).toBe(160);
    expect(ask('lower the tariff')?.inputs.tariff).toBe(162);
  });

  it('sets a driver to a value', () => {
    expect(ask('Set revenue growth to 8%')?.inputs.revenueGrowth).toBe(8);
    expect(ask('capex phasing 7 years')?.inputs.capexPhasing).toBe(7);
  });

  it('moves rates by percentage points', () => {
    expect(ask('opex inflation increases by 2')?.inputs.opexInflation).toBe(5);
    expect(ask('revenue growth slower')?.inputs.revenueGrowth).toBe(4);
  });

  it('applies presets', () => {
    expect(ask('Run the stress case')?.inputs).toEqual(spec.presets.stress);
    expect(ask('reset', spec.presets.stress)?.inputs).toEqual(base);
  });

  it('understands Arabic, including Arabic digits', () => {
    expect(ask('ماذا لو ارتفعت التعرفة ١٠٪؟')?.inputs.tariff).toBe(198);
    expect(ask('اجعل نمو الإيرادات 8%')?.inputs.revenueGrowth).toBe(8);
    expect(ask('شغّل حالة الضغط')?.inputs).toEqual(spec.presets.stress);
  });

  it('keeps values inside the allowed range and lists what changed', () => {
    const answer = ask('tariff rises 500%');
    expect(answer?.inputs.tariff).toBe(260);
    expect(answer?.changes).toEqual([{ key: 'tariff', from: 180, to: 260 }]);
  });

  it('returns null for questions it cannot map', () => {
    expect(ask('what is the weather?')).toBeNull();
    expect(ask('   ')).toBeNull();
  });

  it('uses the drivers of the model it is asked about', () => {
    const oxagon = MODELS.oxagon;
    const askOxagon = (text: string) => answerScenarioQuestion(text, oxagon.presets.base, oxagon);
    expect(askOxagon('What if the lease rate rises 10%?')?.inputs.leaseRate).toBe(110);
    expect(askOxagon('Set throughput growth to 8%')?.inputs.throughputGrowth).toBe(8);
    expect(askOxagon('ماذا لو ارتفع الإيجار 10%؟')?.inputs.leaseRate).toBe(110);
    // The tariff belongs to the other model.
    expect(askOxagon('raise the tariff')).toBeNull();
  });
});

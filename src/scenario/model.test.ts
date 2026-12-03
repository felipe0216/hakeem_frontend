import { describe, expect, it } from 'vitest';
import { answerScenarioQuestion } from './ask';
import {
  DRIVERS,
  IllustrativeScenarioModel,
  PRESETS,
  clampToDriver,
  computeScenario,
  mainDriver,
  matchingPreset,
} from './model';

describe('computeScenario', () => {
  const base = computeScenario(PRESETS.base);
  const upside = computeScenario(PRESETS.upside);
  const stress = computeScenario(PRESETS.stress);

  it('gives a plausible base case', () => {
    expect(base.irr).toBeGreaterThan(0.05);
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
    const with_ = (change: object) => computeScenario({ ...PRESETS.base, ...change }).irr!;
    expect(with_({ tariff: 200 })).toBeGreaterThan(base.irr!);
    expect(with_({ revenueGrowth: 7 })).toBeGreaterThan(base.irr!);
    expect(with_({ opexInflation: 6 })).toBeLessThan(base.irr!);
  });

  it('spreads spending thinner with longer phasing', () => {
    const slow = computeScenario({ ...PRESETS.base, capexPhasing: 8 });
    expect(slow.peakFunding).toBeLessThan(base.peakFunding);
  });

  it('never reports a negative funding need and stays finite at the extremes', () => {
    for (const pick of ['min', 'max'] as const) {
      const inputs = Object.fromEntries(
        DRIVERS.map((d) => [d.key, d[pick]]),
      ) as typeof PRESETS.base;
      const result = computeScenario(inputs);
      expect(result.fundingByYear.every((p) => p.value >= 0 && Number.isFinite(p.value))).toBe(
        true,
      );
      expect(Number.isFinite(result.peakFunding)).toBe(true);
    }
  });
});

describe('helpers', () => {
  it('clamps and snaps values to a driver', () => {
    const tariff = DRIVERS.find((d) => d.key === 'tariff')!;
    expect(clampToDriver(tariff, 999)).toBe(260);
    expect(clampToDriver(tariff, 1)).toBe(120);
    expect(clampToDriver(tariff, 197.3)).toBe(198);
  });

  it('recognises presets', () => {
    expect(matchingPreset(PRESETS.stress)).toBe('stress');
    expect(matchingPreset({ ...PRESETS.base, tariff: 182 })).toBeNull();
  });

  it('names the driver with the biggest effect', () => {
    expect(mainDriver(PRESETS.base)).toBeNull();
    expect(mainDriver({ ...PRESETS.base, tariff: 220, opexInflation: 3.5 })?.key).toBe('tariff');
  });

  it('runs with increasing run numbers', async () => {
    const model = new IllustrativeScenarioModel(0);
    const first = await model.run(PRESETS.base);
    const second = await model.run(PRESETS.stress);
    expect(second.id).toBe(first.id + 1);
    expect(second.scenario.irr).not.toBe(second.base.irr);
  });
});

describe('answerScenarioQuestion', () => {
  const ask = (text: string, from = PRESETS.base) => answerScenarioQuestion(text, from);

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
    expect(ask('Run the stress case')?.inputs).toEqual(PRESETS.stress);
    expect(ask('reset', PRESETS.stress)?.inputs).toEqual(PRESETS.base);
  });

  it('understands Arabic, including Arabic digits', () => {
    expect(ask('ماذا لو ارتفعت التعرفة ١٠٪؟')?.inputs.tariff).toBe(198);
    expect(ask('اجعل نمو الإيرادات 8%')?.inputs.revenueGrowth).toBe(8);
    expect(ask('شغّل حالة الضغط')?.inputs).toEqual(PRESETS.stress);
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
});

import { normaliseDigits } from '../analytics/parseHelpers';
import {
  DRIVERS,
  PRESETS,
  clampToDriver,
  type DriverKey,
  type PresetKey,
  type ScenarioInputs,
} from './model';

export interface ScenarioChange {
  key: DriverKey;
  from: number;
  to: number;
}

export interface ScenarioAnswer {
  inputs: ScenarioInputs;
  changes: ScenarioChange[];
}

/**
 * Turns a plain-language question into new model inputs.
 *
 * This is a stand-in for Hakeem. It recognises presets, the four drivers, a
 * direction and a number, in English and Arabic. With the real agent connected,
 * the question goes to Hakeem and it returns the inputs to use instead.
 */
const PRESET_WORDS: [PresetKey, RegExp][] = [
  ['stress', /stress|downside|pessimis|ضغط|متشائم/i],
  ['upside', /upside|optimis|متفائل/i],
  ['base', /\bbase\b|reset|default|الأساس|الأساسية|أعد|إعادة/i],
];

const DRIVER_WORDS: [DriverKey, RegExp][] = [
  ['tariff', /tariff|price|تعرفة|التعرفة|سعر/i],
  ['capexPhasing', /capex|capital|phasing|رأسمالي|الرأسمالي|توزيع/i],
  ['opexInflation', /opex|inflation|operating cost|تضخم|تشغيلي/i],
  ['revenueGrowth', /revenue|growth|sales|إيراد|الإيرادات|نمو/i],
];

const UP =
  /rise|rises|rose|increase|raise|up\b|higher|faster|longer|ارتفع|ترتفع|ارتفاع|زاد|تزيد|زيادة|أعلى|أطول/i;
const DOWN =
  /fall|falls|fell|drop|decrease|reduce|cut|down\b|lower|slower|less|shorter|انخفض|تنخفض|انخفاض|نقص|تراجع|أقل|أقصر|خفض/i;
const SET = /\bset\b|\bto\b|=|make it|becomes|اجعل|إلى|يصبح|تصبح/i;

/** How far a driver moves when the question gives a direction but no number. */
const DEFAULT_MOVE: Record<DriverKey, number> = {
  revenueGrowth: 1,
  capexPhasing: 1,
  opexInflation: 1,
  tariff: 10,
};

export function answerScenarioQuestion(
  question: string,
  current: ScenarioInputs,
): ScenarioAnswer | null {
  const text = normaliseDigits(question).trim();
  if (!text) return null;

  const driverMatch = DRIVER_WORDS.find(([, pattern]) => pattern.test(text));
  let next: ScenarioInputs | null = null;

  if (driverMatch) {
    const key = driverMatch[0];
    const driver = DRIVERS.find((item) => item.key === key)!;
    const numberMatch = /(\d+(?:\.\d+)?)\s*(%)?/.exec(text);
    const amount = numberMatch ? Number(numberMatch[1]) : null;
    const isPercent = Boolean(numberMatch?.[2]);
    const direction = UP.test(text) ? 1 : DOWN.test(text) ? -1 : 0;

    let value: number | null = null;
    if (amount !== null && SET.test(text)) {
      // "Set X to 8" names the value outright, whatever other words appear.
      value = amount;
    } else if (direction !== 0) {
      if (key === 'tariff') {
        // "10%" is relative to the current tariff; a bare number is an amount in SAR.
        const move =
          amount === null
            ? (current.tariff * DEFAULT_MOVE.tariff) / 100
            : isPercent
              ? (current.tariff * amount) / 100
              : amount;
        value = current.tariff + direction * move;
      } else {
        // For rates and years, the number is how many points or years to move by.
        value = current[key] + direction * (amount ?? DEFAULT_MOVE[key]);
      }
    } else if (amount !== null) {
      value = amount;
    }
    if (value !== null) next = { ...current, [key]: clampToDriver(driver, value) };
  }

  if (!next) {
    const preset = PRESET_WORDS.find(([, pattern]) => pattern.test(text));
    if (preset) next = { ...PRESETS[preset[0]] };
  }
  if (!next) return null;

  const changes = DRIVERS.filter(
    (driver) => Math.abs(next[driver.key] - current[driver.key]) > 1e-9,
  ).map((driver) => ({ key: driver.key, from: current[driver.key], to: next[driver.key] }));
  return { inputs: next, changes };
}

import { normaliseDigits } from '../analytics/parseHelpers';
import { clampToDriver, type ModelSpec, type PresetKey, type ScenarioInputs } from './model';

export interface ScenarioChange {
  key: string;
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
 * This is a stand-in for Hakeem. It recognises presets, the model's drivers, a
 * direction and a number, in English and Arabic. With the real agent connected,
 * the question goes to Hakeem and it returns the inputs to use instead.
 */
const PRESET_WORDS: [PresetKey, RegExp][] = [
  ['stress', /stress|downside|pessimis|ضغط|متشائم/i],
  ['upside', /upside|optimis|متفائل/i],
  ['base', /\bbase\b|reset|default|الأساس|الأساسية|أعد|إعادة/i],
];

/** Words that name each driver. Only the current model's drivers are considered. */
const DRIVER_WORDS: [string, RegExp][] = [
  ['tariff', /tariff|price|تعرفة|التعرفة|سعر/i],
  ['leaseRate', /lease|rent|إيجار|الإيجار|تأجير/i],
  ['capexPhasing', /capex|capital|phasing|رأسمالي|الرأسمالي|توزيع/i],
  ['opexInflation', /opex|inflation|operating cost|تضخم|تشغيلي/i],
  ['throughputGrowth', /throughput|volume|cargo|tonnage|مناولة|المناولة|حجم|بضائع/i],
  ['revenueGrowth', /revenue|growth|sales|إيراد|الإيرادات|نمو/i],
];

const UP =
  /rise|rises|rose|increase|raise|up\b|higher|faster|longer|ارتفع|ترتفع|ارتفاع|زاد|تزيد|زيادة|أعلى|أطول/i;
const DOWN =
  /fall|falls|fell|drop|decrease|reduce|cut|down\b|lower|slower|less|shorter|انخفض|تنخفض|انخفاض|نقص|تراجع|أقل|أقصر|خفض/i;
const SET = /\bset\b|\bto\b|=|make it|becomes|اجعل|إلى|يصبح|تصبح/i;

export function answerScenarioQuestion(
  question: string,
  current: ScenarioInputs,
  spec: ModelSpec,
): ScenarioAnswer | null {
  const text = normaliseDigits(question).trim();
  if (!text) return null;

  const driver = DRIVER_WORDS.filter(([key]) => spec.drivers.some((item) => item.key === key))
    .filter(([, pattern]) => pattern.test(text))
    .map(([key]) => spec.drivers.find((item) => item.key === key)!)[0];
  let next: ScenarioInputs | null = null;

  if (driver) {
    const now = current[driver.key]!;
    const numberMatch = /(\d+(?:\.\d+)?)\s*(%)?/.exec(text);
    const amount = numberMatch ? Number(numberMatch[1]) : null;
    const isPercent = Boolean(numberMatch?.[2]);
    const direction = UP.test(text) ? 1 : DOWN.test(text) ? -1 : 0;

    let value: number | null = null;
    if (amount !== null && SET.test(text)) {
      // "Set X to 8" names the value outright, whatever other words appear.
      value = amount;
    } else if (direction !== 0) {
      if (driver.role === 'price') {
        // "10%" is relative to the current price; a bare number is an amount.
        const move = amount === null ? now * 0.1 : isPercent ? (now * amount) / 100 : amount;
        value = now + direction * move;
      } else {
        // For rates and years, the number is how many points or years to move by.
        value = now + direction * (amount ?? 1);
      }
    } else if (amount !== null) {
      value = amount;
    }
    if (value !== null) next = { ...current, [driver.key]: clampToDriver(driver, value) };
  }

  if (!next) {
    const preset = PRESET_WORDS.find(([, pattern]) => pattern.test(text));
    if (preset) next = { ...spec.presets[preset[0]] };
  }
  if (!next) return null;

  const result = next;
  const changes = spec.drivers
    .filter((item) => Math.abs(result[item.key]! - current[item.key]!) > 1e-9)
    .map((item) => ({ key: item.key, from: current[item.key]!, to: result[item.key]! }));
  return { inputs: result, changes };
}

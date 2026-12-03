import type { Language } from '../i18n/I18nProvider';

/** Numbers use Latin digits in both languages, matching the rest of the app. */
const locale = (language: Language) => (language === 'ar' ? 'ar-u-nu-latn' : 'en-US');

export function formatNumber(value: number, language: Language, digits = 0): string {
  return new Intl.NumberFormat(locale(language), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** 34,120,000 becomes "34.1M" (or the Arabic equivalent). */
export function formatCompact(value: number, language: Language): string {
  return new Intl.NumberFormat(locale(language), {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/** The same, split into the number and its unit word, so the unit can be shown smaller. */
export function compactParts(value: number, language: Language): { number: string; unit: string } {
  const parts = new Intl.NumberFormat(locale(language), {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).formatToParts(value);
  const unit = parts
    .filter((part) => part.type === 'compact')
    .map((part) => part.value)
    .join('');
  // A one-letter suffix ("M") reads best attached; a word ("مليون") is set apart.
  if (unit.length <= 1) return { number: formatCompact(value, language), unit: '' };
  const number = parts
    .filter((part) => part.type !== 'compact' && part.type !== 'literal')
    .map((part) => part.value)
    .join('');
  return { number, unit };
}

/** A fraction as a percentage: 0.107 becomes "10.7%". */
export function formatPercent(fraction: number, language: Language, digits = 1): string {
  return `${formatNumber(fraction * 100, language, digits)}%`;
}

/** A signed number with a real minus sign: "+1.2", "−0.4", "0.0". */
export function formatSigned(value: number, language: Language, digits = 1): string {
  const rounded = Number(value.toFixed(digits));
  const body = formatNumber(Math.abs(rounded), language, digits);
  // In right-to-left text a leading sign would jump to the other side of the number;
  // an invisible left-to-right mark keeps it in front.
  const mark = language === 'ar' ? '‎' : '';
  if (rounded > 0) return `${mark}+${body}`;
  if (rounded < 0) return `${mark}−${body}`;
  return body;
}

/** A round upper bound and tick step for an axis that starts at zero. */
export function niceScale(max: number, targetTicks = 4): { max: number; ticks: number[] } {
  if (!(max > 0)) return { max: 1, ticks: [0, 1] };
  const rough = max / targetTicks;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((candidate) => candidate >= rough)!;
  const top = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let value = 0; value <= top + step / 2; value += step) ticks.push(Number(value.toFixed(6)));
  return { max: top, ticks };
}

/** Round bounds for an axis that does not need to start at zero (a line chart). */
export function niceRange(
  min: number,
  max: number,
  targetTicks = 4,
): { min: number; max: number; ticks: number[] } {
  if (!(max > min)) return { min: min - 1, max: max + 1, ticks: [min] };
  const rough = (max - min) / targetTicks;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((candidate) => candidate >= rough)!;
  const low = Math.floor(min / step + 1e-9) * step;
  const high = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let value = low; value <= high + step / 2; value += step)
    ticks.push(Number(value.toFixed(6)));
  return { min: low, max: high, ticks };
}

import { normaliseDigits } from '../analytics/parseHelpers';
import {
  FIRST_YEAR,
  LAST_YEAR,
  type Nationality,
  type PopulationFilters,
  type Region,
} from './data';

/**
 * Turns a plain-language request into dashboard filters. A stand-in for Hakeem:
 * it recognises a year, a region and a nationality group in English and Arabic.
 * With the real agent connected, Hakeem returns the filters to apply instead.
 */
const REGION_WORDS: [Region, RegExp][] = [
  ['central', /central|centre|center|الوسطى/i],
  ['eastern', /east|الشرقية/i],
  ['western', /west|الغربية/i],
  ['northern', /north|الشمالية/i],
  ['southern', /south|الجنوبية/i],
];

const NON_NATIONAL = /non[- ]?national|expat|foreign|resident|غير\s*(ال)?مواطن|وافد|مقيم/i;
const NATIONAL = /national|citizen|مواطن/i;
const ALL_REGIONS = /all regions|every region|whole country|nationwide|كل المناطق|جميع المناطق/i;
const EVERYONE = /everyone|all nationalit|both|الجميع|كل الجنسيات/i;
const RESET = /reset|clear|start over|أعد|إعادة|امسح/i;

export function answerPopulationQuestion(
  question: string,
  current: PopulationFilters,
  defaults: PopulationFilters,
): PopulationFilters | null {
  const text = normaliseDigits(question).trim();
  if (!text) return null;

  let next = { ...current };
  let matched = false;

  if (RESET.test(text)) {
    next = { ...defaults };
    matched = true;
  }

  const year = /\b(20\d{2})\b/.exec(text);
  if (year) {
    next.year = Math.min(LAST_YEAR, Math.max(FIRST_YEAR, Number(year[1])));
    matched = true;
  }

  const region = REGION_WORDS.find(([, pattern]) => pattern.test(text));
  if (region) {
    next.region = region[0];
    matched = true;
  } else if (ALL_REGIONS.test(text)) {
    next.region = 'all';
    matched = true;
  }

  let nationality: Nationality | 'all' | null = null;
  if (NON_NATIONAL.test(text)) nationality = 'nonNational';
  else if (NATIONAL.test(text)) nationality = 'national';
  else if (EVERYONE.test(text)) nationality = 'all';
  if (nationality) {
    next.nationality = nationality;
    matched = true;
  }

  return matched ? next : null;
}

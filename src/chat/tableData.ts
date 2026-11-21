import type { Element, ElementContent } from 'hast';

export interface TableData {
  headers: string[];
  rows: string[][];
}

function textOf(node: ElementContent): string {
  if (node.type === 'text') return node.value;
  if (node.type === 'element') return node.children.map(textOf).join('');
  return '';
}

function elements(node: Element, tag: string): Element[] {
  return node.children.filter(
    (child): child is Element => child.type === 'element' && child.tagName === tag,
  );
}

function cells(row: Element): string[] {
  return row.children
    .filter(
      (child): child is Element =>
        child.type === 'element' && (child.tagName === 'th' || child.tagName === 'td'),
    )
    .map((cell) => textOf(cell).trim());
}

/** Pulls plain text out of a rendered markdown table. */
export function readTable(table: Element): TableData {
  const head = elements(table, 'thead')[0];
  const body = elements(table, 'tbody')[0];
  const headerRow = head ? elements(head, 'tr')[0] : undefined;
  return {
    headers: headerRow ? cells(headerRow) : [],
    rows: body ? elements(body, 'tr').map(cells) : [],
  };
}

/** Reads "1,234.5", "+6.1%", "$12" and similar. Returns null for anything that is not a number. */
export function parseNumber(raw: string): number | null {
  const cleaned = raw
    .replace(/[−–]/g, '-')
    .replace(/[,\s%$€£]|USD|SAR|AED/gi, '')
    .replace(/^\+/, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export interface ChartSeries {
  header: string;
  points: { label: string; value: number; display: string }[];
}

const MIN_ROWS = 2;
const MAX_ROWS = 24;

/**
 * Finds columns worth charting: the first column is the label, and every other
 * column whose cells are all numbers becomes a series.
 */
export function chartSeries(data: TableData): ChartSeries[] {
  if (data.rows.length < MIN_ROWS || data.rows.length > MAX_ROWS || data.headers.length < 2) {
    return [];
  }
  const series: ChartSeries[] = [];
  for (let column = 1; column < data.headers.length; column += 1) {
    const points: ChartSeries['points'] = [];
    for (const row of data.rows) {
      const display = row[column] ?? '';
      const value = parseNumber(display);
      if (value === null) break;
      points.push({ label: row[0] ?? '', value, display });
    }
    if (points.length === data.rows.length) {
      series.push({ header: data.headers[column] ?? '', points });
    }
  }
  return series;
}

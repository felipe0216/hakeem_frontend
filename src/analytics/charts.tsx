import { useEffect, useId, useRef, useState } from 'react';
import type { Language } from '../i18n/I18nProvider';
import { niceRange, niceScale } from './format';

/*
 * Charts follow a few fixed rules: thin marks (bars at most 24px), rounded data
 * ends, hairline gridlines, text in text colours (never the series colour), a
 * legend for two or more series, and a hover or focus tooltip on every mark.
 */

export const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'] as const;

type Formatter = (value: number) => string;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    setWidth(node.clientWidth);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

// ---------- Grouped columns ----------

export interface ColumnGroup {
  label: string;
  values: number[];
}

/** Side-by-side columns for comparing a few series across categories. */
export function ColumnsChart({
  groups,
  seriesLabels,
  format,
  axisFormat,
  stale = false,
}: {
  groups: ColumnGroup[];
  seriesLabels: string[];
  /** Formats a value for the tooltip. */
  format: Formatter;
  /** Formats an axis tick. */
  axisFormat: Formatter;
  stale?: boolean;
}) {
  const scale = niceScale(Math.max(...groups.flatMap((group) => group.values), 0));
  return (
    <div className="viz viz-columns" data-stale={stale || undefined}>
      <div className="viz-axis-y" aria-hidden>
        {scale.ticks.map((tick) => (
          <span key={tick} style={{ insetBlockEnd: `${(tick / scale.max) * 100}%` }}>
            {axisFormat(tick)}
          </span>
        ))}
      </div>
      <div className="viz-plot">
        <div className="viz-grid" aria-hidden>
          {scale.ticks.map((tick) => (
            <i key={tick} style={{ insetBlockEnd: `${(tick / scale.max) * 100}%` }} />
          ))}
        </div>
        <ul className="viz-groups">
          {groups.map((group) => (
            <li key={group.label} tabIndex={0}>
              <div className="viz-bars">
                {group.values.map((value, index) => (
                  <i
                    key={index}
                    style={{
                      blockSize: `${(value / scale.max) * 100}%`,
                      background: SERIES[index],
                    }}
                  />
                ))}
              </div>
              <span className="viz-x-label">{group.label}</span>
              <div className="viz-tip" role="tooltip">
                <strong>{group.label}</strong>
                {group.values.map((value, index) => (
                  <span key={index}>
                    <i style={{ background: SERIES[index] }} aria-hidden />
                    {seriesLabels[index]}
                    <b>{format(value)}</b>
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------- Stacked columns ----------

/** Columns built from parts stacked on one baseline, to show a total and what makes it up. */
export function StackedColumnsChart({
  groups,
  seriesLabels,
  totalLabel,
  format,
  axisFormat,
  showTotals = false,
  labelEvery = 1,
}: {
  groups: ColumnGroup[];
  /** Names of the parts, bottom of the stack first. */
  seriesLabels: string[];
  totalLabel: string;
  format: Formatter;
  axisFormat: Formatter;
  /** Writes each column's total above it. Only for a handful of columns. */
  showTotals?: boolean;
  /** Shows every nth label on the horizontal axis. */
  labelEvery?: number;
}) {
  const totals = groups.map((group) => group.values.reduce((a, b) => a + b, 0));
  const scale = niceScale(Math.max(...totals, 0));
  return (
    <div className="viz viz-columns viz-stacked" data-dense={groups.length > 12 || undefined}>
      <div className="viz-axis-y" aria-hidden>
        {scale.ticks.map((tick) => (
          <span key={tick} style={{ insetBlockEnd: `${(tick / scale.max) * 100}%` }}>
            {axisFormat(tick)}
          </span>
        ))}
      </div>
      <div className="viz-plot">
        <div className="viz-grid" aria-hidden>
          {scale.ticks.map((tick) => (
            <i key={tick} style={{ insetBlockEnd: `${(tick / scale.max) * 100}%` }} />
          ))}
        </div>
        <ul className="viz-groups">
          {groups.map((group, groupIndex) => (
            <li key={group.label} tabIndex={0}>
              <div
                className="viz-stack"
                style={{ blockSize: `${(totals[groupIndex]! / scale.max) * 100}%` }}
              >
                {showTotals && <b className="viz-stack-total">{format(totals[groupIndex]!)}</b>}
                {/* Drawn top-down, so the first series sits on the baseline. */}
                {group.values
                  .map((value, index) => ({ value, index }))
                  .reverse()
                  .filter((part) => part.value > 0)
                  .map((part) => (
                    <i
                      key={part.index}
                      style={{ flexGrow: part.value, background: SERIES[part.index] }}
                    />
                  ))}
              </div>
              {groupIndex % labelEvery === 0 && (
                <span
                  className="viz-x-label"
                  // On a phone every second label is dropped so they cannot collide.
                  data-minor={
                    labelEvery > 1 && groupIndex % (labelEvery * 2) !== 0 ? '' : undefined
                  }
                >
                  {group.label}
                </span>
              )}
              <div className="viz-tip" role="tooltip">
                <strong>{group.label}</strong>
                {group.values.map((value, index) => (
                  <span key={index}>
                    <i style={{ background: SERIES[index] }} aria-hidden />
                    {seriesLabels[index]}
                    <b>{format(value)}</b>
                  </span>
                ))}
                <span className="viz-tip-total">
                  {totalLabel}
                  <b>{format(totals[groupIndex]!)}</b>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------- Line ----------

export interface LinePoint {
  label: string;
  value: number;
}

/** One series over time, with a crosshair, a tooltip and a selectable point. */
export function LineChart({
  points,
  selected,
  onSelect,
  format,
  axisFormat,
  rtl,
  seriesLabel,
}: {
  points: LinePoint[];
  /** Index of the highlighted point. */
  selected: number;
  onSelect?: (index: number) => void;
  format: Formatter;
  axisFormat: Formatter;
  rtl: boolean;
  seriesLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();
  const height = 210;
  // The axis labels sit on the reading-start side; Arabic unit words need more room.
  const pad = { top: 14, bottom: 26, start: rtl ? 70 : 46, end: 16 };
  const range = niceRange(
    Math.min(...points.map((point) => point.value)),
    Math.max(...points.map((point) => point.value)),
  );
  const innerWidth = Math.max(0, width - pad.start - pad.end);
  const innerHeight = height - pad.top - pad.bottom;
  const left = rtl ? pad.end : pad.start;
  const xOf = (index: number) => {
    const along = points.length > 1 ? index / (points.length - 1) : 0.5;
    return left + (rtl ? 1 - along : along) * innerWidth;
  };
  const yOf = (value: number) =>
    pad.top + (1 - (value - range.min) / (range.max - range.min)) * innerHeight;
  const path = points.map(
    (point, index) => `${index ? 'L' : 'M'}${xOf(index)},${yOf(point.value)}`,
  );
  const baseline = pad.top + innerHeight;
  const area =
    points.length > 0
      ? `${path.join(' ')} L${xOf(points.length - 1)},${baseline} L${xOf(0)},${baseline} Z`
      : '';
  const active = hover ?? selected;
  const activePoint = points[active];

  const nearest = (clientX: number, box: DOMRect) => {
    let best = 0;
    let bestDistance = Infinity;
    points.forEach((_, index) => {
      const distance = Math.abs(clientX - box.left - xOf(index));
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    return best;
  };

  return (
    <div className="viz viz-line" ref={ref}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${seriesLabel}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(', ')}`}
          onPointerMove={(event) =>
            setHover(nearest(event.clientX, event.currentTarget.getBoundingClientRect()))
          }
          onPointerLeave={() => setHover(null)}
          onClick={(event) =>
            onSelect?.(nearest(event.clientX, event.currentTarget.getBoundingClientRect()))
          }
          style={{ cursor: onSelect ? 'pointer' : undefined }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--series-1)" stopOpacity="0.22" />
              <stop offset="1" stopColor="var(--series-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {range.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={left}
                x2={left + innerWidth}
                y1={yOf(tick)}
                y2={yOf(tick)}
                className="viz-gridline"
              />
              <text
                x={rtl ? width - pad.start + 8 : pad.start - 8}
                y={yOf(tick)}
                className="viz-tick"
                textAnchor="end"
                dominantBaseline="middle"
              >
                {axisFormat(tick)}
              </text>
            </g>
          ))}
          <path d={area} fill={`url(#${gradientId})`} />
          <path d={path.join(' ')} className="viz-line-path" />
          {activePoint && (
            <line
              x1={xOf(active)}
              x2={xOf(active)}
              y1={pad.top}
              y2={baseline}
              className="viz-crosshair"
            />
          )}
          {points.map((point, index) => (
            <text
              key={point.label}
              x={xOf(index)}
              y={height - 6}
              className="viz-tick"
              textAnchor="middle"
              data-selected={index === selected || undefined}
            >
              {point.label}
            </text>
          ))}
          {points[selected] && (
            <circle
              cx={xOf(selected)}
              cy={yOf(points[selected].value)}
              r="5.5"
              className="viz-dot"
            />
          )}
          {hover !== null && hover !== selected && points[hover] && (
            <circle cx={xOf(hover)} cy={yOf(points[hover].value)} r="4.5" className="viz-dot" />
          )}
        </svg>
      )}
      {width > 0 && activePoint && (
        <div
          className="viz-tip viz-tip-floating"
          style={{
            left: Math.min(Math.max(xOf(active), 70), width - 70),
            top: Math.max(yOf(activePoint.value) - 12, 46),
          }}
        >
          <strong>{activePoint.label}</strong>
          <span>
            <i style={{ background: 'var(--series-1)' }} aria-hidden />
            {seriesLabel}
            <b>{format(activePoint.value)}</b>
          </span>
        </div>
      )}
    </div>
  );
}

// ---------- Horizontal bars ----------

export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** Shown beside the bar. */
  display: string;
  /** Second line in the tooltip, such as growth on the previous year. */
  detail?: string;
}

/** Ranked horizontal bars. Rows can be selectable, in which case the others recede. */
export function BarList({
  rows,
  selectedKey,
  onSelect,
}: {
  rows: BarRow[];
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
}) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  return (
    <ul className="viz viz-barlist">
      {rows.map((row) => {
        const dimmed = selectedKey != null && selectedKey !== row.key;
        const content = (
          <>
            <span className="viz-bar-label">{row.label}</span>
            <span className="viz-bar-track">
              <i style={{ inlineSize: `${max === 0 ? 0 : (row.value / max) * 100}%` }} />
            </span>
            <span className="viz-bar-value">{row.display}</span>
            {row.detail && (
              <span className="viz-tip" role="tooltip">
                <strong>{row.label}</strong>
                <span>{row.detail}</span>
              </span>
            )}
          </>
        );
        return (
          <li key={row.key} data-dimmed={dimmed || undefined}>
            {onSelect ? (
              <button
                type="button"
                className="viz-bar-row"
                aria-pressed={selectedKey === row.key}
                onClick={() => onSelect(row.key)}
              >
                {content}
              </button>
            ) : (
              <div className="viz-bar-row" tabIndex={0}>
                {content}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Pyramid ----------

export interface PyramidRow {
  label: string;
  start: number;
  end: number;
}

/** Two series mirrored around a shared category axis, as in an age pyramid. */
export function PyramidChart({
  rows,
  startLabel,
  endLabel,
  format,
}: {
  rows: PyramidRow[];
  startLabel: string;
  endLabel: string;
  format: Formatter;
}) {
  const max = Math.max(...rows.flatMap((row) => [row.start, row.end]), 0);
  const share = (value: number) => `${max === 0 ? 0 : (value / max) * 100}%`;
  // Oldest group at the top, as population pyramids are conventionally drawn.
  const ordered = [...rows].reverse();
  return (
    <ul className="viz viz-pyramid">
      {ordered.map((row) => (
        <li key={row.label} tabIndex={0}>
          <span className="viz-pyramid-side" data-side="start">
            <b>{format(row.start)}</b>
            <i style={{ inlineSize: share(row.start), background: SERIES[0] }} />
          </span>
          <span className="viz-pyramid-label">{row.label}</span>
          <span className="viz-pyramid-side" data-side="end">
            <i style={{ inlineSize: share(row.end), background: SERIES[1] }} />
            <b>{format(row.end)}</b>
          </span>
          <span className="viz-tip" role="tooltip">
            <strong>{row.label}</strong>
            <span>
              <i style={{ background: SERIES[0] }} aria-hidden />
              {startLabel}
              <b>{format(row.start)}</b>
            </span>
            <span>
              <i style={{ background: SERIES[1] }} aria-hidden />
              {endLabel}
              <b>{format(row.end)}</b>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------- Split bar ----------

export interface SplitPart {
  label: string;
  value: number;
  display: string;
}

/** One whole divided into two parts, with each part's share and value spelled out. */
export function SplitBar({ parts, language }: { parts: SplitPart[]; language: Language }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const percent = (value: number) =>
    new Intl.NumberFormat(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
      style: 'percent',
      maximumFractionDigits: 1,
    }).format(total === 0 ? 0 : value / total);
  return (
    <div className="viz viz-split">
      <div className="viz-split-bar" aria-hidden>
        {parts.map((part, index) => (
          <i
            key={part.label}
            style={{ flexGrow: total === 0 ? 1 : part.value, background: SERIES[index] }}
          />
        ))}
      </div>
      <ul className="viz-split-legend">
        {parts.map((part, index) => (
          <li key={part.label}>
            <i style={{ background: SERIES[index] }} aria-hidden />
            <span>{part.label}</span>
            <b>{percent(part.value)}</b>
            <small>{part.display}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

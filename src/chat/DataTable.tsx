import type { Element } from 'hast';
import { useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { chartSeries, readTable } from './tableData';

interface DataTableProps {
  node: Element;
  children: ReactNode;
}

/** A markdown table that can also be viewed as a bar chart when it holds numbers. */
export function DataTable({ node, children }: DataTableProps) {
  const { t } = useI18n();
  const series = useMemo(() => chartSeries(readTable(node)), [node]);
  const [view, setView] = useState<'table' | 'chart'>('table');
  const [seriesIndex, setSeriesIndex] = useState(0);
  const groupId = useId();
  const active = series[Math.min(seriesIndex, series.length - 1)];
  const largest = active ? Math.max(...active.points.map((point) => Math.abs(point.value)), 0) : 0;

  return (
    <div className="data-table">
      {series.length > 0 && (
        <div className="data-table-toolbar">
          <div className="segmented" role="group" aria-label={`${t('table')} / ${t('chart')}`}>
            {(['table', 'chart'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
              >
                {t(option)}
              </button>
            ))}
          </div>
          {view === 'chart' && series.length > 1 && (
            <div className="segmented" role="group">
              {series.map((entry, index) => (
                <button
                  key={`${groupId}-${index}`}
                  type="button"
                  aria-pressed={index === seriesIndex}
                  onClick={() => setSeriesIndex(index)}
                >
                  {entry.header}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'table' || !active ? (
        <div className="data-table-scroll" tabIndex={0}>
          <table>{children}</table>
        </div>
      ) : (
        <ul className="bar-chart" aria-label={active.header}>
          {active.points.map((point, index) => (
            <li key={`${point.label}-${index}`}>
              <span className="bar-label">{point.label}</span>
              <span className="bar-track">
                <span
                  className="bar-fill"
                  data-negative={point.value < 0 || undefined}
                  style={{
                    inlineSize: `${largest === 0 ? 0 : (Math.abs(point.value) / largest) * 100}%`,
                    animationDelay: `${index * 60}ms`,
                  }}
                />
              </span>
              <span className="bar-value">{point.display}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

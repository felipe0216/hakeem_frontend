import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Logo } from '../components/Logo';
import { useI18n } from '../i18n/I18nProvider';
import './analytics.css';

/** Page frame shared by the Scenario Analyst and the Population Dashboard. */
export function AnalyticsPage({
  title,
  intro,
  controls,
  source,
  side,
  children,
}: {
  title: string;
  intro: string;
  controls: ReactNode;
  /** Name of the Tableau dashboard this page mirrors; adds a source note under the controls. */
  source?: string;
  /** Right-hand column. Left out on pages with no assistant panel. */
  side?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className="page">
      <div className="page-inner">
        <header className="page-header">
          <div className="page-title-row">
            <h1>{title}</h1>
            <span className="page-badge" title={t('illustrativeHint')}>
              {t('illustrativeBadge')}
            </span>
          </div>
          <p>{intro}</p>
        </header>
        <div className="page-grid" data-side={side ? true : undefined}>
          <aside className="page-controls">
            {controls}
            {source && (
              <ProvenanceCard
                title={t('sourceTitle')}
                lines={[t('dashSource', { name: source }), t('dashSourceNote')]}
              />
            )}
          </aside>
          <div className="page-main">{children}</div>
          {side && <aside className="page-side">{side}</aside>}
        </div>
      </div>
    </section>
  );
}

export function Card({
  children,
  className = '',
  ...rest
}: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`card ${className}`} {...rest}>
      {children}
    </div>
  );
}

/** A headline number with a label and an optional note underneath. */
export function StatTile({
  label,
  value,
  unit,
  note,
  accent = false,
  stale = false,
}: {
  label: string;
  value: string;
  /** Shown small after the value, such as "years" or "SAR bn". */
  unit?: string;
  note?: string;
  accent?: boolean;
  /** Dims the value while newer inputs are waiting to be run. */
  stale?: boolean;
}) {
  return (
    <Card className="stat-tile" data-accent={accent || undefined} data-stale={stale || undefined}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        <bdi dir="ltr">{value}</bdi>
        {unit && <small> {unit}</small>}
      </span>
      {note && <span className="stat-note">{note}</span>}
    </Card>
  );
}

export interface LegendItem {
  label: string;
  /** CSS colour of the series, normally a --series-N variable. */
  color: string;
}

export interface TableData {
  headers: string[];
  rows: string[][];
}

/** A chart with its title, legend, and a switch to see the same data as a table. */
export function ChartCard({
  title,
  unit,
  legend,
  table,
  children,
  className = '',
}: {
  title: string;
  unit?: string;
  legend?: LegendItem[];
  table: TableData;
  children: ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card className={`chart-card ${className}`}>
      <div className="chart-head">
        <h2>
          {title}
          {unit && <span className="chart-unit"> · {unit}</span>}
        </h2>
        <div className="segmented" role="group" aria-label={title}>
          {(['chart', 'table'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
            >
              {t(option === 'chart' ? 'chartView' : 'tableView')}
            </button>
          ))}
        </div>
      </div>
      {view === 'chart' ? (
        <>
          {legend && legend.length > 1 && (
            <ul className="chart-legend">
              {legend.map((item) => (
                <li key={item.label}>
                  <i style={{ background: item.color }} aria-hidden />
                  {item.label}
                </li>
              ))}
            </ul>
          )}
          {children}
        </>
      ) : (
        <div className="viz-table-scroll" tabIndex={0}>
          <table className="viz-table">
            <thead>
              <tr>
                {table.headers.map((header) => (
                  <th key={header} scope="col">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, cellIndex) =>
                    cellIndex === 0 ? (
                      <th key={cellIndex} scope="row">
                        {cell}
                      </th>
                    ) : (
                      <td key={cellIndex}>{cell}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** Hakeem's plain-language reading of the numbers on the page. */
export function ExplainCard({ paragraphs, busy }: { paragraphs: string[]; busy?: boolean }) {
  const { t } = useI18n();
  return (
    <Card className="explain-card" aria-busy={busy || undefined}>
      <h2 className="side-title">
        <span className="side-avatar">
          <Logo variant="mark" height={18} decorative />
        </span>
        {t('explainTitle')}
      </h2>
      <div className="explain-body" aria-live="polite" data-busy={busy || undefined}>
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
    </Card>
  );
}

/** States which system produced the figures, so nobody mistakes them for the assistant's own. */
export function ProvenanceCard({ lines, title }: { lines: string[]; title?: string }) {
  const { t } = useI18n();
  return (
    <Card className="provenance-card">
      <h2 className="side-title">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path
            d="M12 3 4 6v6c0 4.4 3.2 7.6 8 9 4.8-1.4 8-4.6 8-9V6l-8-3Zm-3.5 9 2.5 2.5 4.5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {title ?? t('provenanceTitle')}
      </h2>
      {lines.map((line, index) => (
        <p key={index}>{line}</p>
      ))}
    </Card>
  );
}

export interface AskResult {
  /** True when the question was understood and applied. */
  ok: boolean;
  /** Lines describing what was changed, shown under the box. */
  changes?: string[];
}

/** A small question box that lets Hakeem drive the page's controls. */
export function AskCard({
  title,
  placeholder,
  examples,
  onAsk,
  disabled,
}: {
  title: string;
  placeholder: string;
  examples: string[];
  onAsk: (question: string) => AskResult;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState('');
  const [result, setResult] = useState<AskResult | null>(null);
  const inputId = useId();

  const ask = (question: string) => {
    const text = question.trim();
    if (!text || disabled) return;
    setResult(onAsk(text));
    setValue('');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(value);
  };

  return (
    <Card className="ask-card">
      <h2 className="side-title">
        <span className="side-avatar">
          <Logo variant="mark" height={18} decorative />
        </span>
        {title}
      </h2>
      <form className="ask-form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor={inputId}>
          {title}
        </label>
        <input
          id={inputId}
          type="text"
          dir="auto"
          value={value}
          maxLength={300}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(event) => setValue(event.target.value)}
        />
        <button
          type="submit"
          className="send-button"
          disabled={disabled || !value.trim()}
          aria-label={t('askPanelSend')}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <path
              d="M4 12h14m-6-6 6 6-6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </form>
      <div className="ask-result" aria-live="polite">
        {result?.ok && result.changes && result.changes.length > 0 && (
          <>
            <span className="ask-result-title">{t('hakeemChanged')}</span>
            <ul>
              {result.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </>
        )}
        {result && !result.ok && <p>{t('hakeemNotUnderstood')}</p>}
      </div>
      <div className="ask-examples">
        <span>{t('tryAsking')}</span>
        {examples.map((example) => (
          <button
            key={example}
            type="button"
            className="chip"
            disabled={disabled}
            onClick={() => ask(example)}
          >
            {example}
          </button>
        ))}
      </div>
    </Card>
  );
}

/** A labelled slider that shows its current value. */
export function SliderField({
  label,
  valueText,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const filled = ((value - min) / (max - min)) * 100;
  return (
    <div className="slider-field">
      <div className="slider-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{valueText}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={valueText}
        style={{ '--filled': `${filled}%` } as React.CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

/** A labelled drop-down. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

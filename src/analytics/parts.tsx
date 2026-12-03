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
  layout = 'rail',
  tabs,
  children,
}: {
  title: string;
  intro: string;
  controls?: ReactNode;
  /** Name of the Tableau dashboard this page mirrors; adds a source note under the controls. */
  source?: string;
  /** Right-hand column. Left out on pages with no assistant panel. */
  side?: ReactNode;
  /** "stacked" puts the controls in a full-width band above the results. */
  layout?: 'rail' | 'stacked';
  /** Sub-pages of the dashboard, shown under the title. */
  tabs?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const sourceCard = source ? (
    <ProvenanceCard
      title={t('sourceTitle')}
      lines={[t('dashSource', { name: source }), t('dashSourceNote')]}
    />
  ) : null;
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
        {tabs}
        <div className="page-grid" data-side={side ? true : undefined} data-layout={layout}>
          {(controls || (source && layout === 'rail')) && (
            <aside className="page-controls">
              {controls}
              {source && layout === 'rail' && sourceCard}
            </aside>
          )}
          <div className="page-main">
            {children}
            {source && layout === 'stacked' && sourceCard}
          </div>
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
  extra,
  accent = false,
  stale = false,
}: {
  label: string;
  value: string;
  /** Shown small after the value, such as "years" or "SAR bn". */
  unit?: string;
  note?: string;
  /** A longer caveat shown in small print under the note. */
  extra?: string;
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
      {extra && <span className="stat-extra">{extra}</span>}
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

/** Sub-pages within a dashboard. */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="page-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === value}
          tabIndex={tab.id === value ? 0 : -1}
          onClick={() => onChange(tab.id)}
          onKeyDown={(event) => {
            const index = tabs.findIndex((item) => item.id === value);
            const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
            if (step === 0) return;
            event.preventDefault();
            const flipped =
              getComputedStyle(event.currentTarget).direction === 'rtl' ? -step : step;
            const next = tabs[(index + flipped + tabs.length) % tabs.length]!;
            onChange(next.id);
            const buttons = event.currentTarget.parentElement?.querySelectorAll('button');
            (buttons?.[tabs.indexOf(next)] as HTMLElement | undefined)?.focus();
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** A number box that only ever reports a value inside its limits. */
export function NumberField({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Unit shown after the number, such as "SAR m". */
  suffix?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);
  // Follow changes made elsewhere, such as "Reset".
  if (value !== lastValue) {
    setLastValue(value);
    if (Number(text) !== value) setText(String(value));
  }
  const clamp = (raw: number) => Math.min(max, Math.max(min, raw));

  return (
    <div className="field number-field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <span className="number-box">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          dir="ltr"
          min={min}
          max={max}
          step={step}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            const parsed = Number(event.target.value);
            // Blank or unreadable input is ignored until it becomes a number.
            if (event.target.value.trim() !== '' && Number.isFinite(parsed))
              onChange(clamp(parsed));
          }}
          onBlur={() => {
            const parsed = Number(text);
            const settled = text.trim() !== '' && Number.isFinite(parsed) ? clamp(parsed) : value;
            setText(String(settled));
            if (settled !== value) onChange(settled);
          }}
        />
        {suffix && <span className="number-suffix">{suffix}</span>}
      </span>
    </div>
  );
}

/** A small set of mutually exclusive choices, each with an optional explanation. */
export function RadioField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="field radio-field">
      <legend className="field-label">{label}</legend>
      {options.map((option) => (
        <label key={option.value} className="radio-option">
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span>
            <strong>{option.label}</strong>
            {option.hint && <small> · {option.hint}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** A numbered explanation of how a forecast is worked out. */
export function MethodList({ title, steps }: { title: string; steps: string[] }) {
  return (
    <Card className="method-list">
      <h2 className="side-title">{title}</h2>
      <ol>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </Card>
  );
}

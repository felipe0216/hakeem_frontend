import { useMemo, useState } from 'react';
import { BarList, ColumnsChart, SERIES } from '../analytics/charts';
import { formatNumber, formatSigned } from '../analytics/format';
import {
  AnalyticsPage,
  Card,
  ChartCard,
  SelectField,
  SliderField,
  StatTile,
} from '../analytics/parts';
import { useI18n } from '../i18n/I18nProvider';
import { LINE_LABEL } from './ClaimsPage';
import {
  LAST_ACTUAL_YEAR,
  LINES,
  PREMIUM_YEARS,
  buildPremiumRows,
  premiumByLine,
  premiumByYear,
  premiumTotals,
  variance,
  type Line,
  type PremiumFilters,
} from './insuranceData';

const FIRST = PREMIUM_YEARS[0];
const LAST = PREMIUM_YEARS[PREMIUM_YEARS.length - 1]!;
const DEFAULTS: PremiumFilters = { year: LAST_ACTUAL_YEAR + 1, line: 'all' };

/** Insurance premium budget against the latest forecast, by year and line of business. */
export function PremiumPage() {
  const { t, language } = useI18n();
  const rows = useMemo(() => buildPremiumRows(), []);
  const [filters, setFilters] = useState<PremiumFilters>(DEFAULTS);
  const update = (change: Partial<PremiumFilters>) =>
    setFilters((current) => ({ ...current, ...change }));

  const total = premiumTotals(rows, filters);
  const byYear = premiumByYear(rows, filters.line);
  const byLine = premiumByLine(rows, filters.year);
  const gap = variance(total);

  const money = (value: number) => formatNumber(value, language, 1);
  const signedPercent = (value: number | null) =>
    value === null ? '–' : `${formatSigned(value * 100, language, 1)}%`;
  const lineName = (line: Line) => t(LINE_LABEL[line]);
  const unit = t('unitSarM');
  const series = [t('prBudget'), t('prForecast')];
  const isDefault = filters.year === DEFAULTS.year && filters.line === 'all';

  const difference = total.forecast - total.budget;
  const gapNote =
    Math.abs(difference) < 0.05
      ? t('prOnBudget')
      : t(difference > 0 ? 'prOverBudget' : 'prUnderBudget', {
          value: `${money(Math.abs(difference))} ${unit}`,
        });

  return (
    <AnalyticsPage
      title={t('dashPremium')}
      intro={t('prIntro')}
      source={t('dashPremium')}
      controls={
        <Card className="controls-card">
          <SliderField
            label={t('popYear')}
            valueText={String(filters.year)}
            value={filters.year}
            min={FIRST}
            max={LAST}
            step={1}
            onChange={(year) => update({ year })}
          />
          <SelectField
            label={t('insLine')}
            value={filters.line}
            options={[
              { value: 'all' as const, label: t('insAllLines') },
              ...LINES.map((line) => ({ value: line, label: lineName(line) })),
            ]}
            onChange={(line) => update({ line })}
          />
          <div className="controls-actions">
            <button
              type="button"
              className="pill-button"
              disabled={isDefault}
              onClick={() => setFilters(DEFAULTS)}
            >
              {t('popReset')}
            </button>
          </div>
        </Card>
      }
    >
      <div className="tile-row">
        <StatTile label={t('prBudget')} value={money(total.budget)} unit={unit} />
        <StatTile
          label={t('prForecast')}
          value={money(total.forecast)}
          unit={unit}
          note={t(filters.year > LAST_ACTUAL_YEAR ? 'prForecastOnly' : 'prActualsIn')}
          accent
        />
        <StatTile label={t('prVariance')} value={signedPercent(gap)} note={gapNote} />
        <StatTile
          label={t('prActual')}
          value={total.actual === null ? '–' : money(total.actual)}
          unit={total.actual === null ? undefined : unit}
          note={total.actual === null ? t('prNotStarted') : undefined}
        />
      </div>

      <div className="chart-grid">
        <ChartCard
          className="chart-wide"
          title={t('prByYearTitle')}
          unit={unit}
          legend={series.map((label, index) => ({ label, color: SERIES[index]! }))}
          table={{
            headers: [t('popYear'), ...series, t('prVariance'), t('prActual')],
            rows: byYear.map((entry) => [
              String(entry.year),
              money(entry.budget),
              money(entry.forecast),
              signedPercent(variance(entry)),
              entry.actual === null ? '–' : money(entry.actual),
            ]),
          }}
        >
          <ColumnsChart
            groups={byYear.map((entry) => ({
              label: String(entry.year),
              values: [entry.budget, entry.forecast],
            }))}
            seriesLabels={series}
            format={(value) => `${money(value)} ${unit}`}
            axisFormat={(value) => formatNumber(value, language)}
          />
        </ChartCard>

        <ChartCard
          title={t('prByLineTitle')}
          unit={unit}
          table={{
            headers: [t('insLine'), t('prBudget'), t('prForecast')],
            rows: byLine.map((entry) => [
              lineName(entry.line),
              money(entry.budget),
              money(entry.forecast),
            ]),
          }}
        >
          <BarList
            rows={byLine.map((entry) => ({
              key: entry.line,
              label: lineName(entry.line),
              value: entry.forecast,
              display: money(entry.forecast),
              detail: `${t('prBudget')} ${money(entry.budget)} ${unit} · ${signedPercent(variance(entry))}`,
            }))}
            selectedKey={filters.line === 'all' ? null : filters.line}
            onSelect={(key) => update({ line: filters.line === key ? 'all' : (key as Line) })}
          />
        </ChartCard>

        <ChartCard
          title={t('prVarianceByLineTitle')}
          table={{
            headers: [t('insLine'), t('prVariance')],
            rows: byLine.map((entry) => [lineName(entry.line), signedPercent(variance(entry))]),
          }}
        >
          <BarList
            rows={[...byLine]
              .sort((a, b) => Math.abs(variance(b) ?? 0) - Math.abs(variance(a) ?? 0))
              .map((entry) => ({
                key: entry.line,
                label: lineName(entry.line),
                // Bar length shows the size of the gap; the label carries its direction.
                value: Math.abs(variance(entry) ?? 0),
                display: signedPercent(variance(entry)),
              }))}
            selectedKey={filters.line === 'all' ? null : filters.line}
          />
        </ChartCard>
      </div>
    </AnalyticsPage>
  );
}

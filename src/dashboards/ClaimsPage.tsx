import { useMemo, useState } from 'react';
import { BarList, ColumnsChart, SERIES } from '../analytics/charts';
import { formatNumber, formatPercent } from '../analytics/format';
import {
  AnalyticsPage,
  Card,
  ChartCard,
  SelectField,
  SliderField,
  StatTile,
} from '../analytics/parts';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/en';
import {
  CLAIM_YEARS,
  LINES,
  buildClaimRows,
  claimTotals,
  claimsByLine,
  claimsByStatus,
  claimsByYear,
  recoveryRate,
  type ClaimFilters,
  type ClaimStatus,
  type Line,
} from './insuranceData';

export const LINE_LABEL: Record<Line, StringKey> = {
  property: 'insLineProperty',
  construction: 'insLineConstruction',
  liability: 'insLineLiability',
  marine: 'insLineMarine',
  motor: 'insLineMotor',
  medical: 'insLineMedical',
};

const STATUS_LABEL: Record<ClaimStatus, StringKey> = {
  open: 'clStatusOpen',
  settled: 'clStatusSettled',
  rejected: 'clStatusRejected',
};

const FIRST = CLAIM_YEARS[0];
const LAST = CLAIM_YEARS[CLAIM_YEARS.length - 1]!;
const DEFAULTS: ClaimFilters = { year: LAST, line: 'all' };

/** Insurance claims and what has been recovered, by year, line of business and status. */
export function ClaimsPage() {
  const { t, language } = useI18n();
  const rows = useMemo(() => buildClaimRows(), []);
  const [filters, setFilters] = useState<ClaimFilters>(DEFAULTS);
  const update = (change: Partial<ClaimFilters>) =>
    setFilters((current) => ({ ...current, ...change }));

  const total = claimTotals(rows, filters);
  const byYear = claimsByYear(rows, filters.line);
  const byLine = claimsByLine(rows, filters.year);
  const byStatus = claimsByStatus(rows, filters);
  const rate = recoveryRate(total);
  const open = byStatus.find((entry) => entry.status === 'open')!;

  const money = (value: number) => formatNumber(value, language, 1);
  const percent = (value: number | null) =>
    value === null ? '–' : formatPercent(value, language, 0);
  const lineName = (line: Line) => t(LINE_LABEL[line]);
  const unit = t('unitSarM');
  const series = [t('clIncurred'), t('clRecovered')];
  const isDefault = filters.year === DEFAULTS.year && filters.line === 'all';

  return (
    <AnalyticsPage
      title={t('dashClaims')}
      intro={t('clIntro')}
      source={t('dashClaims')}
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
        <StatTile label={t('clIncurred')} value={money(total.incurred)} unit={unit} accent />
        <StatTile
          label={t('clRecovered')}
          value={money(total.recovered)}
          unit={unit}
          note={t('clOutstanding', { value: `${money(total.incurred - total.recovered)} ${unit}` })}
        />
        <StatTile label={t('clRecoveryRate')} value={percent(rate)} />
        <StatTile
          label={t('clOpen')}
          value={formatNumber(open.count, language)}
          note={t('clOfClaims', { count: formatNumber(total.count, language) })}
        />
      </div>

      <div className="chart-grid">
        <ChartCard
          title={t('clByYearTitle')}
          unit={unit}
          legend={series.map((label, index) => ({ label, color: SERIES[index]! }))}
          table={{
            headers: [t('popYear'), ...series],
            rows: byYear.map((entry) => [
              String(entry.year),
              money(entry.incurred),
              money(entry.recovered),
            ]),
          }}
        >
          <ColumnsChart
            groups={byYear.map((entry) => ({
              label: String(entry.year),
              values: [entry.incurred, entry.recovered],
            }))}
            seriesLabels={series}
            format={(value) => `${money(value)} ${unit}`}
            axisFormat={(value) => formatNumber(value, language)}
          />
        </ChartCard>

        <ChartCard
          title={t('clByLineTitle')}
          unit={unit}
          table={{
            headers: [t('insLine'), t('clIncurred'), t('clRecovered'), t('clRecoveryRate')],
            rows: byLine.map((entry) => [
              lineName(entry.line),
              money(entry.incurred),
              money(entry.recovered),
              percent(recoveryRate(entry)),
            ]),
          }}
        >
          <BarList
            rows={byLine.map((entry) => ({
              key: entry.line,
              label: lineName(entry.line),
              value: entry.incurred,
              display: money(entry.incurred),
              detail: `${t('clRecovered')} ${money(entry.recovered)} ${unit} · ${percent(recoveryRate(entry))}`,
            }))}
            selectedKey={filters.line === 'all' ? null : filters.line}
            onSelect={(key) => update({ line: filters.line === key ? 'all' : (key as Line) })}
          />
        </ChartCard>

        <ChartCard
          title={t('clRateByLineTitle')}
          table={{
            headers: [t('insLine'), t('clRecoveryRate')],
            rows: byLine.map((entry) => [lineName(entry.line), percent(recoveryRate(entry))]),
          }}
        >
          <BarList
            rows={[...byLine]
              .sort((a, b) => (recoveryRate(b) ?? 0) - (recoveryRate(a) ?? 0))
              .map((entry) => ({
                key: entry.line,
                label: lineName(entry.line),
                value: recoveryRate(entry) ?? 0,
                display: percent(recoveryRate(entry)),
              }))}
            selectedKey={filters.line === 'all' ? null : filters.line}
          />
        </ChartCard>

        <ChartCard
          title={t('clByStatusTitle')}
          table={{
            headers: [t('clStatus'), t('clClaims'), `${t('clIncurred')} (${unit})`],
            rows: byStatus.map((entry) => [
              t(STATUS_LABEL[entry.status]),
              formatNumber(entry.count, language),
              money(entry.incurred),
            ]),
          }}
        >
          <BarList
            rows={byStatus.map((entry) => ({
              key: entry.status,
              label: t(STATUS_LABEL[entry.status]),
              value: entry.count,
              display: formatNumber(entry.count, language),
              detail: `${t('clIncurred')} ${money(entry.incurred)} ${unit}`,
            }))}
          />
        </ChartCard>
      </div>
    </AnalyticsPage>
  );
}

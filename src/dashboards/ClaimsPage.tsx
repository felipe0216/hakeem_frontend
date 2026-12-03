import { useMemo, useState } from 'react';
import { SERIES, StackedColumnsChart } from '../analytics/charts';
import { formatNumber, formatPercent } from '../analytics/format';
import {
  AnalyticsPage,
  Card,
  ChartCard,
  MethodList,
  RadioField,
  SelectField,
  StatTile,
  Tabs,
} from '../analytics/parts';
import { useI18n } from '../i18n/I18nProvider';
import {
  MEDIAN_CLOSE_MONTHS,
  RECOVERY_RATES,
  TARGET_MONTHS,
  buildOpenClaims,
  forecastRecovery,
  type RecoveryRate,
  type TimingBasis,
} from './recoveryTiming';

type Tab = 'timing' | 'method';

/** When the reserves on open insurance claims are expected to be recovered. */
export function ClaimsPage() {
  const { t, language } = useI18n();
  const claims = useMemo(() => buildOpenClaims(), []);
  const [basis, setBasis] = useState<TimingBasis>('estimated');
  const [rate, setRate] = useState<RecoveryRate>(1);
  const [tab, setTab] = useState<Tab>('timing');
  const forecast = useMemo(() => forecastRecovery(claims, basis, rate), [claims, basis, rate]);

  const unit = t('unitSarM');
  const money = (value: number) => formatNumber(value, language, 2);
  const withUnit = (value: number) => `${money(value)} ${unit}`;
  const monthLabel = (year: number, month: number) =>
    new Intl.DateTimeFormat(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
      month: 'short',
      year: 'numeric',
    }).format(new Date(year, month - 1, 1));
  // Bars are drawn bottom-up: what had already come in, then this month's cash on top.
  const series = [t('clSeriesEarlier'), t('clSeriesMonth')];

  return (
    <AnalyticsPage
      title={t('dashClaims')}
      intro={t('clIntro')}
      source={t('dashClaims')}
      layout="stacked"
      tabs={
        <Tabs<Tab>
          label={t('dashClaims')}
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'timing', label: t('clTabTiming') },
            { id: 'method', label: t('tabMethodology') },
          ]}
        />
      }
    >
      {tab === 'timing' && (
        <>
          <Card className="assume-card">
            <div className="assume-fields claims-fields">
              <RadioField<TimingBasis>
                label={t('clBasis')}
                value={basis}
                onChange={setBasis}
                options={[
                  { value: 'target', label: t('clBasisTarget'), hint: t('clBasisTargetHint') },
                  {
                    value: 'estimated',
                    label: t('clBasisEstimated'),
                    hint: t('clBasisEstimatedHint'),
                  },
                ]}
              />
              <SelectField
                label={t('clRate')}
                value={String(rate)}
                options={RECOVERY_RATES.map((option) => ({
                  value: String(option),
                  label:
                    option === 1
                      ? t('clRateFull')
                      : t('clRateOption', { value: formatPercent(option, language, 0) }),
                }))}
                onChange={(value) => setRate(Number(value) as RecoveryRate)}
              />
            </div>
          </Card>

          <div className="tile-row">
            <StatTile
              label={t('clNext12')}
              value={money(forecast.next12)}
              unit={unit}
              note={t('clNext12Note', {
                share: formatPercent(
                  forecast.expected > 0 ? forecast.next12 / forecast.expected : 0,
                  language,
                  0,
                ),
              })}
              extra={t('clGrossNote')}
              accent
            />
            <StatTile
              label={t('clBeyond12')}
              value={money(forecast.beyond12)}
              unit={unit}
              note={t('clBeyondNote', { value: withUnit(forecast.beyondWindow) })}
            />
            <StatTile
              label={t('clOldest')}
              value={formatNumber(forecast.oldest.ageMonths, language)}
              unit={t('clMonths')}
              note={t('clReserveNote', { value: withUnit(forecast.oldest.reserve) })}
            />
            <StatTile
              label={t('clMedian')}
              value={formatNumber(MEDIAN_CLOSE_MONTHS, language)}
              unit={t('clMonths')}
              note={t('clMedianNote', { count: forecast.openClaims })}
            />
          </div>

          <ChartCard
            title={t('clChartTitle')}
            unit={t('clChartUnit')}
            legend={series.map((label, index) => ({ label, color: SERIES[index]! }))}
            table={{
              headers: [t('clMonth'), t('clSeriesMonth'), t('clCumulative')],
              rows: forecast.months.map((entry) => [
                monthLabel(entry.year, entry.month),
                money(entry.recovered),
                money(entry.earlier + entry.recovered),
              ]),
            }}
          >
            <StackedColumnsChart
              groups={forecast.months.map((entry) => ({
                label: monthLabel(entry.year, entry.month),
                values: [entry.earlier, entry.recovered],
              }))}
              seriesLabels={series}
              totalLabel={t('clCumulative')}
              format={money}
              axisFormat={(value) => formatNumber(value, language)}
              labelEvery={6}
            />
          </ChartCard>
        </>
      )}

      {tab === 'method' && (
        <MethodList
          title={t('howItWorks')}
          steps={[
            t('clMethod1'),
            t('clMethod2', { months: TARGET_MONTHS }),
            t('clMethod3'),
            t('clMethod4'),
          ]}
        />
      )}
    </AnalyticsPage>
  );
}

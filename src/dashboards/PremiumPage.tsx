import { useMemo, useState } from 'react';
import { ColumnsChart, SERIES, StackedColumnsChart } from '../analytics/charts';
import { formatNumber, formatPercent, formatSigned } from '../analytics/format';
import {
  AnalyticsPage,
  Card,
  ChartCard,
  MethodList,
  NumberField,
  StatTile,
  Tabs,
} from '../analytics/parts';
import { useI18n } from '../i18n/I18nProvider';
import {
  AWARD_LIMITS,
  DEFAULT_ASSUMPTIONS,
  DISCOUNT_LIMITS,
  FORECAST_YEARS,
  REGISTER_FACTS,
  buildPolicyRegister,
  forecastPremium,
  type ForecastYear,
  type PremiumAssumptions,
} from './premiumForecast';

type Tab = 'forecast' | 'split' | 'register' | 'method';

const FIRST = FORECAST_YEARS[0];
const LAST = FORECAST_YEARS[FORECAST_YEARS.length - 1]!;

/** Premium budget for the coming years: cover in force plus premium on new awards. */
export function PremiumPage() {
  const { t, language } = useI18n();
  const register = useMemo(() => buildPolicyRegister(), []);
  const [assumptions, setAssumptions] = useState<PremiumAssumptions>(DEFAULT_ASSUMPTIONS);
  const [tab, setTab] = useState<Tab>('forecast');
  const forecast = useMemo(() => forecastPremium(register, assumptions), [register, assumptions]);

  const whole = (value: number) => formatNumber(value, language);
  const money = (value: number) => formatNumber(value, language, 1);
  const unit = t('unitSarM');
  const withUnit = (value: number) => `${whole(value)} ${unit}`;
  const year = (target: ForecastYear) => forecast.years.find((entry) => entry.year === target)!;
  const first = year(FIRST);
  const last = year(LAST);
  const capexOf = (entry: typeof first) => entry.existing + entry.newAwards;
  const totalAwards = FORECAST_YEARS.reduce((sum, key) => sum + assumptions.awards[key], 0);
  const isDefault =
    assumptions.rateDiscount === DEFAULT_ASSUMPTIONS.rateDiscount &&
    FORECAST_YEARS.every((key) => assumptions.awards[key] === DEFAULT_ASSUMPTIONS.awards[key]);

  const setAward = (key: ForecastYear, value: number) =>
    setAssumptions((current) => ({ ...current, awards: { ...current.awards, [key]: value } }));

  const stackLabels = [t('prSeriesExisting'), t('prSeriesNew'), t('prSeriesOpex')];
  const splitLabels = [t('prCapex'), t('prOpex')];
  const expiryText = (expiry: { year: number; month: number }) =>
    new Intl.DateTimeFormat(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
      month: 'short',
      year: 'numeric',
    }).format(new Date(expiry.year, expiry.month - 1, 1));

  return (
    <AnalyticsPage
      title={t('dashPremium')}
      intro={t('prIntro')}
      source={t('dashPremium')}
      layout="stacked"
      tabs={
        <Tabs<Tab>
          label={t('dashPremium')}
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'forecast', label: t('prTabForecast') },
            { id: 'split', label: t('prTabSplit') },
            { id: 'register', label: t('prTabRegister') },
            { id: 'method', label: t('tabMethodology') },
          ]}
        />
      }
    >
      {(tab === 'forecast' || tab === 'split') && (
        <Card className="assume-card">
          <div className="assume-head">
            <h2 className="side-title">{t('prAssumeTitle')}</h2>
            <button
              type="button"
              className="pill-button"
              disabled={isDefault}
              onClick={() => setAssumptions(DEFAULT_ASSUMPTIONS)}
            >
              {t('prReset')}
            </button>
          </div>
          <div className="assume-fields">
            {FORECAST_YEARS.map((key) => (
              <NumberField
                key={key}
                label={t('prAwards', { year: key })}
                value={assumptions.awards[key]}
                suffix={unit}
                {...AWARD_LIMITS}
                onChange={(value) => setAward(key, value)}
              />
            ))}
            <NumberField
              label={t('prRateDiscount')}
              value={assumptions.rateDiscount}
              suffix={t('prRateDiscountUnit')}
              {...DISCOUNT_LIMITS}
              onChange={(rateDiscount) =>
                setAssumptions((current) => ({ ...current, rateDiscount }))
              }
            />
          </div>
          <p className="assume-note">
            {t('prAssumeNote', {
              rate: formatPercent(REGISTER_FACTS.weightedPremiumRate, language, 2),
              months: REGISTER_FACTS.constructionMonths,
              total: whole(totalAwards),
            })}
          </p>
        </Card>
      )}

      {tab === 'forecast' && (
        <>
          <p className="notice-band">
            {t('prInForce', {
              total: whole(forecast.inForce.total),
              count: forecast.inForce.policies,
              capex: whole(forecast.inForce.capex),
              opex: whole(forecast.inForce.opex),
            })}
          </p>

          <div className="tile-row">
            <StatTile
              label={t('prTotalYear', { year: FIRST })}
              value={whole(first.total)}
              unit={unit}
              note={t('prTotalNote', { capex: whole(capexOf(first)), opex: whole(first.opex) })}
            />
            <StatTile
              label={t('prTotalYear', { year: LAST })}
              value={whole(last.total)}
              unit={unit}
              note={
                first.total > 0
                  ? t('prVersus', {
                      change: `${formatSigned((last.total / first.total - 1) * 100, language, 1)}%`,
                    })
                  : undefined
              }
              accent
            />
            <StatTile
              label={t('prCapexYear', { year: LAST })}
              value={whole(capexOf(last))}
              unit={unit}
              note={t('prCapexNote', { value: withUnit(forecast.inForce.capex) })}
            />
            <StatTile
              label={t('prOpexYear', { year: LAST })}
              value={whole(last.opex)}
              unit={unit}
              note={t('prOpexNote', {
                value: whole(forecast.inForce.opex),
                rate: `${formatSigned(-assumptions.rateDiscount, language, 1)}%`,
              })}
            />
          </div>

          <ChartCard
            title={t('prChartTitle')}
            unit={unit}
            legend={stackLabels.map((label, index) => ({ label, color: SERIES[index]! }))}
            table={{
              headers: [t('prYear'), ...stackLabels, t('prTotal')],
              rows: forecast.years.map((entry) => [
                String(entry.year),
                money(entry.existing),
                money(entry.newAwards),
                money(entry.opex),
                money(entry.total),
              ]),
            }}
          >
            <StackedColumnsChart
              groups={forecast.years.map((entry) => ({
                label: String(entry.year),
                values: [entry.existing, entry.newAwards, entry.opex],
              }))}
              seriesLabels={stackLabels}
              totalLabel={t('prTotal')}
              format={whole}
              axisFormat={whole}
              showTotals
            />
          </ChartCard>
        </>
      )}

      {tab === 'split' && (
        <ChartCard
          title={t('prSplitTitle')}
          unit={unit}
          legend={splitLabels.map((label, index) => ({ label, color: SERIES[index]! }))}
          table={{
            headers: [t('prYear'), ...splitLabels, t('prTotal')],
            rows: forecast.years.map((entry) => [
              String(entry.year),
              money(capexOf(entry)),
              money(entry.opex),
              money(entry.total),
            ]),
          }}
        >
          <ColumnsChart
            groups={forecast.years.map((entry) => ({
              label: String(entry.year),
              values: [capexOf(entry), entry.opex],
            }))}
            seriesLabels={splitLabels}
            format={(value) => `${money(value)} ${unit}`}
            axisFormat={whole}
          />
        </ChartCard>
      )}

      {tab === 'register' && (
        <Card className="chart-card">
          <div className="chart-head">
            <h2>
              {t('prRegisterTitle')}
              <span className="chart-unit"> · {forecast.inForce.policies}</span>
            </h2>
          </div>
          <div className="viz-table-scroll register-table" tabIndex={0}>
            <table className="viz-table">
              <thead>
                <tr>
                  <th scope="col">{t('prPolicy')}</th>
                  <th scope="col">{t('prType')}</th>
                  <th scope="col">{t('prAsset')}</th>
                  <th scope="col">
                    {t('prAnnualPremium')} ({unit})
                  </th>
                  <th scope="col">{t('prExpiry')}</th>
                </tr>
              </thead>
              <tbody>
                {register.map((policy) => (
                  <tr key={policy.id}>
                    <th scope="row">{policy.id}</th>
                    <td style={{ textAlign: 'start' }}>
                      <span className="type-tag" data-type={policy.type}>
                        {t(policy.type === 'capex' ? 'prCapex' : 'prOpex')}
                      </span>
                    </td>
                    <td style={{ textAlign: 'start' }}>{policy.asset}</td>
                    <td>{formatNumber(policy.premium, language, 2)}</td>
                    <td>{policy.type === 'opex' ? t('prRenews') : expiryText(policy.expiry)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'method' && (
        <MethodList
          title={t('howItWorks')}
          steps={[
            t('prMethod1'),
            t('prMethod2', { months: REGISTER_FACTS.constructionMonths }),
            t('prMethod3'),
            t('prMethod4'),
          ]}
        />
      )}
    </AnalyticsPage>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { BarList, LineChart, PyramidChart, SERIES, SplitBar } from '../analytics/charts';
import {
  compactParts,
  formatCompact,
  formatNumber,
  formatPercent,
  formatSigned,
} from '../analytics/format';
import {
  AnalyticsPage,
  AskCard,
  Card,
  ChartCard,
  ExplainCard,
  ProvenanceCard,
  SliderField,
  StatTile,
  type AskResult,
} from '../analytics/parts';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/en';
import { answerPopulationQuestion } from './ask';
import {
  FIRST_YEAR,
  IllustrativePopulationSource,
  LAST_YEAR,
  REGIONS,
  medianAge,
  totalFor,
  totalsByAgeAndGender,
  totalsByNationality,
  totalsByRegion,
  totalsByYear,
  workingAgeShare,
  type Nationality,
  type PopulationDataset,
  type PopulationFilters,
  type Region,
} from './data';

const REGION_LABEL: Record<Region, StringKey> = {
  central: 'popRegionCentral',
  eastern: 'popRegionEastern',
  western: 'popRegionWestern',
  northern: 'popRegionNorthern',
  southern: 'popRegionSouthern',
};

const NATIONALITY_LABEL: Record<Nationality | 'all', StringKey> = {
  all: 'popAll',
  national: 'popNational',
  nonNational: 'popNonNational',
};

const DEFAULT_FILTERS: PopulationFilters = { year: LAST_YEAR, region: 'all', nationality: 'all' };

/** Aggregated population figures, filtered by year, region and nationality. */
export function PopulationPage() {
  const { t, language, direction } = useI18n();
  const [dataset, setDataset] = useState<PopulationDataset | null>(null);
  const [filters, setFilters] = useState<PopulationFilters>(DEFAULT_FILTERS);

  useEffect(() => {
    let cancelled = false;
    new IllustrativePopulationSource()
      .load()
      .then((loaded) => {
        if (!cancelled) setDataset(loaded);
      })
      .catch((error: unknown) => console.error('Could not load the population data', error));
    return () => {
      cancelled = true;
    };
  }, []);

  const view = useMemo(() => {
    if (!dataset) return null;
    const { rows } = dataset;
    const total = totalFor(rows, filters);
    const hasPrevious = filters.year > FIRST_YEAR;
    const previous = hasPrevious ? totalFor(rows, { ...filters, year: filters.year - 1 }) : null;
    const byAge = totalsByAgeAndGender(rows, filters);
    return {
      total,
      previous,
      byAge,
      byRegion: totalsByRegion(rows, filters),
      byNationality: totalsByNationality(rows, filters),
      trend: totalsByYear(rows, filters),
      median: medianAge(byAge),
      working: workingAgeShare(byAge),
    };
  }, [dataset, filters]);

  const people = (value: number) => formatNumber(value, language);
  const compact = (value: number) => formatCompact(value, language);
  const regionName = (region: Region) => t(REGION_LABEL[region]);
  const changeText = (now: number, before: number | null) =>
    before === null || before === 0
      ? null
      : `${formatSigned(((now - before) / before) * 100, language, 1)}%`;

  const update = (change: Partial<PopulationFilters>) =>
    setFilters((current) => ({ ...current, ...change }));

  // ----- Explanation -----
  const explanation: string[] = [];
  if (view) {
    const scope =
      filters.region === 'all'
        ? t('popScopeAll')
        : t('popScopeFiltered', { region: regionName(filters.region) });
    const change = changeText(view.total, view.previous);
    explanation.push(
      change
        ? t('popExplainTotal', {
            year: filters.year,
            scope,
            total: compact(view.total),
            change,
            previous: filters.year - 1,
          })
        : t('popExplainTotalFirst', { year: filters.year, scope, total: compact(view.total) }),
    );
    const regionTotal = view.byRegion.reduce((sum, region) => sum + region.value, 0);
    const largest = view.byRegion[0];
    const growing = view.byRegion
      .filter((region) => region.previous)
      .map((region) => ({ ...region, growth: region.value / region.previous! - 1 }))
      .sort((a, b) => b.growth - a.growth)[0];
    if (largest && growing && regionTotal > 0) {
      explanation.push(
        t('popExplainRegion', {
          region: regionName(largest.region),
          share: formatPercent(largest.value / regionTotal, language, 0),
          fastest: regionName(growing.region),
          growth: `${formatSigned(growing.growth * 100, language, 1)}%`,
        }),
      );
    }
    const biggestBand = [...view.byAge].sort((a, b) => b.male + b.female - (a.male + a.female))[0];
    if (biggestBand && view.total > 0 && view.working !== null) {
      explanation.push(
        t('popExplainAge', {
          group: biggestBand.age,
          share: formatPercent((biggestBand.male + biggestBand.female) / view.total, language, 0),
          working: formatPercent(view.working, language, 0),
        }),
      );
    }
  }

  const describe = (next: PopulationFilters): string[] => {
    const lines: string[] = [];
    if (next.year !== filters.year) lines.push(`${t('popYear')}: ${filters.year} → ${next.year}`);
    if (next.region !== filters.region) {
      const name = (region: Region | 'all') =>
        region === 'all' ? t('popAllRegions') : regionName(region);
      lines.push(`${t('popRegion')}: ${name(filters.region)} → ${name(next.region)}`);
    }
    if (next.nationality !== filters.nationality) {
      lines.push(
        `${t('popNationality')}: ${t(NATIONALITY_LABEL[filters.nationality])} → ${t(NATIONALITY_LABEL[next.nationality])}`,
      );
    }
    return lines;
  };

  const onAsk = (question: string): AskResult => {
    const next = answerPopulationQuestion(question, filters, DEFAULT_FILTERS);
    if (!next) return { ok: false };
    const changes = describe(next);
    setFilters(next);
    return { ok: true, changes };
  };

  const refreshed = dataset
    ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
        dateStyle: 'medium',
      }).format(dataset.refreshedAt)
    : '';
  const isDefault =
    filters.year === DEFAULT_FILTERS.year &&
    filters.region === 'all' &&
    filters.nationality === 'all';
  const change = view ? changeText(view.total, view.previous) : null;

  return (
    <AnalyticsPage
      title={t('popTitle')}
      intro={t('popIntro')}
      controls={
        <Card className="controls-card">
          <SliderField
            label={t('popYear')}
            valueText={String(filters.year)}
            value={filters.year}
            min={FIRST_YEAR}
            max={LAST_YEAR}
            step={1}
            onChange={(year) => update({ year })}
          />

          <div className="field">
            <label className="field-label" htmlFor="pop-region">
              {t('popRegion')}
            </label>
            <select
              id="pop-region"
              className="select"
              value={filters.region}
              onChange={(event) => update({ region: event.target.value as Region | 'all' })}
            >
              <option value="all">{t('popAllRegions')}</option>
              {REGIONS.map((region) => (
                <option key={region} value={region}>
                  {regionName(region)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <span className="field-label" id="pop-nationality">
              {t('popNationality')}
            </span>
            <div
              className="segmented segmented-fill"
              role="group"
              aria-labelledby="pop-nationality"
            >
              {(['all', 'national', 'nonNational'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={filters.nationality === option}
                  onClick={() => update({ nationality: option })}
                >
                  {t(NATIONALITY_LABEL[option])}
                </button>
              ))}
            </div>
          </div>

          <div className="controls-actions">
            <button
              type="button"
              className="pill-button"
              disabled={isDefault}
              onClick={() => setFilters(DEFAULT_FILTERS)}
            >
              {t('popReset')}
            </button>
          </div>
        </Card>
      }
      side={
        <>
          <ExplainCard paragraphs={explanation} />
          <ProvenanceCard
            lines={
              dataset
                ? [
                    t('popProvenance', {
                      source: t('popSourceName'),
                      rows: people(dataset.rows.length),
                      time: refreshed,
                    }),
                    t('popProvenanceNote'),
                  ]
                : [t('historyLoading')]
            }
          />
        </>
      }
    >
      <AskCard
        title={t('popAskTitle')}
        placeholder={t('popAskPlaceholder')}
        examples={[t('popAskExample1'), t('popAskExample2'), t('popAskExample3')]}
        onAsk={onAsk}
        disabled={!dataset}
      />

      <div className="tile-row">
        <StatTile
          label={t('popTotal')}
          value={view ? compactParts(view.total, language).number : '–'}
          unit={view ? compactParts(view.total, language).unit || undefined : undefined}
          note={view ? people(view.total) : undefined}
          accent
        />
        <StatTile
          label={t('popChange')}
          value={change ?? '–'}
          note={
            view && view.previous !== null
              ? formatSigned(view.total - view.previous, language, 0)
              : t('popNoPrevious')
          }
        />
        <StatTile
          label={t('popMedianAge')}
          value={view?.median != null ? formatNumber(view.median, language, 1) : '–'}
          unit={t('popYearsUnit')}
        />
        <StatTile
          label={t('popWorkingAge')}
          value={view?.working != null ? formatPercent(view.working, language, 1) : '–'}
          note={t('popWorkingAgeHint')}
        />
      </div>

      {view && (
        <div className="chart-grid">
          <ChartCard
            title={t('popTrendTitle')}
            table={{
              headers: [t('popYear'), t('popPeople')],
              rows: view.trend.map((point) => [String(point.year), people(point.value)]),
            }}
          >
            <LineChart
              points={view.trend.map((point) => ({
                label: String(point.year),
                value: point.value,
              }))}
              selected={filters.year - FIRST_YEAR}
              onSelect={(index) => update({ year: FIRST_YEAR + index })}
              format={people}
              axisFormat={compact}
              rtl={direction === 'rtl'}
              seriesLabel={t('popPeople')}
            />
          </ChartCard>

          <ChartCard
            title={t('popByRegionTitle')}
            table={{
              headers: [t('popRegion'), t('popPeople'), t('popChange')],
              rows: view.byRegion.map((region) => [
                regionName(region.region),
                people(region.value),
                changeText(region.value, region.previous) ?? '–',
              ]),
            }}
          >
            <BarList
              rows={view.byRegion.map((region) => ({
                key: region.region,
                label: regionName(region.region),
                value: region.value,
                display: compact(region.value),
                detail: [people(region.value), changeText(region.value, region.previous)]
                  .filter(Boolean)
                  .join(' · '),
              }))}
              selectedKey={filters.region === 'all' ? null : filters.region}
              onSelect={(key) =>
                update({ region: filters.region === key ? 'all' : (key as Region) })
              }
            />
          </ChartCard>

          <ChartCard
            title={t('popPyramidTitle')}
            legend={[
              { label: t('popMale'), color: SERIES[0] },
              { label: t('popFemale'), color: SERIES[1] },
            ]}
            table={{
              headers: [t('popAgeGroup'), t('popMale'), t('popFemale')],
              rows: view.byAge.map((band) => [band.age, people(band.male), people(band.female)]),
            }}
          >
            <PyramidChart
              rows={view.byAge.map((band) => ({
                label: band.age,
                start: band.male,
                end: band.female,
              }))}
              startLabel={t('popMale')}
              endLabel={t('popFemale')}
              format={compact}
            />
          </ChartCard>

          <ChartCard
            title={t('popNationalityTitle')}
            table={{
              headers: [t('popNationality'), t('popPeople')],
              rows: [
                [t('popNational'), people(view.byNationality.national)],
                [t('popNonNational'), people(view.byNationality.nonNational)],
              ],
            }}
          >
            <SplitBar
              language={language}
              parts={[
                {
                  label: t('popNational'),
                  value: view.byNationality.national,
                  display: people(view.byNationality.national),
                },
                {
                  label: t('popNonNational'),
                  value: view.byNationality.nonNational,
                  display: people(view.byNationality.nonNational),
                },
              ]}
            />
          </ChartCard>
        </div>
      )}
    </AnalyticsPage>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ColumnsChart, SERIES } from '../analytics/charts';
import { formatNumber, formatPercent, formatSigned } from '../analytics/format';
import {
  AnalyticsPage,
  AskCard,
  Card,
  ChartCard,
  ExplainCard,
  ProvenanceCard,
  SelectField,
  SliderField,
  StatTile,
  type AskResult,
} from '../analytics/parts';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/en';
import { answerScenarioQuestion } from './ask';
import {
  HORIZON_YEARS,
  IllustrativeScenarioModel,
  MODELS,
  START_YEAR,
  mainDriver,
  matchingPreset,
  sameInputs,
  type Driver,
  type ModelId,
  type PresetKey,
  type ScenarioInputs,
  type ScenarioRun,
} from './model';

const DRIVER_LABEL: Record<string, StringKey> = {
  revenueGrowth: 'scRevenueGrowth',
  throughputGrowth: 'scThroughputGrowth',
  capexPhasing: 'scCapexPhasing',
  opexInflation: 'scOpexInflation',
  tariff: 'scTariff',
  leaseRate: 'scLeaseRate',
};

export const MODEL_LABEL: Record<ModelId, StringKey> = {
  enowa: 'scModelEnowa',
  oxagon: 'scModelOxagon',
};

/** Example questions, which name each model's own drivers. */
const ASK_EXAMPLES: Record<ModelId, { placeholder: StringKey; examples: StringKey[] }> = {
  enowa: {
    placeholder: 'scAskPlaceholder',
    examples: ['scAskExample1', 'scAskExample2', 'scAskExample3'],
  },
  oxagon: {
    placeholder: 'scAskPlaceholderOxagon',
    examples: ['scAskExampleOxagon1', 'scAskExample2', 'scAskExampleOxagon3'],
  },
};

const PRESET_LABEL: Record<PresetKey, StringKey> = {
  base: 'scPresetBase',
  upside: 'scPresetUpside',
  stress: 'scPresetStress',
};

interface ScenarioPageProps {
  modelId: ModelId;
  onChangeModel: (modelId: ModelId) => void;
}

/** Adjust the model's drivers, run it, and read what changed against the base case. */
export function ScenarioPage({ modelId, onChangeModel }: ScenarioPageProps) {
  const { t, language } = useI18n();
  const spec = MODELS[modelId];
  const PRESETS = spec.presets;
  const DRIVERS = spec.drivers;
  const model = useMemo(() => new IllustrativeScenarioModel(spec), [spec]);
  const [inputs, setInputs] = useState<ScenarioInputs>(PRESETS.base);
  const [run, setRun] = useState<ScenarioRun | null>(null);
  const [running, setRunning] = useState(true);
  const latest = useRef(0);

  const runModel = useCallback(
    (next: ScenarioInputs) => {
      const token = (latest.current += 1);
      setRunning(true);
      model
        .run(next)
        .then((result) => {
          // A newer run may have started while this one was in progress.
          if (token === latest.current) setRun(result);
        })
        .catch((error: unknown) => console.error('The model run failed', error))
        .finally(() => {
          if (token === latest.current) setRunning(false);
        });
    },
    [model],
  );

  // First run, with the base case, when the page opens.
  useEffect(() => {
    let cancelled = false;
    model
      .run(spec.presets.base)
      .then((result) => {
        // Skip if the user has already started a run of their own.
        if (cancelled || latest.current !== 0) return;
        setRun(result);
        setRunning(false);
      })
      .catch((error: unknown) => console.error('The model run failed', error));
    return () => {
      cancelled = true;
    };
  }, [model, spec]);

  const formatDriver = useCallback(
    (driver: Driver, value: number) => {
      if (driver.unit === 'percent') return `${formatNumber(value, language, 1)}%`;
      if (driver.unit === 'years')
        return t('scUnitYears', { value: formatNumber(value, language) });
      return t(driver.unit === 'lease' ? 'scUnitLease' : 'scUnitTariff', {
        value: formatNumber(value, language),
      });
    },
    [language, t],
  );

  const applyAndRun = (next: ScenarioInputs) => {
    setInputs(next);
    runModel(next);
  };

  const dirty = run !== null && !sameInputs(spec, inputs, run.inputs);
  const preset = matchingPreset(spec, inputs);
  const stale = dirty || running;

  // ----- Results -----
  const percent = (value: number | null) =>
    value === null ? '–' : formatPercent(value, language, 1);
  const billions = (value: number) => `SAR ${formatNumber(value, language, 1)} bn`;
  const breakEven = (year: number | null) =>
    year === null ? t('scNever', { year: START_YEAR + HORIZON_YEARS - 1 }) : String(year);

  const base = run?.base;
  const scenario = run?.scenario;
  const isBase = run ? sameInputs(spec, run.inputs, PRESETS.base) : true;

  const irrNote =
    !base || !scenario || base.irr === null || scenario.irr === null
      ? undefined
      : isBase
        ? t('scSameAsBase')
        : t('scVsBase', {
            delta: t('scPp', {
              value: formatSigned((scenario.irr - base.irr) * 100, language, 1),
            }),
          });
  const fundingNote =
    !base || !scenario
      ? undefined
      : isBase
        ? t('scSameAsBase')
        : t('scVsBase', {
            delta: formatSigned(scenario.peakFunding - base.peakFunding, language, 1),
          });
  let breakEvenNote: string | undefined;
  if (base && scenario && !isBase && base.breakEvenYear && scenario.breakEvenYear) {
    const difference = scenario.breakEvenYear - base.breakEvenYear;
    breakEvenNote =
      difference === 0
        ? t('scSameAsBase')
        : t(difference < 0 ? 'scYearsEarlier' : 'scYearsLater', { count: Math.abs(difference) });
  } else if (isBase && base) {
    breakEvenNote = t('scSameAsBase');
  }

  // ----- Explanation -----
  const explanation: string[] = [];
  if (run && base && scenario) {
    if (isBase) {
      explanation.push(t('scExplainSame'));
    } else {
      explanation.push(t('scExplainIrr', { from: percent(base.irr), to: percent(scenario.irr) }));
      const driver = mainDriver(spec, run.inputs);
      if (driver) {
        explanation.push(
          t('scExplainDriver', {
            driver: t(DRIVER_LABEL[driver.key]!).toLocaleLowerCase(language),
            delta: t('scPp', { value: formatSigned(driver.irrDelta * 100, language, 1) }),
          }),
        );
      }
      const same = Math.abs(scenario.peakFunding - base.peakFunding) < 0.05;
      explanation.push(
        t(same ? 'scExplainFundingSame' : 'scExplainFunding', {
          from: billions(base.peakFunding),
          to: billions(scenario.peakFunding),
          year: scenario.peakFundingYear,
        }),
      );
    }
  }

  const time = run
    ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(run.at)
    : '';

  const onAsk = (question: string): AskResult => {
    const answer = answerScenarioQuestion(question, inputs, spec);
    if (!answer) return { ok: false };
    applyAndRun(answer.inputs);
    return {
      ok: true,
      changes: answer.changes.map((change) => {
        const driver = DRIVERS.find((item) => item.key === change.key)!;
        return `${t(DRIVER_LABEL[change.key]!)}: ${formatDriver(driver, change.from)} → ${formatDriver(driver, change.to)}`;
      }),
    };
  };

  const chartGroups = (scenario?.fundingByYear ?? []).map((point, index) => ({
    label: String(point.year),
    values: [base?.fundingByYear[index]?.value ?? 0, point.value],
  }));
  const seriesLabels = [t('scSeriesBase'), t('scSeriesScenario')];

  return (
    <AnalyticsPage
      title={`${t('scenarioTitle')} · ${t(MODEL_LABEL[modelId])}`}
      intro={t('scenarioIntro')}
      controls={
        <Card className="controls-card">
          <SelectField
            label={t('scModel')}
            value={modelId}
            options={(Object.keys(MODELS) as ModelId[]).map((id) => ({
              value: id,
              label: t(MODEL_LABEL[id]),
            }))}
            onChange={onChangeModel}
          />

          <div className="field">
            <span className="field-label" id="preset-label">
              {t('scPreset')}
            </span>
            <div className="segmented segmented-fill" role="group" aria-labelledby="preset-label">
              {(Object.keys(PRESETS) as PresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={preset === key}
                  onClick={() => applyAndRun(PRESETS[key])}
                >
                  {t(PRESET_LABEL[key])}
                </button>
              ))}
            </div>
          </div>

          {DRIVERS.map((driver) => (
            <SliderField
              key={driver.key}
              label={t(DRIVER_LABEL[driver.key]!)}
              valueText={formatDriver(driver, inputs[driver.key])}
              value={inputs[driver.key]}
              min={driver.min}
              max={driver.max}
              step={driver.step}
              onChange={(value) => setInputs((current) => ({ ...current, [driver.key]: value }))}
            />
          ))}

          <div className="controls-actions">
            <button
              type="button"
              className="primary-button run-button"
              data-attention={dirty || undefined}
              disabled={running}
              onClick={() => runModel(inputs)}
            >
              {running ? t('scRunning') : t('scRun')}
            </button>
            <button
              type="button"
              className="pill-button"
              disabled={running || (isBase && !dirty)}
              onClick={() => applyAndRun(PRESETS.base)}
            >
              {t('scReset')}
            </button>
          </div>
          <p className="controls-hint" role="status">
            {dirty ? t('scDirty') : ''}
          </p>
        </Card>
      }
      side={
        <>
          <ExplainCard paragraphs={explanation} busy={stale} />
          <ProvenanceCard
            lines={
              run
                ? [
                    t('scProvenanceRun', { model: t(MODEL_LABEL[modelId]), run: run.id, time }),
                    t('scProvenanceNote'),
                  ]
                : [t('scRunning')]
            }
          />
        </>
      }
    >
      <AskCard
        title={t('scAskTitle')}
        placeholder={t(ASK_EXAMPLES[modelId].placeholder)}
        examples={ASK_EXAMPLES[modelId].examples.map((key) => t(key))}
        onAsk={onAsk}
        disabled={running}
      />

      <div className="tile-row">
        <StatTile label={t('scIrrBase')} value={percent(base?.irr ?? null)} />
        <StatTile
          label={t('scIrrScenario')}
          value={percent(scenario?.irr ?? null)}
          note={irrNote}
          accent
          stale={stale}
        />
        <StatTile
          label={t('scPeakFunding')}
          value={scenario ? formatNumber(scenario.peakFunding, language, 1) : '–'}
          unit={t('scChartUnit')}
          note={fundingNote}
          stale={stale}
        />
        <StatTile
          label={t('scBreakEven')}
          value={scenario ? breakEven(scenario.breakEvenYear) : '–'}
          note={breakEvenNote}
          stale={stale}
        />
      </div>

      <ChartCard
        title={t('scChartTitle')}
        unit={t('scChartUnit')}
        legend={seriesLabels.map((label, index) => ({ label, color: SERIES[index]! }))}
        table={{
          headers: [t('scYear'), ...seriesLabels],
          rows: chartGroups.map((group) => [
            group.label,
            ...group.values.map((value) => formatNumber(value, language, 1)),
          ]),
        }}
      >
        <ColumnsChart
          groups={chartGroups}
          seriesLabels={seriesLabels}
          format={(value) => billions(value)}
          axisFormat={(value) => formatNumber(value, language)}
          stale={stale}
        />
      </ChartCard>
    </AnalyticsPage>
  );
}

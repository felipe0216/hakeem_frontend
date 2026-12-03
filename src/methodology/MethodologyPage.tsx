import { Card } from '../analytics/parts';
import { useI18n } from '../i18n/I18nProvider';
import type { View } from '../nav/useView';
import { MODEL_LABEL } from '../scenario/ScenarioPage';
import { methodologyAr, methodologyEn } from './content';
import './methodology.css';

interface MethodologyPageProps {
  /** Sends a question to Hakeem and opens the conversation. */
  onAsk: (question: string) => void;
  onNavigate: (view: View) => void;
  /** False while the agent is not ready to take a question. */
  canAsk: boolean;
}

const PILLAR_ICONS = [
  // Shield with a tick: governed.
  'M12 3 4 6v6c0 4.4 3.2 7.6 8 9 4.8-1.4 8-4.6 8-9V6l-8-3Zm-3.5 9 2.5 2.5 4.5-5',
  // Stacked layers: every source together.
  'm12 4 8 4-8 4-8-4 8-4Zm-8 8 8 4 8-4M4 16l8 4 8-4',
  // Target: goes to the right place.
  'M12 3v3m0 12v3M3 12h3m12 0h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  // Branching path: what-if.
  'M5 5v6a4 4 0 0 0 4 4h10m0 0-3-3m3 3-3 3M5 5h0M5 19v-4',
];

/** Explains what Hakeem is, how it works and what it knows. */
export function MethodologyPage({ onAsk, onNavigate, canAsk }: MethodologyPageProps) {
  const { t, language } = useI18n();
  const content = language === 'ar' ? methodologyAr : methodologyEn;

  return (
    <section className="page methodology">
      <div className="page-inner">
        <header className="method-hero">
          <span className="method-eyebrow">{content.eyebrow}</span>
          <h1>{content.title}</h1>
          <p>{content.lead}</p>
        </header>

        <section aria-labelledby="method-pillars">
          <h2 id="method-pillars" className="method-heading">
            {content.pillarsTitle}
          </h2>
          <div className="method-pillars">
            {content.pillars.map((pillar, index) => (
              <Card key={pillar.title} className="method-pillar">
                <span className="method-icon" aria-hidden>
                  <svg viewBox="0 0 24 24" width="22" height="22">
                    <path
                      d={PILLAR_ICONS[index]}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <h3>{pillar.title}</h3>
                <p>{pillar.body}</p>
              </Card>
            ))}
          </div>
        </section>

        <div className="method-split">
          <section aria-labelledby="method-compare">
            <h2 id="method-compare" className="method-heading">
              {content.compareTitle}
            </h2>
            <Card className="method-compare">
              <table>
                <thead>
                  <tr>
                    <td />
                    <th scope="col">{content.compareHeaders[1]}</th>
                    <th scope="col" className="method-ours">
                      {content.compareHeaders[2]}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {content.compareRows.map(([aspect, other, ours]) => (
                    <tr key={aspect}>
                      <th scope="row">{aspect}</th>
                      <td>{other}</td>
                      <td className="method-ours">{ours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </section>

          <section aria-labelledby="method-steps">
            <h2 id="method-steps" className="method-heading">
              {content.stepsTitle}
            </h2>
            <ol className="method-steps">
              {content.steps.map((step, index) => (
                <li key={step.title}>
                  <span className="method-step-number" aria-hidden>
                    {index + 1}
                  </span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <Card className="method-scenario">
          <div>
            <h2>{content.scenarioTitle}</h2>
            {content.scenarioBody.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <div className="method-scenario-side">
            <span className="method-label">{content.scenarioModelsLabel}</span>
            <ul>
              <li>
                <button type="button" className="chip" onClick={() => onNavigate('scenario-enowa')}>
                  {t(MODEL_LABEL.enowa)}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="chip"
                  onClick={() => onNavigate('scenario-oxagon')}
                >
                  {t(MODEL_LABEL.oxagon)}
                </button>
              </li>
            </ul>
            <button
              type="button"
              className="primary-button"
              onClick={() => onNavigate('scenario-enowa')}
            >
              {content.scenarioCta}
            </button>
          </div>
        </Card>

        <section aria-labelledby="method-sources">
          <h2 id="method-sources" className="method-heading">
            {content.sourcesTitle}
            <span className="method-count">{content.sources.length}</span>
          </h2>
          <p className="method-intro">{content.sourcesIntro}</p>
          <ul className="method-sources">
            {content.sources.map((source) => (
              <li key={source.name}>
                <Card className="method-source">
                  <span className="method-kind" data-kind={source.kind}>
                    {content.kindLabels[source.kind]}
                  </span>
                  <h3>{source.name}</h3>
                  <p>{source.covers}</p>
                  <span className="method-label">{content.askLabel}</span>
                  <button
                    type="button"
                    className="method-ask"
                    disabled={!canAsk}
                    onClick={() => onAsk(source.ask)}
                  >
                    <span>{source.ask}</span>
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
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
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <div className="method-footer">
          <Card className="method-limits">
            <h2>{content.limitsTitle}</h2>
            <ul>
              {content.limits.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
          </Card>
          <Card className="method-cta">
            <h2>{content.ctaTitle}</h2>
            <button type="button" className="primary-button" onClick={() => onNavigate('ask')}>
              {content.ctaAsk}
            </button>
          </Card>
        </div>
      </div>
    </section>
  );
}

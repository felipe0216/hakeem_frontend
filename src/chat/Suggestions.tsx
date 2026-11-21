import type { PointerEvent } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/en';

const CARDS: { title: StringKey; body: StringKey }[] = [
  { title: 'suggestion1Title', body: 'suggestion1Body' },
  { title: 'suggestion2Title', body: 'suggestion2Body' },
  { title: 'suggestion3Title', body: 'suggestion3Body' },
  { title: 'suggestion4Title', body: 'suggestion4Body' },
];

function tilt(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType === 'touch') return;
  const card = event.currentTarget;
  const box = card.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width - 0.5;
  const y = (event.clientY - box.top) / box.height - 0.5;
  card.style.setProperty('--tilt-x', `${(-y * 9).toFixed(2)}deg`);
  card.style.setProperty('--tilt-y', `${(x * 9).toFixed(2)}deg`);
  card.style.setProperty('--glow-x', `${((x + 0.5) * 100).toFixed(1)}%`);
  card.style.setProperty('--glow-y', `${((y + 0.5) * 100).toFixed(1)}%`);
}

function reset(event: PointerEvent<HTMLButtonElement>) {
  const card = event.currentTarget;
  card.style.setProperty('--tilt-x', '0deg');
  card.style.setProperty('--tilt-y', '0deg');
}

/** Starter questions on the opening screen. Cards lean toward the cursor. */
export function Suggestions({
  onPick,
  disabled,
}: {
  onPick: (text: string) => void;
  disabled: boolean;
}) {
  const { t } = useI18n();
  return (
    <ul className="suggestions" aria-label={t('suggestionsLabel')}>
      {CARDS.map((card, index) => (
        <li key={card.title} style={{ animationDelay: `${0.35 + index * 0.08}s` }}>
          <button
            type="button"
            className="suggestion-card"
            disabled={disabled}
            onClick={() => onPick(t(card.body))}
            onPointerMove={tilt}
            onPointerLeave={reset}
          >
            <span className="suggestion-title">{t(card.title)}</span>
            <span className="suggestion-body">{t(card.body)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

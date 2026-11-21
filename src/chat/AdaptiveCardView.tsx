import { useEffect, useRef, useState } from 'react';

interface AdaptiveCardViewProps {
  card: unknown;
  /** Called with the card's data when the user presses a submit button. */
  onSubmit: (data: unknown) => void;
  disabled: boolean;
}

function isHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Renders an Adaptive Card sent by the agent. The renderer is loaded on demand
 * because most replies do not contain cards. Card text is shown as plain text.
 */
export function AdaptiveCardView({ card, onSubmit, disabled }: AdaptiveCardViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submitRef = useRef(onSubmit);
  useEffect(() => {
    submitRef.current = onSubmit;
  });

  useEffect(() => {
    let cancelled = false;
    const node = host.current;
    void import('adaptivecards')
      .then((AdaptiveCards) => {
        if (cancelled || !node) return;
        // Card text is shown as written: escaped, with no markdown or HTML interpreted.
        AdaptiveCards.AdaptiveCard.onProcessMarkdown = (text, result) => {
          const holder = document.createElement('span');
          holder.textContent = text;
          result.outputHtml = holder.innerHTML;
          result.didProcess = true;
        };
        const adaptiveCard = new AdaptiveCards.AdaptiveCard();
        adaptiveCard.hostConfig = new AdaptiveCards.HostConfig({
          fontFamily: 'inherit',
          supportsInteractivity: true,
          containerStyles: {
            default: {
              backgroundColor: 'transparent',
              foregroundColors: {
                default: { default: '#F3EEEA', subtle: '#AAB4BF' },
                accent: { default: '#FFB3C6', subtle: '#C2274F' },
                attention: { default: '#FF8FA8', subtle: '#C2274F' },
                good: { default: '#8FE3B0', subtle: '#5FB98A' },
                warning: { default: '#FFD58A', subtle: '#D9A441' },
              },
            },
          },
          actions: { actionsOrientation: 'horizontal', actionAlignment: 'left', buttonSpacing: 8 },
        });
        adaptiveCard.onExecuteAction = (action) => {
          if (action instanceof AdaptiveCards.SubmitAction) {
            setSubmitted(true);
            submitRef.current(action.data ?? {});
          } else if (action instanceof AdaptiveCards.OpenUrlAction && isHttpUrl(action.url)) {
            window.open(action.url, '_blank', 'noopener,noreferrer');
          }
        };
        adaptiveCard.parse(card);
        const rendered = adaptiveCard.render();
        node.replaceChildren();
        if (rendered) node.append(rendered);
        else setFailed(true);
      })
      .catch((error: unknown) => {
        console.error('Could not render an Adaptive Card', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      node?.replaceChildren();
    };
  }, [card]);

  if (failed) return null;
  return (
    <div
      className="adaptive-card"
      ref={host}
      inert={disabled || submitted || undefined}
      data-inactive={disabled || submitted || undefined}
    />
  );
}

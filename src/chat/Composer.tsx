import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { MAX_MESSAGE_LENGTH } from './useChat';

interface ComposerProps {
  onSend: (text: string) => void;
  disabled: boolean;
  /** "light" sits on the off-white opening screen; "dark" sits in the chat. */
  tone: 'light' | 'dark';
  autoFocus?: boolean;
}

const MAX_HEIGHT_PX = 168;
const COUNTER_FROM = MAX_MESSAGE_LENGTH - 400;

export function Composer({ onSend, disabled, tone, autoFocus }: ComposerProps) {
  const { t } = useI18n();
  const [value, setValue] = useState('');
  const textarea = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, up to a limit. The one-line height comes from CSS (min-block-size),
  // so the bar is laid out correctly even before this runs or if measuring is not possible.
  useLayoutEffect(() => {
    const node = textarea.current;
    if (!node) return;
    const resize = () => {
      node.style.height = '';
      const needed = node.scrollHeight;
      // scrollHeight is 0 while the element is not laid out (hidden tab, mid-transition).
      if (needed > node.clientHeight + 1) {
        node.style.height = `${Math.min(needed, MAX_HEIGHT_PX)}px`;
      }
      node.style.overflowY = needed > MAX_HEIGHT_PX ? 'auto' : 'hidden';
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [value]);

  useEffect(() => {
    if (autoFocus) textarea.current?.focus();
  }, [autoFocus]);

  const canSend = !disabled && value.trim().length > 0;

  const submit = () => {
    if (!canSend) return;
    onSend(value);
    setValue('');
  };

  return (
    <form
      className="composer"
      data-tone={tone}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label className="visually-hidden" htmlFor="composer-input">
        {t('composerLabel')}
      </label>
      <textarea
        id="composer-input"
        ref={textarea}
        rows={1}
        dir="auto"
        value={value}
        maxLength={MAX_MESSAGE_LENGTH}
        placeholder={t('composerPlaceholder')}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          // Enter sends; Shift+Enter adds a line. Ignore Enter while an input method is composing.
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      {value.length >= COUNTER_FROM && (
        <span className="composer-count" aria-live="polite">
          {t('charCount', { count: value.length, max: MAX_MESSAGE_LENGTH })}
        </span>
      )}
      <button type="submit" className="send-button" disabled={!canSend} aria-label={t('send')}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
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
  );
}

import { Logo } from '../components/Logo';
import { useI18n } from '../i18n/I18nProvider';

/** Shown while the agent is working and nothing has streamed yet. */
export function ThinkingIndicator({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="thinking" role="status">
      <span className="thinking-mark">
        <Logo variant="mark" height={26} decorative />
      </span>
      <span className="thinking-bars" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="thinking-label" dir="auto">
        {label ?? t('thinking')}
      </span>
    </div>
  );
}

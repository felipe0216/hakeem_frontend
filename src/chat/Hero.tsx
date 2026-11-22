import { motion } from 'motion/react';
import { Logo } from '../components/Logo';
import { useI18n } from '../i18n/I18nProvider';
import { Composer } from './Composer';
import { Suggestions } from './Suggestions';
import { useFitToHeight } from './useFitToHeight';

const EASE = [0.16, 1, 0.3, 1] as const;

interface HeroProps {
  onSend: (text: string) => void;
  disabled: boolean;
}

/** The opening screen. Its content scales to the window, so it never scrolls or gets cut off. */
export function Hero({ onSend, disabled }: HeroProps) {
  const { t } = useI18n();
  const {
    outer: heroRef,
    frame: heroFrameRef,
    inner: heroInnerRef,
  } = useFitToHeight<HTMLElement, HTMLDivElement, HTMLDivElement>();

  return (
    <motion.section
      className="hero"
      ref={heroRef}
      exit={{ opacity: 0, y: -24, filter: 'blur(6px)' }}
      transition={{ duration: 0.45, ease: EASE }}
    >
      <div className="hero-frame" ref={heroFrameRef}>
        <div className="hero-inner" ref={heroInnerRef}>
          <div className="hero-logo">
            <Logo variant="lockup" height={150} className="hero-logo-image" />
          </div>
          <h1 className="hero-title">
            <span>{t('heroTitleLine1')}</span>
            <span>{t('heroTitleLine2')}</span>
          </h1>
          <span className="hero-rule" aria-hidden />
          <p className="hero-body">{t('heroBody')}</p>
          <div className="hero-composer">
            <Composer onSend={onSend} disabled={disabled} tone="light" autoFocus />
          </div>
          <Suggestions onPick={onSend} disabled={disabled} />
        </div>
      </div>
    </motion.section>
  );
}

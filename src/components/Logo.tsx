import lockupOnDark from '../assets/brand/logo-lockup-on-dark.svg';
import lockup from '../assets/brand/logo-lockup.svg';
import mark from '../assets/brand/logo-mark.svg';

const sources = { mark, lockup, 'lockup-on-dark': lockupOnDark } as const;

interface LogoProps {
  variant: keyof typeof sources;
  /** Rendered height in pixels; width follows the artwork. */
  height: number;
  className?: string;
  /** Set when the logo is decoration next to a visible name. */
  decorative?: boolean;
}

/** The only component that reads the logo files. */
export function Logo({ variant, height, className, decorative = false }: LogoProps) {
  return (
    <img
      src={sources[variant]}
      alt={decorative ? '' : 'Hakeem'}
      aria-hidden={decorative || undefined}
      height={height}
      style={{ height, width: 'auto', display: 'block' }}
      className={className}
      draggable={false}
    />
  );
}

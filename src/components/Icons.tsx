import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 18, ...rest }: P) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    ...rest,
  };
}

export const IconSoundOn = (p: P) => (
  <svg {...base(p)}>
    <path d="M11 5 6.5 9H3v6h3.5L11 19z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);

export const IconSoundOff = (p: P) => (
  <svg {...base(p)}>
    <path d="M11 5 6.5 9H3v6h3.5L11 19z" />
    <path d="m16 9 5 6M21 9l-5 6" />
  </svg>
);

export const IconFlask = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3" />
    <path d="M7.2 15h9.6" />
  </svg>
);

export const IconRefresh = (p: P) => (
  <svg {...base(p)}>
    <path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4" />
    <path d="M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" />
  </svg>
);

export const IconChevron = (p: P) => (
  <svg {...base(p)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const IconClose = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const IconRadar = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 12 18 6" />
    <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const IconInfo = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 7.6v.2" />
  </svg>
);

export const IconArrowDown = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);

/** Logo Varta : aile delta dans un réticule. */
export const LogoMark = ({ size = 30 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <linearGradient id="varta-logo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffd166" />
        <stop offset="100%" stopColor="#ff9f1c" />
      </linearGradient>
    </defs>
    <rect width="48" height="48" rx="13" fill="#0f1a2c" />
    <circle cx="24" cy="24" r="16" fill="none" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.4" />
    <circle cx="24" cy="24" r="8.5" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.4" />
    <path d="M24 24V8.5M24 24v15.5M24 24H8.5M24 24h15.5" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M24 11.5 32 33l-8-4-8 4z" fill="url(#varta-logo)" stroke="#0a0f1a" strokeOpacity="0.5" strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="24" cy="24" r="2.4" fill="#0a0f1a" />
  </svg>
);

/** Glyphe de menace (même forme que sur la carte) pour les listes. */
export const ThreatGlyph = ({ color, direction, size = 16 }: { color: string; direction?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {direction ? (
      <path d="M12 2 19 21l-7-4.4L5 21z" fill={color} stroke="rgba(6,10,18,.7)" strokeWidth="1.2" strokeLinejoin="round" />
    ) : (
      <>
        <circle cx="12" cy="12" r="6.5" fill={color} stroke="rgba(6,10,18,.75)" strokeWidth="2" />
        <circle cx="12" cy="12" r="2" fill="rgba(6,10,18,.8)" />
      </>
    )}
  </svg>
);

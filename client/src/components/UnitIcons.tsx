import type { CSSProperties } from 'react';
import { UNIT_META, type UnitType } from '@injured-destroyed/shared';

export const UNIT_COLORS: Record<UnitType, string> = {
  submarine: '#4CC9F0',
  tank: '#B8E04A',
  firefighter: '#FF7A45',
  army: '#F5C84C',
};

interface IconProps {
  className?: string;
  style?: CSSProperties;
}

export function SubmarineIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={{ color: UNIT_COLORS.submarine, ...style }}
      aria-hidden="true"
    >
      {/* Periscope */}
      <path
        d="M13 8.8V5.6c0-.45.35-.8.8-.8H16.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Conning tower */}
      <path
        d="M10.2 11.4V9.2c0-.7.55-1.2 1.25-1.2h2.3c.7 0 1.25.5 1.25 1.2v2.2H10.2Z"
        fill="currentColor"
      />
      {/* Propeller / tail fin */}
      <rect x="2.2" y="12.2" width="2.4" height="3.8" rx="1" fill="currentColor" />
      {/* Main hull */}
      <rect x="4.2" y="10.8" width="17.3" height="6.6" rx="3.3" fill="currentColor" />
      {/* Portholes */}
      <circle cx="10" cy="14.1" r="1.15" fill="#0A1520" />
      <circle cx="13.6" cy="14.1" r="1.15" fill="#0A1520" />
    </svg>
  );
}

export function TankIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={{ color: UNIT_COLORS.tank, ...style }}
      aria-hidden="true"
    >
      {/* Gun barrel */}
      <rect x="15.2" y="8.2" width="6.6" height="1.7" rx="0.85" fill="currentColor" />
      {/* Turret */}
      <path
        d="M8.3 11.2 9.1 7.8c.15-.5.55-.8 1.05-.8h4.5c.5 0 .9.3 1.05.8l.7 3.4H8.3Z"
        fill="currentColor"
      />
      {/* Sloped upper hull */}
      <path
        d="M4.6 13.8 7.1 10.9h9.8l2.5 2.9H4.6Z"
        fill="currentColor"
      />
      {/* Treads / base */}
      <rect x="2.5" y="13.4" width="19" height="5.8" rx="2.9" fill="currentColor" />
    </svg>
  );
}

export function FirefighterIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={{ color: UNIT_COLORS.firefighter, ...style }}
      aria-hidden="true"
    >
      {/* Swept-wing jet plane angled top-right */}
      <path
        d="M19.6 4.4c-.9.3-3.1 1.4-4.7 3L12.6 9.7 5.8 7.6 4.2 9.2l5.6 3.2-2.6 2.6-2.8-.6-1.2 1.2 3.1 1.7 1.7 3.1 1.2-1.2-.6-2.8 2.6-2.6 3.2 5.6 1.6-1.6-2.1-6.8 2.3-2.3c1.6-1.6 2.7-3.8 3-4.7Z"
        fill="currentColor"
      />
      {/* Dark cockpit canopy */}
      <ellipse
        cx="15.3"
        cy="8.7"
        rx="1.8"
        ry="0.85"
        transform="rotate(-45 15.3 8.7)"
        fill="#0A1520"
        fillOpacity="0.65"
      />
    </svg>
  );
}

export function ArmyIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={{ color: UNIT_COLORS.army, ...style }}
      aria-hidden="true"
    >
      {/* Shaded face */}
      <path
        d="M8.3 11.2h7.4v2.9c0 2.1-1.65 3.8-3.7 3.8s-3.7-1.7-3.7-3.8v-2.9Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
      {/* Eyes */}
      <rect x="9.9" y="12.6" width="1.25" height="1.25" rx="0.2" fill="#0A1520" />
      <rect x="12.85" y="12.6" width="1.25" height="1.25" rx="0.2" fill="#0A1520" />
      {/* Helmet dome */}
      <path
        d="M6.4 10c0-3.3 2.5-6 5.6-6s5.6 2.7 5.6 6H6.4Z"
        fill="currentColor"
      />
      {/* Helmet brim */}
      <rect x="5" y="9.4" width="14" height="2" rx="1" fill="currentColor" />
      {/* Star emblem on helmet */}
      <path
        d="m12 5.2.62 1.26 1.38.2-1 .97.24 1.37L12 8.35 10.76 9l.24-1.37-1-.97 1.38-.2L12 5.2Z"
        fill="#0A1520"
        fillOpacity="0.72"
      />
      {/* Collar & shoulders */}
      <path
        d="M4.6 21c.35-2.65 2.4-4.3 5-4.6L12 18.8l2.4-2.4c2.6.3 4.65 1.95 5 4.6H4.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function UnitIcon({
  type,
  className = 'w-5 h-5',
  style,
}: IconProps & { type: UnitType }) {
  switch (type) {
    case 'submarine':
      return <SubmarineIcon className={className} style={style} />;
    case 'tank':
      return <TankIcon className={className} style={style} />;
    case 'firefighter':
      return <FirefighterIcon className={className} style={style} />;
    case 'army':
      return <ArmyIcon className={className} style={style} />;
  }
}

export function DecoyMaskIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ color: UNIT_COLORS.submarine, ...style }}
      aria-hidden="true"
    >
      <circle cx="9.5" cy="12" r="4.2" />
      <path d="M13.5 8.5c2 .6 3.5 2 3.5 3.5s-1.5 2.9-3.5 3.5" strokeDasharray="2 2" />
      <path d="M16.5 6.8c2.6 1.1 4.2 3 4.2 5.2s-1.6 4.1-4.2 5.2" strokeDasharray="2 2" />
      <circle cx="9.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function getUnitLabel(type: UnitType): string {
  return UNIT_META[type].label;
}

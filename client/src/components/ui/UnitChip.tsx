import type { UnitType } from '@injured-destroyed/shared';
import { UNIT_COLORS, UnitIcon, getUnitLabel } from '../UnitIcons';

export interface UnitChipProps {
  type: UnitType;
  destroyed?: boolean;
  selected?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function UnitChip({
  type,
  destroyed = false,
  selected = false,
  size = 'sm',
  className = '',
}: UnitChipProps) {
  const color = UNIT_COLORS[type];
  const boxSize =
    size === 'xs'
      ? 'w-5 h-5 rounded-[5px]'
      : size === 'sm'
        ? 'w-6 h-6 rounded-md'
        : size === 'lg'
          ? 'w-10 h-10 rounded-lg'
          : 'w-8 h-8 rounded-lg';

  const iconSize =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
        ? 'w-4 h-4'
        : size === 'lg'
          ? 'w-6 h-6'
          : 'w-5 h-5';

  return (
    <span
      title={`${getUnitLabel(type)}${destroyed ? ' (Destroyed)' : ''}`}
      className={`relative inline-flex items-center justify-center shrink-0 border transition-all ${boxSize} ${className}`}
      style={{
        borderColor: selected ? '#3DF2A6' : destroyed ? 'rgba(255,77,94,0.35)' : `${color}66`,
        backgroundColor: destroyed ? 'rgba(255,77,94,0.08)' : `${color}16`,
        boxShadow: selected ? '0 0 12px rgba(61,242,166,0.35)' : undefined,
      }}
    >
      <UnitIcon
        type={type}
        className={`${iconSize} ${destroyed ? 'opacity-35' : ''}`}
        style={{ color }}
      />
      {destroyed && (
        <svg
          viewBox="0 0 16 16"
          className="absolute inset-0 w-full h-full p-0.5 pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5"
            stroke="#FF4D5E"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
}

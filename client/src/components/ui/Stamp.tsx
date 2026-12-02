export interface StampProps {
  text: string;
  tone?: 'amber' | 'red' | 'green' | 'cyan';
  tilt?: 'left' | 'right' | 'none';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Stamp({
  text,
  tone = 'amber',
  tilt = 'left',
  size = 'md',
  className = '',
}: StampProps) {
  const palette =
    tone === 'red'
      ? {
          color: '#FF4D5E',
          border: '#FF4D5E',
          shadow: '0 0 18px rgba(255,77,94,0.32)',
          bg: 'rgba(10, 21, 32, 0.92)',
        }
      : tone === 'green'
        ? {
            color: '#3DF2A6',
            border: '#3DF2A6',
            shadow: '0 0 18px rgba(61,242,166,0.32)',
            bg: 'rgba(10, 21, 32, 0.92)',
          }
        : tone === 'cyan'
          ? {
              color: '#4CC9F0',
              border: '#4CC9F0',
              shadow: '0 0 18px rgba(76,201,240,0.3)',
              bg: 'rgba(10, 21, 32, 0.92)',
            }
          : {
              color: '#FFB547',
              border: '#FFB547',
              shadow: '0 0 18px rgba(255,181,71,0.32)',
              bg: 'rgba(10, 21, 32, 0.92)',
            };

  const rotateClass =
    tilt === 'left' ? '-rotate-3' : tilt === 'right' ? 'rotate-3' : '';

  const sizeClass =
    size === 'sm'
      ? 'px-3 py-1 text-xl rounded-md'
      : size === 'lg'
        ? 'px-5 py-1.5 text-3xl sm:text-4xl rounded-lg'
        : 'px-4 py-1 text-2xl sm:text-[28px] rounded-md';

  return (
    <span
      className={`inline-flex items-center justify-center font-display uppercase tracking-[0.08em] leading-none border-2 select-none ${rotateClass} ${sizeClass} ${className}`}
      style={{
        color: palette.color,
        borderColor: palette.border,
        backgroundColor: palette.bg,
        boxShadow: palette.shadow,
      }}
    >
      {text}
    </span>
  );
}

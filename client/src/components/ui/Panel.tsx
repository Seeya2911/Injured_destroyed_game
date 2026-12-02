import type { HTMLAttributes, ReactNode } from 'react';

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  glow?: 'green' | 'amber' | 'red' | null;
  children: ReactNode;
}

export function Panel({ glow = null, className = '', children, ...rest }: PanelProps) {
  const glowStyle =
    glow === 'green'
      ? 'border-[#3DF2A6] shadow-[0_0_22px_rgba(61,242,166,0.18)]'
      : glow === 'amber'
        ? 'border-[#FFB547] shadow-[0_0_20px_rgba(255,181,71,0.18)]'
        : glow === 'red'
          ? 'border-[#FF4D5E] shadow-[0_0_20px_rgba(255,77,94,0.18)]'
          : 'border-[#25475A]';

  return (
    <div
      className={`bg-[#112230]/95 border rounded-2xl ${glowStyle} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

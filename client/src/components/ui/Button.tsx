import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'gold' | 'red';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const sizeClasses =
    size === 'sm'
      ? 'h-9 px-3.5 text-xs rounded-lg'
      : size === 'lg'
        ? 'h-12 sm:h-[52px] px-6 text-base rounded-[10px]'
        : 'h-11 px-5 text-sm rounded-[10px]';

  let variantClasses = '';
  if (disabled) {
    variantClasses =
      'bg-[#17303F] text-[#7F9BAA] border border-[#25475A] cursor-not-allowed opacity-70 shadow-none';
  } else if (variant === 'primary') {
    variantClasses =
      'bg-[#3DF2A6] text-[#0A1520] border border-[#3DF2A6] shadow-[0_0_24px_rgba(61,242,166,0.35)] hover:brightness-105 active:scale-[0.99] cursor-pointer';
  } else if (variant === 'gold') {
    variantClasses =
      'bg-[#F5C84C] text-[#0A1520] border border-[#F5C84C] shadow-[0_0_24px_rgba(245,200,76,0.35)] hover:brightness-105 active:scale-[0.99] cursor-pointer';
  } else if (variant === 'red') {
    variantClasses =
      'bg-[#FF4D5E] text-[#0A1520] border border-[#FF4D5E] shadow-[0_0_24px_rgba(255,77,94,0.35)] hover:brightness-105 active:scale-[0.99] cursor-pointer';
  } else {
    variantClasses =
      'bg-[#17303F] text-[#E8F1F5] border border-[#25475A] hover:border-[#3DF2A6]/60 hover:bg-[#1b394b] active:scale-[0.99] cursor-pointer';
  }

  return (
    <button
      type={type}
      disabled={disabled}
      className={`font-ui font-bold uppercase tracking-[0.08em] inline-flex items-center justify-center gap-2 transition-all duration-150 select-none ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

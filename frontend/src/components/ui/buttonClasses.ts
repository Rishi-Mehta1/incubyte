import type { ButtonSize, ButtonVariant } from './Button';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover border border-transparent shadow-xs',
  secondary: 'bg-surface-alt text-ink hover:bg-surface-sunken border border-edge-strong',
  outline: 'bg-transparent text-ink hover:bg-surface-alt border border-edge-strong',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-surface-alt hover:text-ink border border-transparent',
  danger: 'bg-danger text-white hover:bg-danger-hover border border-transparent shadow-xs',
};

const DISABLED_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-muted-bg text-muted-ink border border-edge cursor-not-allowed',
  secondary: 'bg-muted-bg text-muted-ink border border-edge cursor-not-allowed',
  outline: 'bg-transparent text-ink-muted border border-edge cursor-not-allowed opacity-70',
  ghost: 'bg-transparent text-ink-muted border border-transparent cursor-not-allowed opacity-70',
  danger: 'bg-muted-bg text-muted-ink border border-edge cursor-not-allowed',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-[var(--radius-sm)]',
  md: 'h-10 px-4 text-sm gap-2 rounded-[var(--radius-sm)]',
  lg: 'h-11 px-5 text-base gap-2 rounded-[var(--radius-sm)]',
};

export function getButtonClassName({
  variant = 'primary',
  size = 'md',
  disabled = false,
  className = '',
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  className?: string;
} = {}): string {
  const visual = disabled ? DISABLED_VARIANT_CLASSES[variant] : VARIANT_CLASSES[variant];
  return `transition-editorial inline-flex items-center justify-center font-semibold tracking-tight whitespace-nowrap select-none active:scale-[0.99] ${SIZE_CLASSES[size]} ${visual} ${className}`;
}

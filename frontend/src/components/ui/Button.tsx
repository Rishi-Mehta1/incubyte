import { Loader2 } from 'lucide-react';
import { type ButtonHTMLAttributes, type MouseEvent, useId } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /**
   * When provided alongside `disabled`, keeps the button keyboard-focusable via
   * `aria-disabled="true"` and reveals the reason tooltip on hover and focus.
   */
  disabledReason?: string;
}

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

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  disabledReason,
  className = '',
  children,
  onClick,
  type = 'button',
  ...props
}: ButtonProps) {
  const tooltipId = useId();
  const isDisabled = disabled || loading;
  const useFocusableDisabled = Boolean(isDisabled && disabledReason);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  const visualClasses = isDisabled ? DISABLED_VARIANT_CLASSES[variant] : VARIANT_CLASSES[variant];

  const buttonNode = (
    <button
      type={type}
      disabled={useFocusableDisabled ? undefined : isDisabled}
      aria-disabled={useFocusableDisabled ? 'true' : undefined}
      aria-busy={loading || undefined}
      aria-describedby={useFocusableDisabled ? tooltipId : props['aria-describedby']}
      onClick={handleClick}
      className={`transition-editorial inline-flex items-center justify-center font-semibold tracking-tight whitespace-nowrap select-none active:scale-[0.99] ${SIZE_CLASSES[size]} ${visualClasses} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );

  if (!useFocusableDisabled || !disabledReason) {
    return buttonNode;
  }

  return (
    <span className="group/tooltip relative inline-flex">
      {buttonNode}
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute right-0 bottom-full z-30 mb-2 w-max max-w-[min(14rem,calc(100vw-2rem))] rounded-[var(--radius-xs)] border border-edge-strong bg-ink px-2.5 py-1.5 text-center text-xs font-medium text-surface opacity-0 shadow-toast transition-opacity duration-150 group-focus-within/tooltip:opacity-100 group-hover/tooltip:opacity-100 sm:right-auto sm:left-1/2 sm:-translate-x-1/2"
      >
        {disabledReason}
      </span>
    </span>
  );
}

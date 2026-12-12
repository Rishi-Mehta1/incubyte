import { Loader2 } from 'lucide-react';
import { type ButtonHTMLAttributes, type MouseEvent, useId } from 'react';
import { getButtonClassName } from './buttonClasses';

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

  const buttonNode = (
    <button
      type={type}
      disabled={useFocusableDisabled ? undefined : isDisabled}
      aria-disabled={useFocusableDisabled ? 'true' : undefined}
      aria-busy={loading || undefined}
      aria-describedby={useFocusableDisabled ? tooltipId : props['aria-describedby']}
      onClick={handleClick}
      className={getButtonClassName({ variant, size, disabled: isDisabled, className })}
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

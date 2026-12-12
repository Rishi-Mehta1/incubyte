import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastProps {
  toast: ToastItem;
  onDismiss?: (id: string) => void;
}

const TONE_STYLES: Record<
  ToastTone,
  { border: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    border: 'border-l-4 border-l-available border-edge',
    iconColor: 'text-available',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-l-4 border-l-danger border-edge',
    iconColor: 'text-danger',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-l-4 border-l-low border-edge',
    iconColor: 'text-low',
    Icon: AlertTriangle,
  },
  info: {
    border: 'border-l-4 border-l-info border-edge',
    iconColor: 'text-info',
    Icon: Info,
  },
};

export function ToastCard({ toast, onDismiss }: ToastProps) {
  const { border, iconColor, Icon } = TONE_STYLES[toast.tone];
  const isAssertive = toast.tone === 'error';

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      className={`flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-sm)] border bg-surface p-3.5 shadow-toast ${border}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{toast.title}</p>
        {toast.description ? (
          <p className="mt-0.5 text-xs text-ink-muted">{toast.description}</p>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label={`Dismiss ${toast.title}`}
          className="transition-editorial -m-1 rounded-[var(--radius-xs)] p-1 text-ink-muted hover:bg-surface-alt hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

const AUTO_DISMISS_MS = 4000;

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timers = toasts
      .filter((t) => t.tone !== 'error')
      .map((t) => window.setTimeout(() => onDismiss(t.id), AUTO_DISMISS_MS));

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [toasts, onDismiss]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastCard toast={toast} onDismiss={onDismiss} />
        </div>
      ))}
    </div>
  );
}

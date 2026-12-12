import type { ReactNode } from 'react';
import type { EventCategory } from '../../types/domain';

export type BadgeTone = 'accent' | 'available' | 'low' | 'danger' | 'info' | 'muted' | 'outline';

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  accent: 'bg-accent-soft text-accent-soft-ink border-transparent',
  available: 'bg-available-bg text-available-ink border-transparent',
  low: 'bg-low-bg text-low-ink border-transparent',
  danger: 'bg-danger-bg text-danger-ink border-transparent',
  info: 'bg-info-bg text-info-ink border-transparent',
  muted: 'bg-muted-bg text-muted-ink border-transparent',
  outline: 'bg-surface-alt text-ink-secondary border-edge-strong',
};

export function Badge({ children, tone = 'outline', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide capitalize ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const CATEGORY_LABELS: Record<EventCategory, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
  other: 'Other',
};

export function CategoryPill({
  category,
  className = '',
}: {
  category: EventCategory;
  className?: string;
}) {
  return (
    <Badge tone="accent" className={className}>
      {CATEGORY_LABELS[category]}
    </Badge>
  );
}

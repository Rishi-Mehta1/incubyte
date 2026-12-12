export interface SeatMeterProps {
  seatsAvailable: number;
  /** Optional reference capacity to scale the visual bar (defaults to 100). */
  referenceCapacity?: number;
  started?: boolean;
  className?: string;
}

const LOW_SEAT_THRESHOLD = 10;

export function SeatMeter({
  seatsAvailable,
  referenceCapacity = 100,
  started = false,
  className = '',
}: SeatMeterProps) {
  const safeSeats = Math.max(0, seatsAvailable);
  const effectiveMax = Math.max(referenceCapacity, safeSeats, 1);
  const ratio = Math.min(1, safeSeats / effectiveMax);
  const pct = safeSeats === 0 ? 0 : Math.max(6, Math.round(ratio * 100));

  let statusLabel: string;
  let barClass: string;
  let labelClass: string;

  if (started) {
    statusLabel = 'Sales closed';
    barClass = 'bg-muted-badge';
    labelClass = 'text-ink-muted';
  } else if (safeSeats === 0) {
    statusLabel = 'Sold out';
    barClass = 'bg-danger';
    labelClass = 'text-danger';
  } else if (safeSeats <= LOW_SEAT_THRESHOLD) {
    statusLabel = `Only ${safeSeats} ${safeSeats === 1 ? 'seat' : 'seats'} left`;
    barClass = 'bg-low';
    labelClass = 'text-low-ink dark:text-low';
  } else {
    statusLabel = `${safeSeats} seats left`;
    barClass = 'bg-available';
    labelClass = 'text-available-ink dark:text-available';
  }

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={`font-semibold ${labelClass}`}>{statusLabel}</span>
        <span className="font-mono text-ink-muted tabular-nums">
          {started ? 'Started' : `${safeSeats} avail`}
        </span>
      </div>
      <div
        role="meter"
        aria-label="Seat availability"
        aria-valuemin={0}
        aria-valuemax={effectiveMax}
        aria-valuenow={started ? 0 : safeSeats}
        aria-valuetext={statusLabel}
        className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken"
      >
        <div
          className={`transition-editorial h-full rounded-full ${barClass}`}
          style={{ width: `${started ? 0 : pct}%` }}
        />
      </div>
    </div>
  );
}

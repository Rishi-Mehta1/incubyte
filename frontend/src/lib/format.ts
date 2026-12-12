const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format integer minor units (USD cents) as $XX.XX. */
export function formatPriceCents(priceCents: number): string {
  return usdFormatter.format(priceCents / 100);
}

/** Format an ISO-8601 UTC timestamp as a concise local date string (e.g., "May 20, 2027"). */
export function formatEventDate(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/** Format an ISO-8601 UTC timestamp as a local time string (e.g., "6:00 PM"). */
export function formatEventTime(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/** Format an ISO-8601 UTC timestamp as local date + time (e.g., "May 20, 2027 · 6:00 PM"). */
export function formatEventDateTime(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return `${formatEventDate(isoUtc)} · ${formatEventTime(isoUtc)}`;
}

/** Return true if the event startTime is at or before the current instant. */
export function isEventStarted(startTimeIso: string, nowMs = Date.now()): boolean {
  const startMs = Date.parse(startTimeIso);
  if (Number.isNaN(startMs)) return false;
  return startMs <= nowMs;
}

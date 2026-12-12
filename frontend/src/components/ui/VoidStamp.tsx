export function VoidStamp({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none rounded-[var(--radius-xs)] border-2 border-danger px-3 py-1 font-mono text-sm font-bold tracking-[0.28em] text-danger uppercase shadow-xs ring-2 ring-danger/25 ring-offset-2 ring-offset-surface -rotate-12 ${className}`}
    >
      VOID
    </div>
  );
}

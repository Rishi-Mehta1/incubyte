import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getServerWakeState, subscribeServerWakeState } from '../../api/serverWakeState';

export function ServerWakeBanner() {
  const [isWakingUp, setIsWakingUp] = useState(() => getServerWakeState().isWakingUp);

  useEffect(() => {
    return subscribeServerWakeState((state) => {
      setIsWakingUp(state.isWakingUp);
    });
  }, []);

  if (!isWakingUp) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-edge-strong bg-accent-soft px-4 py-2.5 text-sm text-accent-soft-ink sm:px-6"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2.5 text-center">
        <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
        <span>
          Waking up the server — the free host sleeps when idle. Thanks for holding on (usually
          takes 15–30 seconds).
        </span>
      </div>
    </div>
  );
}

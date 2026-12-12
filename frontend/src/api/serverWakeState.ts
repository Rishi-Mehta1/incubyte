export interface ServerWakeState {
  isWakingUp: boolean;
  hasAwoken: boolean;
}

type Listener = (state: ServerWakeState) => void;

const DEFAULT_WAKE_DELAY_MS = 3000;

let isWakingUp = false;
let hasAwoken = false;
let activeCount = 0;
let wakeTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

function emit() {
  const snapshot: ServerWakeState = { isWakingUp, hasAwoken };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function getServerWakeState(): ServerWakeState {
  return { isWakingUp, hasAwoken };
}

export function subscribeServerWakeState(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function beginTrackedRequest(
  delayMs = DEFAULT_WAKE_DELAY_MS,
): (markAwake?: boolean) => void {
  activeCount += 1;

  if (!hasAwoken && wakeTimer === null) {
    wakeTimer = setTimeout(() => {
      wakeTimer = null;
      if (activeCount > 0 && !hasAwoken) {
        isWakingUp = true;
        emit();
      }
    }, delayMs);
  }

  let finished = false;
  return (markAwake = true) => {
    if (finished) return;
    finished = true;
    activeCount = Math.max(0, activeCount - 1);

    if (markAwake && !hasAwoken) {
      hasAwoken = true;
    }

    if (activeCount === 0 || hasAwoken) {
      if (wakeTimer !== null) {
        clearTimeout(wakeTimer);
        wakeTimer = null;
      }
      if (isWakingUp) {
        isWakingUp = false;
      }
      emit();
    }
  };
}

export function resetServerWakeState(): void {
  if (wakeTimer !== null) {
    clearTimeout(wakeTimer);
    wakeTimer = null;
  }
  activeCount = 0;
  isWakingUp = false;
  hasAwoken = false;
  emit();
}

type ClockProvider = () => Date;

const defaultClock: ClockProvider = () => new Date();
let currentClock: ClockProvider = defaultClock;

/**
 * Returns the current UTC timestamp via the active clock provider.
 */
export function now(): Date {
  return currentClock();
}

/**
 * Overrides the clock provider for deterministic tests.
 */
export function setClock(provider: Date | ClockProvider): void {
  currentClock = typeof provider === 'function' ? provider : () => new Date(provider.getTime());
}

/**
 * Restores the default system clock.
 */
export function resetClock(): void {
  currentClock = defaultClock;
}

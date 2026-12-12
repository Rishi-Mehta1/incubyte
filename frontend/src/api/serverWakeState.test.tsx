import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServerWakeBanner } from '../components/ui/ServerWakeBanner';
import { createApiClient } from './client';
import { resetServerWakeState } from './serverWakeState';

describe('ServerWakeBanner & slow initial request detection', () => {
  afterEach(() => {
    vi.useRealTimers();
    resetServerWakeState();
  });

  it('shows waking-up banner after 3s on the first slow request and clears once awake', async () => {
    vi.useFakeTimers();

    let resolveFirst!: (res: Response) => void;
    const fetchImpl = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFirst = resolve;
        }),
    );

    const client = createApiClient({
      baseUrl: 'http://localhost:4000',
      fetchImpl: fetchImpl as unknown as typeof fetch,
      trackWakeState: true,
      wakeNoticeDelayMs: 3000,
    });

    render(<ServerWakeBanner />);

    const pending = client.getHealth();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2900);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/Waking up the server/i);

    await act(async () => {
      resolveFirst(
        new Response(JSON.stringify({ status: 'ok', database: 'connected' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
      await pending;
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    // Subsequent slow request should not show waking banner once server is awake
    const pendingSecond = client.getHealth();
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await act(async () => {
      resolveFirst(
        new Response(JSON.stringify({ status: 'ok', database: 'connected' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
      await pendingSecond;
    });
  });
});

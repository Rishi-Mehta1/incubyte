import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppShell } from '../App';
import { AuthProvider } from '../auth/AuthContext';
import { saveStoredAuth } from '../auth/storage';
import { SEED_EVENT_UPCOMING_ID, SEED_USER_ID, makeMockToken, mockDb } from '../mocks/data';
import { server } from '../mocks/server';

function signInSeedUser() {
  saveStoredAuth({
    user: {
      id: SEED_USER_ID,
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER',
    },
    token: makeMockToken(SEED_USER_ID),
  });
}

function renderBookings() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/bookings']}>
        <AppShell />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('MyBookingsPage', () => {
  it('shows Cancel only for confirmed upcoming events and VOID stamp on cancelled passes', async () => {
    signInSeedUser();
    renderBookings();

    expect(screen.getByLabelText('Loading your bookings')).toHaveAttribute('aria-busy', 'true');

    // Confirmed upcoming event -> has Cancel Booking button
    const upcomingPass = (await screen.findByText('Systems Engineering Summit')).closest(
      'article',
    )!;
    expect(within(upcomingPass).getByText('Confirmed')).toBeInTheDocument();
    expect(
      within(upcomingPass).getByRole('button', { name: 'Cancel Booking' }),
    ).toBeInTheDocument();
    expect(within(upcomingPass).queryByText('VOID')).not.toBeInTheDocument();

    // Confirmed started event -> NO Cancel Booking button, shows Event started
    const startedPass = screen.getByText('Metropolitan Finals').closest('article')!;
    expect(within(startedPass).getByText('Confirmed')).toBeInTheDocument();
    expect(within(startedPass).getByText('Event started')).toBeInTheDocument();
    expect(
      within(startedPass).queryByRole('button', { name: 'Cancel Booking' }),
    ).not.toBeInTheDocument();

    // Cancelled event -> VOID stamp, NO Cancel Booking button
    const cancelledPass = screen.getByText('Midnight Brass Quintet').closest('article')!;
    expect(within(cancelledPass).getByText('Cancelled')).toBeInTheDocument();
    expect(within(cancelledPass).getByText('VOID')).toBeInTheDocument();
    expect(
      within(cancelledPass).queryByRole('button', { name: 'Cancel Booking' }),
    ).not.toBeInTheDocument();
  });

  it('filters passes by All, Confirmed, and Cancelled tabs', async () => {
    signInSeedUser();
    const user = userEvent.setup();
    renderBookings();

    await screen.findByText('Systems Engineering Summit');
    expect(screen.getByRole('tab', { name: 'All (3)' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Confirmed (2)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Cancelled (1)' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Cancelled (1)' }));
    expect(screen.getByText('Midnight Brass Quintet')).toBeInTheDocument();
    expect(screen.queryByText('Systems Engineering Summit')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Confirmed (2)' }));
    expect(screen.getByText('Systems Engineering Summit')).toBeInTheDocument();
    expect(screen.queryByText('Midnight Brass Quintet')).not.toBeInTheDocument();
  });

  it('cancels a confirmed upcoming booking, adds VOID stamp, restores seats, and updates counts', async () => {
    signInSeedUser();
    const user = userEvent.setup();
    const seatsBefore = mockDb.events.find((e) => e.id === SEED_EVENT_UPCOMING_ID)!.seatsAvailable;

    renderBookings();

    const upcomingPass = (await screen.findByText('Systems Engineering Summit')).closest(
      'article',
    )!;
    await user.click(within(upcomingPass).getByRole('button', { name: 'Cancel Booking' }));

    await waitFor(() => {
      expect(within(upcomingPass).getByText('Cancelled')).toBeInTheDocument();
      expect(within(upcomingPass).getByText('VOID')).toBeInTheDocument();
    });

    expect(
      within(upcomingPass).queryByRole('button', { name: 'Cancel Booking' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Confirmed (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Cancelled (2)' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Booking cancelled');

    const seatsAfter = mockDb.events.find((e) => e.id === SEED_EVENT_UPCOMING_ID)!.seatsAvailable;
    expect(seatsAfter).toBe(seatsBefore + 2);
  });

  it('displays server 409 error inline if cancellation fails', async () => {
    signInSeedUser();
    server.use(
      http.post(
        '*/api/bookings/:id/cancel',
        () => {
          return HttpResponse.json(
            {
              error: {
                code: 'EVENT_ALREADY_STARTED',
                message: 'Cannot cancel a booking after the event has started.',
              },
            },
            { status: 409 },
          );
        },
        { once: true },
      ),
    );

    const user = userEvent.setup();
    renderBookings();

    const upcomingPass = (await screen.findByText('Systems Engineering Summit')).closest(
      'article',
    )!;
    await user.click(within(upcomingPass).getByRole('button', { name: 'Cancel Booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot cancel a booking after the event has started.',
    );
  });

  it('shows empty state with link to /events and handles load failure with Try Again', async () => {
    signInSeedUser();
    server.use(
      http.get(
        '*/api/bookings/me',
        () =>
          HttpResponse.json(
            { error: { code: 'SERVER_ERROR', message: 'Bookings service offline.' } },
            { status: 500 },
          ),
        { once: true },
      ),
      http.get('*/api/bookings/me', () => HttpResponse.json({ bookings: [] }), { once: true }),
    );

    const user = userEvent.setup();
    renderBookings();

    expect(await screen.findByRole('alert')).toHaveTextContent('Bookings service offline.');
    await user.click(screen.getByRole('button', { name: 'Try Again' }));

    expect(await screen.findByText('No bookings yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse Upcoming Events' })).toHaveAttribute(
      'href',
      '/events',
    );
  });
});

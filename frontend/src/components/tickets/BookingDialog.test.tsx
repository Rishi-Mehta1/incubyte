import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppShell } from '../../App';
import { AuthProvider } from '../../auth/AuthContext';
import { saveStoredAuth } from '../../auth/storage';
import { SEED_USER_ID, makeMockToken } from '../../mocks/data';
import { server } from '../../mocks/server';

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

function renderEventsPage(initialEntry = '/events') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppShell />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Booking flow and disabled Book buttons', () => {
  it('disables Book for sold-out and started events with hover/focus-accessible reason tooltips', async () => {
    signInSeedUser();
    const user = userEvent.setup();
    renderEventsPage('/events?includePast=true');

    const soldOutCard = (await screen.findByText('The Glass Menagerie')).closest('article')!;
    const soldOutBtn = within(soldOutCard).getByRole('button', { name: 'Book' });
    expect(soldOutBtn).toHaveAttribute('aria-disabled', 'true');
    const soldOutTooltipId = soldOutBtn.getAttribute('aria-describedby')!;
    expect(document.getElementById(soldOutTooltipId)).toHaveTextContent(
      'Sold out — no seats remaining for this event.',
    );

    await user.click(soldOutBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const startedCard = screen.getByText('Metropolitan Finals').closest('article')!;
    const startedBtn = within(startedCard).getByRole('button', { name: 'Book' });
    expect(startedBtn).toHaveAttribute('aria-disabled', 'true');
    const startedTooltipId = startedBtn.getAttribute('aria-describedby')!;
    expect(document.getElementById(startedTooltipId)).toHaveTextContent(
      'Booking closed — this event has already started.',
    );
  });

  it('redirects unauthenticated users to /login when clicking Book on an available event', async () => {
    const user = userEvent.setup();
    renderEventsPage();

    const summitCard = (await screen.findByText('Systems Engineering Summit')).closest('article')!;
    await user.click(within(summitCard).getByRole('button', { name: 'Book' }));

    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  });

  it('caps quantity stepper at seats left, calculates live total, and shows the booking pass on success', async () => {
    signInSeedUser();
    const user = userEvent.setup();
    renderEventsPage();

    const concertCard = (await screen.findByText('Midnight Brass Quintet')).closest('article')!;
    expect(within(concertCard).getByText('Only 5 seats left')).toBeInTheDocument();

    await user.click(within(concertCard).getByRole('button', { name: 'Book' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('$75.00');

    const decBtn = within(dialog).getByRole('button', { name: 'Decrease ticket quantity' });
    const incBtn = within(dialog).getByRole('button', { name: 'Increase ticket quantity' });
    const qtyInput = within(dialog).getByRole('spinbutton', { name: 'Ticket quantity' });

    expect(decBtn).toBeDisabled();

    // Step up to the 5-seat cap
    for (let i = 0; i < 4; i++) {
      await user.click(incBtn);
    }
    expect(qtyInput).toHaveValue(5);
    expect(incBtn).toBeDisabled();
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('$375.00');

    // Typing above seatsAvailable clamps to 5; step back to 2
    await user.clear(qtyInput);
    await user.type(qtyInput, '99');
    expect(qtyInput).toHaveValue(5);

    await user.click(decBtn);
    await user.click(decBtn);
    await user.click(decBtn);
    expect(qtyInput).toHaveValue(2);
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('$150.00');

    await user.click(within(dialog).getByRole('button', { name: 'Confirm Booking' }));

    expect(
      await within(dialog).findByRole('heading', { name: 'Booking Confirmed' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('2 Tickets')).toBeInTheDocument();
    expect(within(dialog).getByText('$150.00')).toBeInTheDocument();
    expect(within(dialog).getByText('Confirmed')).toBeInTheDocument();

    // Background card reflects updated seat count (5 - 2 = 3)
    await waitFor(() => {
      expect(within(concertCard).getByText('Only 3 seats left')).toBeInTheDocument();
    });
  });

  it('displays server 409 error inline inside the booking dialog', async () => {
    signInSeedUser();
    server.use(
      http.post(
        '*/api/events/:id/book',
        () => {
          return HttpResponse.json(
            {
              error: {
                code: 'INSUFFICIENT_SEATS',
                message: 'Only 1 seats remaining.',
              },
            },
            { status: 409 },
          );
        },
        { once: true },
      ),
    );

    const user = userEvent.setup();
    renderEventsPage();

    const summitCard = (await screen.findByText('Systems Engineering Summit')).closest('article')!;
    await user.click(within(summitCard).getByRole('button', { name: 'Book' }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm Booking' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Only 1 seats remaining.');
  });
});

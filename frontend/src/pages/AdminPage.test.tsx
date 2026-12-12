import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppShell } from '../App';
import { AuthProvider } from '../auth/AuthContext';
import { saveStoredAuth } from '../auth/storage';
import { SEED_ADMIN_ID, SEED_EVENT_SOLDOUT_ID, makeMockToken, mockDb } from '../mocks/data';

function signInAdmin() {
  saveStoredAuth({
    user: {
      id: SEED_ADMIN_ID,
      name: 'Box Office Admin',
      email: 'admin@boxoffice.local',
      role: 'ADMIN',
    },
    token: makeMockToken(SEED_ADMIN_ID),
  });
}

function renderAdmin() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin']}>
        <AppShell />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('AdminPage', () => {
  it('loads all events including past/started events and disables Add Seats on started events', async () => {
    signInAdmin();
    renderAdmin();

    expect(await screen.findByText('Systems Engineering Summit')).toBeInTheDocument();
    const startedCard = screen.getByText('Metropolitan Finals').closest('article')!;
    expect(within(startedCard).getByText('Started')).toBeInTheDocument();
    const addSeatsBtn = within(startedCard).getByRole('button', { name: 'Add Seats' });
    expect(addSeatsBtn).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('The Glass Menagerie')).toBeInTheDocument();
  });

  it('validates create form, shows duplicate code error inline, and creates new event', async () => {
    signInAdmin();
    const user = userEvent.setup();
    renderAdmin();

    await screen.findByText('Systems Engineering Summit');
    await user.click(screen.getByRole('button', { name: 'Create Event' }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Create Event' }));
    expect(within(dialog).getByText('Event code is required.')).toBeInTheDocument();
    expect(within(dialog).getByText('Event name is required.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Event Code/i), 'CONF-2027-01');
    await user.type(within(dialog).getByLabelText(/Event Name/i), 'Acoustic Night');
    await user.type(within(dialog).getByLabelText(/Venue/i), 'Velvet Room');
    await user.type(within(dialog).getByLabelText(/Start Date & Time/i), '2027-09-15T19:30');
    await user.type(within(dialog).getByLabelText(/Price/i), '59.50');
    await user.type(within(dialog).getByLabelText(/Seats Available/i), '80');

    await user.click(within(dialog).getByRole('button', { name: 'Create Event' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'An event with code "CONF-2027-01" already exists.',
    );

    const codeInput = within(dialog).getByLabelText(/Event Code/i);
    await user.clear(codeInput);
    await user.type(codeInput, 'ACOUSTIC-2027');
    await user.click(within(dialog).getByRole('button', { name: 'Create Event' }));

    expect(await screen.findByText('Acoustic Night')).toBeInTheDocument();
    expect(screen.getByText('$59.50')).toBeInTheDocument();
    expect(mockDb.events.find((e) => e.eventCode === 'ACOUSTIC-2027')?.priceCents).toBe(5950);
  });

  it('edits an existing event and adds seats', async () => {
    signInAdmin();
    const user = userEvent.setup();
    renderAdmin();

    const soldOutCard = (await screen.findByText('The Glass Menagerie')).closest('article')!;
    expect(within(soldOutCard).getByText('Sold Out')).toBeInTheDocument();

    await user.click(within(soldOutCard).getByRole('button', { name: 'Add Seats' }));
    const seatsDialog = await screen.findByRole('dialog');
    const seatsInput = within(seatsDialog).getByLabelText(/Seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '40');
    await user.click(within(seatsDialog).getByRole('button', { name: 'Add Seats' }));

    await waitFor(() => {
      expect(within(soldOutCard).queryByText('Sold Out')).not.toBeInTheDocument();
    });
    expect(mockDb.events.find((e) => e.id === SEED_EVENT_SOLDOUT_ID)?.seatsAvailable).toBe(40);

    await user.click(within(soldOutCard).getByRole('button', { name: 'Edit' }));
    const editDialog = await screen.findByRole('dialog');
    const venueInput = within(editDialog).getByLabelText(/Venue/i);
    await user.clear(venueInput);
    await user.type(venueInput, 'Lyric Main Stage');
    await user.click(within(editDialog).getByRole('button', { name: 'Save Changes' }));

    expect(await within(soldOutCard).findByText('Lyric Main Stage')).toBeInTheDocument();
  });

  it('shows 409 error inline when deleting an event with bookings, and deletes unbooked events', async () => {
    signInAdmin();
    const user = userEvent.setup();
    renderAdmin();

    // Event with bookings -> 409 inline error
    const bookedCard = (await screen.findByText('Systems Engineering Summit')).closest('article')!;
    await user.click(within(bookedCard).getByRole('button', { name: 'Delete' }));
    const deleteBookedDialog = await screen.findByRole('dialog');
    await user.click(within(deleteBookedDialog).getByRole('button', { name: 'Confirm Delete' }));

    expect(await within(deleteBookedDialog).findByRole('alert')).toHaveTextContent(
      'Cannot delete an event that has existing bookings.',
    );
    await user.click(within(deleteBookedDialog).getByRole('button', { name: 'Cancel' }));

    // Event with zero bookings -> 204 deleted
    const unbookedCard = screen.getByText('The Glass Menagerie').closest('article')!;
    await user.click(within(unbookedCard).getByRole('button', { name: 'Delete' }));
    const deleteUnbookedDialog = await screen.findByRole('dialog');
    await user.click(within(deleteUnbookedDialog).getByRole('button', { name: 'Confirm Delete' }));

    await waitFor(() => {
      expect(screen.queryByText('The Glass Menagerie')).not.toBeInTheDocument();
    });
  });
});

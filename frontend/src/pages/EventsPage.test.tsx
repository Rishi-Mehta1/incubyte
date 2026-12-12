import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppShell } from '../App';
import { AuthProvider } from '../auth/AuthContext';
import { server } from '../mocks/server';
import { dollarsStringToCents, localDateToUtcIso } from './eventsQuery';

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="location-search">{loc.search}</div>;
}

function renderEvents(initialEntry = '/events') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppShell />
        <LocationProbe />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('eventsQuery helpers', () => {
  it('converts decimal dollars to integer minor units and local date strings to UTC ISO bounds', () => {
    expect(dollarsStringToCents('45')).toBe(4500);
    expect(dollarsStringToCents('12.34')).toBe(1234);
    expect(dollarsStringToCents('')).toBeUndefined();
    expect(Number.isNaN(dollarsStringToCents('-5'))).toBe(true);

    const start = localDateToUtcIso('2027-05-20', 'start');
    const end = localDateToUtcIso('2027-05-20', 'end');
    expect(start).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(end).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(Date.parse(start!)).toBeLessThan(Date.parse(end!));
  });
});

describe('EventsPage', () => {
  it('shows loading state and renders upcoming events as ticket stubs without past events by default', async () => {
    renderEvents();

    expect(screen.getByLabelText('Loading upcoming events')).toHaveAttribute('aria-busy', 'true');

    expect(await screen.findByText('Systems Engineering Summit')).toBeInTheDocument();
    expect(screen.getByText('Midnight Brass Quintet')).toBeInTheDocument();
    expect(screen.getByText('The Glass Menagerie')).toBeInTheDocument();
    expect(screen.queryByText('Metropolitan Finals')).not.toBeInTheDocument();
  });

  it('hydrates filters from URL search params and updates URL on filter changes', async () => {
    const user = userEvent.setup();
    renderEvents('/events?category=concert&minPrice=50');

    expect(await screen.findByText('Midnight Brass Quintet')).toBeInTheDocument();
    expect(screen.queryByText('Systems Engineering Summit')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('');
      expect(screen.getByText('Systems Engineering Summit')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Venue'), 'Harbor');
    await user.click(screen.getByLabelText('Include past'));

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('venue=Harbor');
      expect(screen.getByTestId('location-search')).toHaveTextContent('includePast=true');
      expect(screen.getByText('Metropolitan Finals')).toBeInTheDocument();
    });
  });

  it('shows an empty state when no events match and clears filters via action button', async () => {
    const user = userEvent.setup();
    renderEvents('/events?name=NonexistentFestival');

    expect(await screen.findByText('No events match your filters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear All Filters' }));

    expect(await screen.findByText('Systems Engineering Summit')).toBeInTheDocument();
  });

  it('shows an error state on API failure and recovers when clicking Try Again', async () => {
    server.use(
      http.get(
        '*/api/events',
        () => {
          return HttpResponse.json(
            { error: { code: 'INTERNAL_ERROR', message: 'Database temporarily unavailable.' } },
            { status: 500 },
          );
        },
        { once: true },
      ),
    );

    const user = userEvent.setup();
    renderEvents();

    expect(await screen.findByRole('alert')).toHaveTextContent('Database temporarily unavailable.');
    await user.click(screen.getByRole('button', { name: 'Try Again' }));

    expect(await screen.findByText('Systems Engineering Summit')).toBeInTheDocument();
  });
});

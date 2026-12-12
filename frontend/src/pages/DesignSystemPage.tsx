import { Moon, Search, Sun, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BookingPass } from '../components/tickets/BookingPass';
import { EventTicketStub } from '../components/tickets/EventTicketStub';
import { Badge, CategoryPill } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { SeatMeter } from '../components/ui/SeatMeter';
import { ToastCard, type ToastItem, type ToastTone, ToastViewport } from '../components/ui/Toast';
import { VoidStamp } from '../components/ui/VoidStamp';
import type { Booking, Event } from '../types/domain';

const FIXED_NOW_MS = Date.parse('2027-05-15T12:00:00.000Z');

const SAMPLE_EVENTS: { label: string; event: Event }[] = [
  {
    label: 'Normal State (Available)',
    event: {
      id: '11111111-1111-4111-8111-111111111111',
      eventCode: 'CONF-2027-01',
      name: 'Systems Engineering Summit',
      venue: 'Grand Hall, San Francisco',
      category: 'conference',
      startTime: '2027-05-20T18:00:00.000Z',
      priceCents: 4500,
      seatsAvailable: 68,
      createdAt: '2027-01-10T10:00:00.000Z',
      updatedAt: '2027-01-10T10:00:00.000Z',
    },
  },
  {
    label: 'Normal State (Low Seats)',
    event: {
      id: '22222222-2222-4222-8222-222222222222',
      eventCode: 'JAZZ-2027-08',
      name: 'Midnight Brass Quintet: Live at the Conservatory',
      venue: 'Civic Conservatory Auditorium',
      category: 'concert',
      startTime: '2027-06-02T20:30:00.000Z',
      priceCents: 7500,
      seatsAvailable: 5,
      createdAt: '2027-01-11T10:00:00.000Z',
      updatedAt: '2027-01-11T10:00:00.000Z',
    },
  },
  {
    label: 'Sold-Out State',
    event: {
      id: '33333333-3333-4333-8333-333333333333',
      eventCode: 'THTR-2027-04',
      name: 'The Glass Menagerie — Opening Night',
      venue: 'Lyric Rep Theatre',
      category: 'theatre',
      startTime: '2027-06-14T19:30:00.000Z',
      priceCents: 6200,
      seatsAvailable: 0,
      createdAt: '2027-01-12T10:00:00.000Z',
      updatedAt: '2027-01-12T10:00:00.000Z',
    },
  },
  {
    label: 'Started State (Past Start Time)',
    event: {
      id: '44444444-4444-4444-8444-444444444444',
      eventCode: 'SPRT-2027-02',
      name: 'Metropolitan Championship Finals',
      venue: 'Harbor Arena',
      category: 'sports',
      startTime: '2027-05-10T17:00:00.000Z',
      priceCents: 12000,
      seatsAvailable: 18,
      createdAt: '2027-01-05T10:00:00.000Z',
      updatedAt: '2027-01-05T10:00:00.000Z',
    },
  },
];

const SAMPLE_BOOKINGS: { label: string; booking: Booking }[] = [
  {
    label: 'Confirmed Booking Pass',
    booking: {
      id: 'a91f4c20-0000-4000-8000-000000000001',
      userId: 'u1111111-1111-4111-8111-111111111111',
      eventId: '11111111-1111-4111-8111-111111111111',
      tickets: 2,
      totalPriceCents: 9000,
      status: 'confirmed',
      bookedAt: '2027-05-01T14:20:00.000Z',
      cancelledAt: null,
      event: {
        id: '11111111-1111-4111-8111-111111111111',
        eventCode: 'CONF-2027-01',
        name: 'Systems Engineering Summit',
        venue: 'Grand Hall, San Francisco',
        category: 'conference',
        startTime: '2027-05-20T18:00:00.000Z',
        priceCents: 4500,
      },
    },
  },
  {
    label: 'Cancelled Booking Pass (with VOID Stamp)',
    booking: {
      id: 'b82e9d10-0000-4000-8000-000000000002',
      userId: 'u1111111-1111-4111-8111-111111111111',
      eventId: '22222222-2222-4222-8222-222222222222',
      tickets: 3,
      totalPriceCents: 22500,
      status: 'cancelled',
      bookedAt: '2027-04-28T09:15:00.000Z',
      cancelledAt: '2027-05-02T16:45:00.000Z',
      event: {
        id: '22222222-2222-4222-8222-222222222222',
        eventCode: 'JAZZ-2027-08',
        name: 'Midnight Brass Quintet: Live at the Conservatory',
        venue: 'Civic Conservatory Auditorium',
        category: 'concert',
        startTime: '2027-06-02T20:30:00.000Z',
        priceCents: 7500,
      },
    },
  },
];

const COLOR_SWATCHES = [
  { name: 'Canvas', token: '--bg-canvas', bgClass: 'bg-canvas', hex: '#FAF7F2 / #141210' },
  { name: 'Surface', token: '--bg-surface', bgClass: 'bg-surface', hex: '#FFFFFF / #1E1B18' },
  {
    name: 'Surface Alt',
    token: '--bg-surface-alt',
    bgClass: 'bg-surface-alt',
    hex: '#F3EFE6 / #28231E',
  },
  { name: 'Primary Ink', token: '--ink-primary', bgClass: 'bg-ink', hex: '#1C1917 / #F5F2EC' },
  { name: 'Muted Ink', token: '--ink-muted', bgClass: 'bg-ink-muted', hex: '#57534E / #A8A095' },
  {
    name: 'Accent Brass',
    token: '--accent-primary',
    bgClass: 'bg-accent',
    hex: '#B45309 / #F59E0B',
  },
  {
    name: 'Available',
    token: '--status-available',
    bgClass: 'bg-available',
    hex: '#15803D / #4ADE80',
  },
  { name: 'Low Stock', token: '--status-low', bgClass: 'bg-low', hex: '#B45309 / #FBBF24' },
  {
    name: 'Danger / VOID',
    token: '--status-danger',
    bgClass: 'bg-danger',
    hex: '#B91C1C / #F87171',
  },
];

const STATIC_TOASTS: ToastItem[] = [
  {
    id: 'static-success',
    tone: 'success',
    title: 'Booking confirmed',
    description: '2 tickets reserved for Systems Engineering Summit ($90.00).',
  },
  {
    id: 'static-error',
    tone: 'error',
    title: 'Could not complete booking',
    description: 'Insufficient seats remaining for this event.',
  },
  {
    id: 'static-warning',
    tone: 'warning',
    title: 'Low seat availability',
    description: 'Only 5 seats remain for Midnight Brass Quintet.',
  },
  {
    id: 'static-info',
    tone: 'info',
    title: 'Times shown in local timezone',
    description: 'All API timestamps are stored in UTC and converted locally.',
  },
];

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="border-b border-edge pb-3">
      <p className="font-mono text-xs font-semibold tracking-wider text-accent uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">{title}</h2>
      <p className="mt-1 text-sm text-ink-muted">{description}</p>
    </div>
  );
}

export function DesignSystemPage() {
  const [darkMode, setDarkMode] = useState(false);
  const [liveToasts, setLiveToasts] = useState<ToastItem[]>([]);
  const [sampleInput, setSampleInput] = useState('Grand Hall');
  const [sampleCategory, setSampleCategory] = useState('concert');

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    return () => {
      root.classList.remove('dark');
    };
  }, [darkMode]);

  const spawnToast = (tone: ToastTone) => {
    const templates: Record<ToastTone, Omit<ToastItem, 'id'>> = {
      success: {
        tone: 'success',
        title: 'Tickets reserved',
        description: 'Pass #A91F4C20 added to My Bookings.',
      },
      error: {
        tone: 'error',
        title: 'Booking failed (409)',
        description: 'Event has already started or seats are exhausted.',
      },
      warning: {
        tone: 'warning',
        title: 'Selling fast',
        description: 'Only 5 seats left at Civic Conservatory.',
      },
      info: {
        tone: 'info',
        title: 'Search synced to URL',
        description: 'Filters remain shareable across page reloads.',
      },
    };
    const id = `${tone}-${Date.now()}`;
    setLiveToasts((prev) => [...prev, { id, ...templates[tone] }]);
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Page Hero + Theme Switcher */}
      <section className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-edge bg-surface p-6 shadow-stub sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-accent uppercase">
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>Stage 1 · Editorial Box-Office Design System</span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Design Tokens &amp; Component Specimens
          </h1>
          <p className="max-w-2xl text-sm text-ink-muted">
            Warm archival paper in light mode, velvet marquee in dark mode. Calibrated for WCAG AA
            contrast, keyboard accessibility, 360px+ responsiveness, and{' '}
            <code className="font-mono text-xs text-ink">prefers-reduced-motion</code>.
          </p>
        </div>

        <Button
          variant="secondary"
          size="md"
          onClick={() => setDarkMode((prev) => !prev)}
          aria-pressed={darkMode}
        >
          <span className="inline-flex items-center gap-2">
            {darkMode ? (
              <>
                <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Switch to Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Switch to Dark</span>
              </>
            )}
          </span>
        </Button>
      </section>

      {/* 1. Color Tokens */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="01 · Palette"
          title="Semantic Color Tokens"
          description="CSS custom properties mapped into Tailwind v4 @theme tokens for seamless light and dark switching."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COLOR_SWATCHES.map((swatch) => (
            <div
              key={swatch.token}
              className="flex items-center gap-3.5 rounded-[var(--radius-md)] border border-edge bg-surface p-3.5"
            >
              <div
                className={`h-11 w-11 shrink-0 rounded-[var(--radius-sm)] border border-edge-strong ${swatch.bgClass}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{swatch.name}</p>
                <p className="truncate font-mono text-xs text-ink-muted">{swatch.token}</p>
                <p className="font-mono text-[11px] text-ink-secondary">{swatch.hex}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Typography Pairing */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="02 · Typography"
          title="Editorial Serif, UI Sans &amp; Tabular Ticket Mono"
          description="Fraunces for headline playbill character, Plus Jakarta Sans for clean forms and labels, JetBrains Mono for codes, seats, and USD cents."
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <p className="font-mono text-xs text-accent uppercase">font-display · Fraunces</p>
            <p className="mt-3 font-display text-3xl leading-tight font-semibold text-ink">
              An Evening at the Box Office
            </p>
            <p className="mt-2 text-xs text-ink-muted">Used for page titles and event headlines.</p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <p className="font-mono text-xs text-accent uppercase">font-sans · Plus Jakarta Sans</p>
            <p className="mt-3 font-sans text-base leading-relaxed text-ink">
              Browse upcoming concerts, conferences, and theatre performances with live seat
              availability and instant booking confirmation.
            </p>
            <p className="mt-2 text-xs text-ink-muted">
              Used for body copy, navigation, and forms.
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <p className="font-mono text-xs text-accent uppercase">font-mono · JetBrains Mono</p>
            <div className="mt-3 space-y-1.5 font-mono text-sm text-ink tabular-nums">
              <p>CODE: CONF-2027-01</p>
              <p>PRICE: $45.00 (4500 cents)</p>
              <p>PASS: #A91F4C20 · 2 TICKETS</p>
            </div>
            <p className="mt-2 text-xs text-ink-muted">Tabular numerals prevent layout shift.</p>
          </div>
        </div>
      </section>

      {/* 3. Spacing, Radii, Shadows & Motion */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="03 · Foundations"
          title="Spacing, Radii, Shadows &amp; Motion"
          description="Consistent 4px spatial rhythm, ticket-card elevation, and reduced-motion-safe transitions."
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <h3 className="text-sm font-semibold text-ink">Spacing Scale</h3>
            <div className="space-y-2">
              {[
                { label: 'space-2 (8px)', width: 'w-2' },
                { label: 'space-4 (16px)', width: 'w-4' },
                { label: 'space-6 (24px)', width: 'w-6' },
                { label: 'space-8 (32px)', width: 'w-8' },
                { label: 'space-12 (48px)', width: 'w-12' },
                { label: 'space-16 (64px)', width: 'w-16' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <span className="w-32 font-mono text-xs text-ink-muted">{item.label}</span>
                  <span className={`h-3 rounded-xs bg-accent ${item.width}`} />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <h3 className="text-sm font-semibold text-ink">Radii, Shadows &amp; Motion</h3>
            <div className="flex flex-wrap gap-3">
              <div className="rounded-[var(--radius-xs)] border border-edge-strong bg-surface-alt px-3 py-2 font-mono text-xs">
                xs (4px)
              </div>
              <div className="rounded-[var(--radius-sm)] border border-edge-strong bg-surface-alt px-3 py-2 font-mono text-xs">
                sm (8px)
              </div>
              <div className="rounded-[var(--radius-md)] border border-edge-strong bg-surface-alt px-3 py-2 font-mono text-xs shadow-stub">
                md (12px) + stub shadow
              </div>
              <div className="rounded-[var(--radius-lg)] border border-edge-strong bg-surface-alt px-3 py-2 font-mono text-xs shadow-stub-hover">
                lg (16px) + hover shadow
              </div>
              <div className="rounded-full border border-edge-strong bg-surface-alt px-3 py-2 font-mono text-xs">
                pill (9999px)
              </div>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-dashed border-edge-strong bg-surface-alt p-3 text-xs text-ink-secondary">
              Motion tokens: <code className="font-mono">--duration-fast: 150ms</code>,{' '}
              <code className="font-mono">--duration-normal: 220ms</code>,{' '}
              <code className="font-mono">--ease-editorial</code>. Automatically collapses to{' '}
              <code className="font-mono">0ms</code> under{' '}
              <code className="font-mono">prefers-reduced-motion: reduce</code>.
            </div>
          </div>
        </div>
      </section>

      {/* 4. Event Ticket Stubs */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="04 · Ticket Stubs"
          title="Event Ticket Stub States"
          description="Normal, low-stock, sold-out, and started states. Hover or tab onto disabled Book buttons to inspect the accessible reason tooltip."
        />
        <div className="space-y-6">
          {SAMPLE_EVENTS.map(({ label, event }) => (
            <div key={event.id} className="space-y-2">
              <p className="font-mono text-xs font-medium text-ink-muted">{label}</p>
              <EventTicketStub
                event={event}
                nowMs={FIXED_NOW_MS}
                onBook={(ev) =>
                  setLiveToasts((prev) => [
                    ...prev,
                    {
                      id: `book-${Date.now()}`,
                      tone: 'info',
                      title: `Selected ${ev.name}`,
                      description: 'In S5, clicking Book opens the quantity modal.',
                    },
                  ])
                }
              />
            </div>
          ))}
        </div>
      </section>

      {/* 5. Seat Meters & Category Pills */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="05 · Availability &amp; Taxonomy"
          title="Seat Meter &amp; Category Pills"
          description="Accessible role='meter' bars for every capacity tier alongside the 5 OpenAPI event categories."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-4 rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <SeatMeter seatsAvailable={68} />
            <SeatMeter seatsAvailable={5} />
            <SeatMeter seatsAvailable={0} />
            <SeatMeter seatsAvailable={18} started />
          </div>
          <div className="flex flex-col justify-between gap-4 rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                Event Categories
              </p>
              <div className="flex flex-wrap gap-2">
                <CategoryPill category="concert" />
                <CategoryPill category="conference" />
                <CategoryPill category="sports" />
                <CategoryPill category="theatre" />
                <CategoryPill category="other" />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                Status Badges &amp; Stamp
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone="available">Confirmed</Badge>
                <Badge tone="low">Selling Fast</Badge>
                <Badge tone="danger">Sold Out</Badge>
                <Badge tone="muted">Started</Badge>
                <div className="px-3 py-1">
                  <VoidStamp />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Booking Passes & VOID Stamp */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="06 · My Bookings"
          title="Booking Pass &amp; VOID Stamp"
          description="Confirmed passes expose Cancel Booking before start time; cancelled passes carry the diagonal VOID stamp."
        />
        <div className="space-y-5">
          {SAMPLE_BOOKINGS.map(({ label, booking }) => (
            <div key={booking.id} className="space-y-2">
              <p className="font-mono text-xs font-medium text-ink-muted">{label}</p>
              <BookingPass
                booking={booking}
                nowMs={FIXED_NOW_MS}
                onCancel={() => spawnToast('warning')}
              />
            </div>
          ))}
        </div>
      </section>

      {/* 7. Buttons & Inputs */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="07 · Form Controls"
          title="Buttons &amp; Inputs"
          description="Keyboard-focusable controls with inline validation errors and accessible disabled reasons."
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-[var(--radius-md)] border border-edge bg-surface p-5">
            <h3 className="text-sm font-semibold text-ink">Button Variants &amp; States</h3>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary">Primary Book</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Delete Event</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button loading>Submitting</Button>
              <Button
                disabled
                disabledReason="Keyboard focus or hover reveals why this action is unavailable."
              >
                Disabled w/ Reason
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-[var(--radius-md)] border border-edge bg-surface p-5 sm:grid-cols-2">
            <Input
              label="Search venue"
              value={sampleInput}
              onChange={(e) => setSampleInput(e.target.value)}
              leadingIcon={<Search className="h-4 w-4" />}
              helperText="Matches partial venue names."
            />
            <Select
              label="Category"
              value={sampleCategory}
              onChange={(e) => setSampleCategory(e.target.value)}
              options={[
                { value: 'concert', label: 'Concert' },
                { value: 'conference', label: 'Conference' },
                { value: 'sports', label: 'Sports' },
                { value: 'theatre', label: 'Theatre' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <Input
              label="Event Code"
              defaultValue="CONF-2027-01"
              error="Event code CONF-2027-01 already exists."
              required
            />
            <Input
              label="Disabled Field"
              defaultValue="USER"
              disabled
              helperText="Read-only role"
            />
          </div>
        </div>
      </section>

      {/* 8. Toasts */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="08 · Feedback"
          title="Toasts &amp; Live Alerts"
          description="Static specimen of all 4 tones plus interactive triggers to preview the floating toast viewport."
        />
        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" size="sm" onClick={() => spawnToast('success')}>
            Trigger Success Toast
          </Button>
          <Button variant="danger" size="sm" onClick={() => spawnToast('error')}>
            Trigger Error Toast
          </Button>
          <Button variant="secondary" size="sm" onClick={() => spawnToast('warning')}>
            Trigger Warning Toast
          </Button>
          <Button variant="outline" size="sm" onClick={() => spawnToast('info')}>
            Trigger Info Toast
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {STATIC_TOASTS.map((toast) => (
            <ToastCard key={toast.id} toast={toast} />
          ))}
        </div>
      </section>

      <ToastViewport
        toasts={liveToasts}
        onDismiss={(id) => setLiveToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

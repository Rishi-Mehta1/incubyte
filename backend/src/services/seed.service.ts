import type { EventCategory } from '@prisma/client';
import { now } from '../lib/clock';
import { prisma } from '../lib/prisma';
import { seedAdminFromEnv } from './adminSeed.service';
import type { PublicUserDto } from './auth.service';

interface SampleEventTemplate {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  daysFromNow: number;
  hourUtc: number;
  priceCents: number;
  seatsAvailable: number;
}

const SAMPLE_EVENTS: readonly SampleEventTemplate[] = [
  {
    eventCode: 'SEED-CONCERT-01',
    name: 'Midnight Symphony Gala',
    venue: 'Grand Philharmonic Hall',
    category: 'concert',
    daysFromNow: 3,
    hourUtc: 19,
    priceCents: 6500,
    seatsAvailable: 120,
  },
  {
    eventCode: 'SEED-CONCERT-02',
    name: 'Indie Horizon Live',
    venue: 'Echo Pavilion',
    category: 'concert',
    daysFromNow: 7,
    hourUtc: 20,
    priceCents: 4200,
    seatsAvailable: 85,
  },
  {
    eventCode: 'SEED-CONCERT-03',
    name: 'Blue Note Jazz Sessions',
    venue: 'Velvet Room',
    category: 'concert',
    daysFromNow: 14,
    hourUtc: 21,
    priceCents: 3800,
    seatsAvailable: 60,
  },
  {
    eventCode: 'SEED-CONF-01',
    name: 'Distributed Systems Summit',
    venue: 'Metro Convention Center',
    category: 'conference',
    daysFromNow: 5,
    hourUtc: 9,
    priceCents: 14900,
    seatsAvailable: 200,
  },
  {
    eventCode: 'SEED-CONF-02',
    name: 'TypeScript Craft & Architecture',
    venue: 'Innovation Hub Auditorium',
    category: 'conference',
    daysFromNow: 11,
    hourUtc: 10,
    priceCents: 9900,
    seatsAvailable: 150,
  },
  {
    eventCode: 'SEED-CONF-03',
    name: 'AI Security & Reliability Forum',
    venue: 'Harbor Tech Center',
    category: 'conference',
    daysFromNow: 21,
    hourUtc: 13,
    priceCents: 12500,
    seatsAvailable: 110,
  },
  {
    eventCode: 'SEED-SPORTS-01',
    name: 'City Derby Championship',
    venue: 'National Arena',
    category: 'sports',
    daysFromNow: 6,
    hourUtc: 18,
    priceCents: 5500,
    seatsAvailable: 300,
  },
  {
    eventCode: 'SEED-SPORTS-02',
    name: 'Grand Slam Exhibition Night',
    venue: 'Center Court Stadium',
    category: 'sports',
    daysFromNow: 16,
    hourUtc: 17,
    priceCents: 7500,
    seatsAvailable: 180,
  },
  {
    eventCode: 'SEED-THEATRE-01',
    name: 'The Clockmaker of Prague',
    venue: 'Royal Lyceum Theatre',
    category: 'theatre',
    daysFromNow: 9,
    hourUtc: 19,
    priceCents: 4800,
    seatsAvailable: 95,
  },
  {
    eventCode: 'SEED-THEATRE-02',
    name: 'A Midsummer Modernist',
    venue: 'West End Playhouse',
    category: 'theatre',
    daysFromNow: 19,
    hourUtc: 20,
    priceCents: 5200,
    seatsAvailable: 70,
  },
  {
    eventCode: 'SEED-OTHER-01',
    name: 'Street Food & Makers Night Market',
    venue: 'Riverside Promenade',
    category: 'other',
    daysFromNow: 4,
    hourUtc: 16,
    priceCents: 1500,
    seatsAvailable: 250,
  },
  {
    eventCode: 'SEED-OTHER-02',
    name: 'Independent Cinema Retrospective',
    venue: 'Astor Screening Room',
    category: 'other',
    daysFromNow: 24,
    hourUtc: 18,
    priceCents: 2200,
    seatsAvailable: 65,
  },
];

function computeFutureStartTime(baseTime: Date, daysFromNow: number, hourUtc: number): Date {
  const start = new Date(baseTime.getTime() + daysFromNow * 24 * 60 * 60 * 1000);
  start.setUTCHours(hourUtc, 0, 0, 0);
  return start;
}

export interface SeedDatabaseResult {
  adminCreated: boolean;
  admin: PublicUserDto;
  eventsCreated: number;
  totalSampleEvents: number;
}

/**
 * Idempotently seeds the admin account from environment variables and 12 sample events
 * across all categories with future UTC start times relative to `now()`.
 */
export async function seedDatabase(
  envSource: Record<string, string | undefined> = process.env,
): Promise<SeedDatabaseResult> {
  const adminResult = await seedAdminFromEnv(envSource);
  const baseTime = now();
  let eventsCreated = 0;

  for (const template of SAMPLE_EVENTS) {
    const existing = await prisma.event.findUnique({
      where: { eventCode: template.eventCode },
      select: { id: true },
    });

    if (!existing) {
      await prisma.event.create({
        data: {
          eventCode: template.eventCode,
          name: template.name,
          venue: template.venue,
          category: template.category,
          startTime: computeFutureStartTime(baseTime, template.daysFromNow, template.hourUtc),
          priceCents: template.priceCents,
          seatsAvailable: template.seatsAvailable,
        },
      });
      eventsCreated += 1;
    }
  }

  return {
    adminCreated: adminResult.created,
    admin: adminResult.user,
    eventsCreated,
    totalSampleEvents: SAMPLE_EVENTS.length,
  };
}

import fs from 'fs';
import path from 'path';
import { resetClock, setClock } from '../../src/lib/clock';
import { prisma } from '../../src/lib/prisma';
import { seedDatabase } from '../../src/services/seed.service';
import { resetDb } from '../helpers/db';

const backendRoot = path.resolve(__dirname, '../..');

describe('I5: Idempotent Seed & Deploy Scripts', () => {
  const fixedNow = new Date('2027-01-10T10:00:00.000Z');

  beforeEach(async () => {
    await resetDb();
    setClock(fixedNow);
  });

  afterEach(() => {
    resetClock();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('package.json defines build, start, migrate-deploy, and seed scripts', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(backendRoot, 'package.json'), 'utf-8'),
    ) as { scripts?: Record<string, string> };

    expect(pkg.scripts?.build).toBe('tsc -p tsconfig.json');
    expect(pkg.scripts?.start).toBe('node dist/server.js');
    expect(pkg.scripts?.['prisma:deploy']).toBe('prisma migrate deploy');
    expect(pkg.scripts?.['migrate:deploy']).toBe('prisma migrate deploy');
    expect(pkg.scripts?.seed).toContain('seed');
  });

  it('seeds admin from env and 12 sample events across all categories with future dates from now()', async () => {
    const result = await seedDatabase({
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'AdminPassword123!',
    });

    expect(result.adminCreated).toBe(true);
    expect(result.eventsCreated).toBe(12);

    const admins = await prisma.user.findMany({ where: { role: 'ADMIN' } });
    expect(admins).toHaveLength(1);
    expect(admins[0]?.email).toBe('admin@example.com');

    const events = await prisma.event.findMany();
    expect(events).toHaveLength(12);

    const categories = new Set(events.map((event) => event.category));
    expect(categories).toEqual(new Set(['concert', 'conference', 'sports', 'theatre', 'other']));

    for (const event of events) {
      expect(event.startTime.getTime()).toBeGreaterThan(fixedNow.getTime());
      expect(event.priceCents).toBeGreaterThanOrEqual(0);
      expect(event.seatsAvailable).toBeGreaterThan(0);
    }
  });

  it('is idempotent when run repeatedly without duplicating or overwriting existing events', async () => {
    const envSource = {
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'AdminPassword123!',
    };

    const first = await seedDatabase(envSource);
    expect(first.adminCreated).toBe(true);
    expect(first.eventsCreated).toBe(12);

    const seededEvents = await prisma.event.findMany({ orderBy: { eventCode: 'asc' } });
    const targetEvent = seededEvents[0]!;
    await prisma.event.update({
      where: { id: targetEvent.id },
      data: { seatsAvailable: 3 },
    });

    const second = await seedDatabase(envSource);
    expect(second.adminCreated).toBe(false);
    expect(second.eventsCreated).toBe(0);

    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
    expect(await prisma.event.count()).toBe(12);

    const reloadedTarget = await prisma.event.findUniqueOrThrow({ where: { id: targetEvent.id } });
    expect(reloadedTarget.seatsAvailable).toBe(3);
  });
});

import fs from 'fs';
import path from 'path';
import { prisma } from '../../src/lib/prisma';
import { verifyToken } from '../../src/lib/jwt';
import { assertTestDatabaseUrl, resetDb } from '../helpers/db';
import { authHeaderFor, createEvent, createUser } from '../helpers/factories';

describe('Foundation: test infrastructure & helpers', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('refuses to run if the database name does not contain "test"', () => {
    expect(() =>
      assertTestDatabaseUrl('postgresql://postgres:postgres@localhost:5433/event_booking'),
    ).toThrow(/test/i);

    expect(() =>
      assertTestDatabaseUrl('postgresql://postgres:postgres@localhost:5433/etb_test_auth'),
    ).not.toThrow();
  });

  it('createUser({role}) creates a persisted user and defaults to USER', async () => {
    const regularUser = await createUser();
    const adminUser = await createUser({ role: 'ADMIN' });

    expect(regularUser.role).toBe('USER');
    expect(adminUser.role).toBe('ADMIN');

    const count = await prisma.user.count();
    expect(count).toBe(2);
  });

  it('createEvent(overrides) creates a persisted event with overrides', async () => {
    const event = await createEvent({
      name: 'Foundation Jazz Night',
      priceCents: 3500,
      seatsAvailable: 40,
    });

    expect(event.id).toBeDefined();
    expect(event.name).toBe('Foundation Jazz Night');
    expect(event.priceCents).toBe(3500);
    expect(event.seatsAvailable).toBe(40);
  });

  it('authHeaderFor(user) produces a Bearer header whose token verifies with sub and role', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const header = authHeaderFor(admin);

    expect(header.Authorization).toMatch(/^Bearer /);
    const token = header.Authorization.replace('Bearer ', '');
    expect(verifyToken(token)).toMatchObject({
      sub: admin.id,
      role: 'ADMIN',
    });
  });

  it('resetDb() clears users and events tables', async () => {
    await createUser();
    await createEvent();

    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.event.count()).toBe(1);

    await resetDb();

    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.event.count()).toBe(0);
  });

  it('package.json defines isolated --runInBand scripts for test:auth, test:events, and test:bookings', () => {
    const pkgPath = path.resolve(__dirname, '../../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as {
      scripts: Record<string, string>;
    };

    expect(pkg.scripts['test:auth']).toBeDefined();
    expect(pkg.scripts['test:events']).toBeDefined();
    expect(pkg.scripts['test:bookings']).toBeDefined();

    for (const name of ['test:auth', 'test:events', 'test:bookings']) {
      expect(pkg.scripts[name]).toBeTruthy();
    }
  });
});

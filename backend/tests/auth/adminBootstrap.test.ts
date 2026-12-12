import request from 'supertest';
import { createApp } from '../../src/app';
import { comparePassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';
import { seedAdminFromEnv } from '../../src/services/adminSeed.service';
import { resetDb } from '../helpers/db';
import { createUser } from '../helpers/factories';

describe('F4: Admin bootstrap and register role restriction', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('seedAdminFromEnv', () => {
    it('creates an ADMIN user from env with normalized email and hashed password', async () => {
      const result = await seedAdminFromEnv({
        ADMIN_EMAIL: '  Admin@Example.com ',
        ADMIN_PASSWORD: 'AdminSecret123!',
      });

      expect(result.created).toBe(true);
      expect(result.user).toEqual({
        id: expect.any(String) as string,
        name: expect.any(String) as string,
        email: 'admin@example.com',
        role: 'ADMIN',
      });

      const stored = await prisma.user.findUniqueOrThrow({
        where: { email: 'admin@example.com' },
      });
      expect(stored.role).toBe('ADMIN');
      expect(stored.passwordHash).not.toBe('AdminSecret123!');
      await expect(comparePassword('AdminSecret123!', stored.passwordHash)).resolves.toBe(true);
    });

    it('is idempotent when run repeatedly with the same ADMIN_EMAIL', async () => {
      const envConfig = {
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'AdminSecret123!',
      };

      const first = await seedAdminFromEnv(envConfig);
      const second = await seedAdminFromEnv(envConfig);

      expect(first.created).toBe(true);
      expect(second.created).toBe(false);
      expect(second.user.id).toBe(first.user.id);
      expect(await prisma.user.count()).toBe(1);
    });

    it.each([
      ['missing ADMIN_EMAIL', { ADMIN_PASSWORD: 'AdminSecret123!' }],
      ['missing ADMIN_PASSWORD', { ADMIN_EMAIL: 'admin@example.com' }],
      ['invalid ADMIN_EMAIL', { ADMIN_EMAIL: 'not-an-email', ADMIN_PASSWORD: 'AdminSecret123!' }],
      ['short ADMIN_PASSWORD', { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'short' }],
    ])('rejects %s', async (_label, envConfig) => {
      await expect(seedAdminFromEnv(envConfig)).rejects.toThrow();
      expect(await prisma.user.count()).toBe(0);
    });

    it('refuses to promote an existing USER account owning ADMIN_EMAIL', async () => {
      const existing = await createUser({
        email: 'existing@example.com',
        role: 'USER',
      });

      await expect(
        seedAdminFromEnv({
          ADMIN_EMAIL: 'existing@example.com',
          ADMIN_PASSWORD: 'AdminSecret123!',
        }),
      ).rejects.toThrow();

      const reloaded = await prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
      expect(reloaded.role).toBe('USER');
    });
  });

  describe('register cannot create admins', () => {
    it.each(['ADMIN', 'admin'])(
      'rejects POST /api/auth/register when role is %s and leaves zero admins',
      async (attemptedRole) => {
        const res = await request(app).post('/api/auth/register').send({
          name: 'Sneaky User',
          email: 'sneaky@example.com',
          password: 'StrongPass123!',
          role: attemptedRole,
        });

        expect(res.status).toBe(400);
        expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(0);
      },
    );

    it('always assigns USER role on valid registration and never creates an ADMIN', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Regular User',
        email: 'regular@example.com',
        password: 'StrongPass123!',
      });

      expect(res.status).toBe(201);
      expect((res.body as { user: { role: string } }).user.role).toBe('USER');
      expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(0);
    });
  });
});

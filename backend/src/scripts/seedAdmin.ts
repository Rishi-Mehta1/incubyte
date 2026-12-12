import 'dotenv/config';
import { prisma } from '../lib/prisma';
import { seedAdminFromEnv } from '../services/adminSeed.service';

async function main(): Promise<void> {
  const result = await seedAdminFromEnv(process.env);
  if (result.created) {
    console.log(`Seeded admin user: ${result.user.email}`);
  } else {
    console.log(`Admin user already exists: ${result.user.email}`);
  }
}

void main()
  .catch((err: unknown) => {
    console.error('Admin seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
